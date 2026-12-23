/**
 * @fileoverview
 * @summary The reachability probe: a feature of Global State that checks whether a server answers (CC-15).
 * @description
 * Implements docs/ARCHITECTURE.md §10.1.1. `navigator.onLine` reports only a
 * network connection. It does not see a captive portal, a VPN problem or a
 * network without internet. The probe requests a URL that the application
 * gives, and Global State then shows `online: false` while the server does
 * not answer, with no tab switch.
 *
 * ```text
 *   start, the interval, online again, visible again, check()
 *        |
 *        v
 *   fetch(url, { mode: 'no-cors' })  -- an answer (any status) -->  reachable: true
 *                                    -- no answer, timeout     -->  reachable: false, failures + 1
 *        |
 *        v
 *   global-state.commands.setReachable(reachable)  -->  state.online = environment && reachable !== false
 *
 *   interval:  Settings  FULL 30 s | CONSERVATIVE 2 min | MINIMAL or the data saver 5 min
 *   failures:  the wait doubles after each failure, up to 8 times the interval
 *   pause:     while the environment is offline or the page is hidden
 *   ```
 *
 * @example
 * Adding the probe to Global State
 * ```ts
 * import { createGlobalState, createReachabilityProbe } from '@webkrnl/global-state';
 *
 * const globalState = createGlobalState({
 *   features: [createReachabilityProbe({ url: 'https://api.example.com/health' })],
 * });
 * ```
 *
 * @author MathAid
 */

import {
  after,
  computeBackoff,
  createControlInterface,
  defineUnit,
  type IUnitDefinition,
} from '@webkrnl/core';

import {
  DEFAULT_PROBE_INTERVALS,
  DEFAULT_PROBE_TIMEOUT_MS,
  GLOBAL_STATE_ID,
  PROBE_BANDWIDTH_MODES,
  PROBE_MAX_BACKOFF_FACTOR,
  REACHABILITY_ID,
  SETTINGS_ID,
} from '../global-state.const';
import { ProbeUrlError } from '../global-state.error';
import {
  createBrowserEnvironment,
  defaultFetch,
  pageProtocol,
  sendProbe,
} from '../global-state.io';
import { probeUrlProblem } from '../global-state.schema';
import type {
  IGlobalStateControl,
  IProbeSettings,
  IReachabilityControl,
  IReachabilityData,
  IReachabilityOptions,
  TProbeBandwidthMode,
} from '../global-state.types';

/**
 * @summary Creates the reachability probe, a feature of Global State.
 *
 * @description
 * Give the result to the `features` option of {@linkcode createGlobalState}.
 * The kernel knows the probe as `global-state/reachability`. The probe
 * checks at start, then after each interval, and at once when the
 * environment comes online again. It pauses while the environment is
 * offline or the page is hidden. The interval depends on the bandwidth mode
 * and the data saver of Settings ({@linkcode DEFAULT_PROBE_INTERVALS}), and
 * it doubles after each failure, up to {@linkcode PROBE_MAX_BACKOFF_FACTOR}
 * times. Each result goes to Global State (`setReachable`). When the probe
 * stops, Global State gets `null`, so `online` follows the environment
 * again.
 *
 * The request is a `no-cors` GET without cookies or referrer. Any answer
 * counts as reached, also a 3xx, a 4xx, a 5xx, or an answer without CORS
 * headers. A failure of the network, of DNS or of TLS, and a timeout, count
 * as not reached. A redirect to a server that is down counts as not reached
 * too, because a `no-cors` request must follow redirects.
 *
 * @example
 * Example 1: The health endpoint of the application
 * ```ts
 * createGlobalState({ features: [createReachabilityProbe({ url: 'https://api.example.com/health' })] });
 * ```
 *
 * @example
 * Example 2: Reading the result
 * ```ts
 * kernel.controls['global-state']?.views.state.getSnapshot().reachable; // true, false or null
 * ```
 *
 * @param {IReachabilityOptions} options The URL, the intervals, the timeout, and replacements for tests.
 * @returns {IUnitDefinition<IReachabilityData, IReachabilityControl, keyof IReachabilityData, typeof REACHABILITY_ID>} The feature.
 * @throws {ProbeUrlError} When the URL is not valid (see {@linkcode IReachabilityOptions.url}).
 * @throws {RangeError} When an interval or the timeout is not a positive number.
 *
 * @public
 */
export function createReachabilityProbe(
  options: IReachabilityOptions,
): IUnitDefinition<
  IReachabilityData,
  IReachabilityControl,
  keyof IReachabilityData,
  typeof REACHABILITY_ID
> {
  const problem = probeUrlProblem(options.url, pageProtocol());
  if (problem) throw new ProbeUrlError(options.url, problem);
  const url = options.url;
  const intervals = { ...DEFAULT_PROBE_INTERVALS, ...options.intervalMs };
  const timeoutMs = options.timeoutMs ?? DEFAULT_PROBE_TIMEOUT_MS;
  for (const [name, value] of [
    ...PROBE_BANDWIDTH_MODES.map((mode) => [`intervalMs.${mode}`, intervals[mode]] as const),
    ['timeoutMs', timeoutMs] as const,
  ]) {
    if (!(typeof value === 'number' && value > 0 && Number.isFinite(value))) {
      throw new RangeError(`The ${name} of the reachability probe must be a positive number.`);
    }
  }
  // `init` binds the check of this run; the command calls it.
  let check: () => Promise<boolean> = () => Promise.resolve(false);
  const readable = { readable: true } as const;

  return defineUnit({
    id: REACHABILITY_ID,
    requires: [
      { target: GLOBAL_STATE_ID, kind: 'optional' },
      { target: SETTINGS_ID, kind: 'optional' },
    ],
    state: {
      initial: {
        url,
        reachable: null,
        checkedAt: null,
        failures: 0,
        mode: 'FULL',
        nextCheckAt: null,
      } as IReachabilityData,
      policy: {
        url: readable,
        reachable: readable,
        checkedAt: readable,
        failures: readable,
        mode: readable,
        nextCheckAt: readable,
      },
    },
    init(ctx) {
      const environment = options.environment ?? createBrowserEnvironment();
      const send = options.fetch ?? defaultFetch();
      let parent: IGlobalStateControl | undefined;
      let settings: IProbeSettings | undefined;
      let stopTimer: (() => void) | null = null;
      let running: Promise<boolean> | null = null;
      let abort: AbortController | null = null;
      let stopped = false;
      let wasOnline = environment.online();

      const readMode = (): TProbeBandwidthMode => {
        const values = settings?.views.values.getSnapshot();
        if (values?.dataSaver === true) return 'MINIMAL';
        const mode = values?.bandwidthMode;
        return mode === 'CONSERVATIVE' || mode === 'MINIMAL' ? mode : 'FULL';
      };
      const active = () => !stopped && environment.online() && environment.visible();
      /** The wait before the next check: the interval, doubled after each failure, with ±10 % jitter. */
      const wait = () => {
        const { failures, mode } = ctx.state.get();
        const interval = intervals[mode];
        const base =
          failures <= 1
            ? interval
            : computeBackoff({
                base: interval,
                attempts: failures - 1,
                maxCapMs: interval * PROBE_MAX_BACKOFF_FACTOR,
              });
        // The jitter keeps many clients from checking at the same time after an outage.
        return Math.round(base * (0.9 + 0.2 * ctx.random()));
      };
      const setNext = (at: number | null) => {
        if (ctx.state.get().nextCheckAt !== at) ctx.state.update((s) => void (s.nextCheckAt = at));
      };
      const cancel = () => {
        stopTimer?.();
        stopTimer = null;
      };
      const schedule = (delay: number) => {
        cancel();
        if (!active()) return setNext(null);
        setNext(ctx.now() + delay);
        stopTimer = after(delay, () => {
          stopTimer = null;
          void run();
        });
      };
      /** Schedules from the last result, or checks at once when that time passed. */
      const resume = () => {
        const { checkedAt } = ctx.state.get();
        const left = checkedAt === null ? 0 : checkedAt + wait() - ctx.now();
        if (left <= 0) void run();
        else schedule(left);
      };
      const run = (): Promise<boolean> => {
        if (running) return running;
        cancel();
        const controller = new AbortController();
        abort = controller;
        const stopTimeout = after(timeoutMs, () => controller.abort());
        running = sendProbe(send, url, controller.signal)
          .then(
            () => true,
            () => false,
          )
          .then((reached) => {
            stopTimeout();
            running = null;
            abort = null;
            if (stopped) return reached;
            ctx.state.update((s) => {
              s.reachable = reached;
              s.checkedAt = ctx.now();
              s.failures = reached ? 0 : s.failures + 1;
            });
            parent?.commands.setReachable(reached);
            schedule(wait());
            return reached;
          });
        return running;
      };
      check = run;

      const stopParent = ctx.watch<IGlobalStateControl>(GLOBAL_STATE_ID, (control) => {
        parent = control;
        const { reachable } = ctx.state.get();
        if (control && reachable !== null) control.commands.setReachable(reachable);
      });
      let stopValues: (() => void) | undefined;
      const applyMode = () => {
        const mode = readMode();
        if (mode === ctx.state.get().mode) return;
        ctx.state.update((s) => void (s.mode = mode));
        // A waiting check moves to the new interval.
        if (stopTimer) {
          cancel();
          resume();
        }
      };
      const stopSettings = ctx.watch<IProbeSettings>(SETTINGS_ID, (control) => {
        settings = control;
        stopValues?.();
        stopValues = control?.views.values.subscribe(applyMode);
        applyMode();
      });
      const stopEnvironment = environment.subscribe(() => {
        const online = environment.online();
        const cameOnline = online && !wasOnline;
        wasOnline = online;
        if (!active()) {
          cancel();
          return setNext(null);
        }
        if (cameOnline) void run();
        else if (!stopTimer && !running) resume();
      });

      if (active()) void run();
      return () => {
        stopped = true;
        cancel();
        abort?.abort();
        stopEnvironment();
        stopValues?.();
        stopSettings();
        stopParent();
        // The result goes with the probe: `online` follows the environment again.
        parent?.commands.setReachable(null);
        setNext(null);
      };
    },
    control: (ctx) => createControlInterface(ctx, { commands: { check: () => check() } }),
  });
}
