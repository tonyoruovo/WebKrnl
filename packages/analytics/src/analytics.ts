/**
 * @fileoverview
 * @summary The Analytics subsystem: metrics and events, only with consent, sent in batches.
 * @description
 * Implements docs/ARCHITECTURE.md §21.3 (amended proposal:
 * `old-docs/proposals/analytics_PROPOSAL.md`). Analytics is the sink of the platform:
 * other units report to it, and no unit depends on it. Telemetry never slows
 * the app: it is sampled, batched, and gated on consent.
 *
 * ```text
 *   increment / gauge / histogram / track
 *     consent 'analytics' granted, and this session sampled?  no --> dropped
 *     --> buffer --> batch (counters, gauges, histogram summaries, events, batch id, session id)
 *         when batchSize events wait, every flushIntervalMs, on flush(), or when the page hides
 *     --> outbox (memory, and Storage 'analytics.outbox') --> POST endpoint (Network, Idempotency-Key: batch id)
 *         ok: out of the outbox      failed or offline: stays; sent when the platform is online
 *     page hides --> navigator.sendBeacon for each batch (it cannot wait for a worker or a promise)
 *
 *   consent revoked, sign-out --> the buffer and the outbox are deleted
 *   ```
 *
 * @example
 * Recording a purchase
 * ```ts
 * const analytics = kernel.unit<IAnalyticsControl>('analytics').control!;
 * analytics.commands.track('purchase', { plan: 'pro' });
 * analytics.commands.histogram('checkout.ms', performance.now() - started);
 * ```
 *
 * @author MathAid
 */

import {
  defineSubsystem,
  watchSignOut,
  type ISubsystemDefinition,
  every,
  withFeatures,
} from '@webkrnl/core';
import { DEPENDENCY_KIND, IMPORTANCE, SCOPE, SUBSYSTEM_KIND } from '@webkrnl/core';

import {
  ANALYTICS_ID,
  ANALYTICS_OUTBOX,
  DEFAULT_BATCH_SIZE,
  DEFAULT_FLUSH_INTERVAL_MS,
  DEFAULT_MAX_HISTOGRAM_VALUES,
  DEFAULT_MAX_STORED,
  DEFAULT_SAMPLE_RATE,
  CONSENT_ID,
  NETWORK_ID,
  STORAGE_ID,
  SETTINGS_ID,
  GLOBAL_STATE_ID,
  AUTH_ID,
} from './analytics.const';
import { postBatch, sendBeacon, watchPage, browserOnline } from './analytics.io';
import { assertAnalyticsOptions, isAnalyticsBatch } from './analytics.schema';
import type {
  IAnalyticsBatch,
  IAnalyticsControl,
  IAnalyticsData,
  IAnalyticsEvent,
  IAnalyticsOptions,
  IConsentLike,
  INetworkLike,
  IOnlineSource,
  ISettingsLike,
  IStorageLike,
  IStoredOutbox,
} from './analytics.types';
import { createBatch } from './analytics.utils';

/**
 * @summary Creates the Analytics subsystem.
 *
 * @description
 * Returns the subsystem definition (id {@linkcode ANALYTICS_ID}, featurized,
 * Tab scope). It requires Consent. Network, Storage, Settings, Global State
 * and Auth are optional: Network sends the batches (otherwise `fetch`),
 * Storage keeps the outbox over a reload, Settings gives the data saver,
 * Global State gives the online status, and Auth gives the sign-out.
 *
 * @example
 * Example 1: Registering
 * ```ts
 * new Kernel([...centralized, createConsent(), createNetwork(), createAnalytics({ endpoint: '/t/batch' })], { router: queue.router });
 * ```
 *
 * @example
 * Example 2: In a test, with a fake clock and no sampling loss
 * ```ts
 * createAnalytics({ send: async (batch) => void batches.push(batch), now: () => clock, random: () => 0 });
 * ```
 *
 * @param {IAnalyticsOptions} options The endpoint or the send function, the batch rules and the sampling.
 * @returns {ISubsystemDefinition<IAnalyticsData, IAnalyticsControl>} The subsystem.
 * @throws {AnalyticsOptionsError} Without `endpoint` and without `send`, or for a `sampleRate` outside 0 to 1. It extends `RangeError`.
 *
 * @public
 */
export function createAnalytics(
  options: IAnalyticsOptions,
): ISubsystemDefinition<
  IAnalyticsData,
  IAnalyticsControl,
  keyof IAnalyticsData,
  typeof ANALYTICS_ID
> {
  assertAnalyticsOptions(options);
  const sampleRate = options.sampleRate ?? DEFAULT_SAMPLE_RATE;
  // The `now` option wins. Otherwise `init` binds the clock of the kernel (CC-09).
  let now: () => number = options.now ?? Date.now;
  let random: () => number = options.random ?? Math.random;
  const batchSize = options.batchSize ?? DEFAULT_BATCH_SIZE;
  const flushIntervalMs = options.flushIntervalMs ?? DEFAULT_FLUSH_INTERVAL_MS;
  const maxStored = options.maxStored ?? DEFAULT_MAX_STORED;
  const maxHistogramValues = options.maxHistogramValues ?? DEFAULT_MAX_HISTOGRAM_VALUES;
  const beacon = options.beacon ?? sendBeacon;

  // The buffer of the current batch.
  const counters = new Map<string, number>();
  const gauges = new Map<string, number>();
  const histograms = new Map<string, number[]>();
  const events: IAnalyticsEvent[] = [];
  const clearBuffer = () => {
    counters.clear();
    gauges.clear();
    histograms.clear();
    events.length = 0;
  };
  const empty = () =>
    counters.size === 0 && gauges.size === 0 && histograms.size === 0 && events.length === 0;

  let api: { record(change: () => void, isEvent: boolean): void; flush(): Promise<void> } | null =
    null;

  return withFeatures(
    defineSubsystem({
      id: ANALYTICS_ID,
      scope: SCOPE.TAB,
      kind: SUBSYSTEM_KIND.FEATURIZED,
      requires: [
        { target: CONSENT_ID },
        { target: NETWORK_ID, kind: DEPENDENCY_KIND.OPTIONAL },
        { target: STORAGE_ID, kind: DEPENDENCY_KIND.OPTIONAL },
        { target: SETTINGS_ID, kind: DEPENDENCY_KIND.OPTIONAL },
        { target: GLOBAL_STATE_ID, kind: DEPENDENCY_KIND.OPTIONAL },
        { target: AUTH_ID, kind: DEPENDENCY_KIND.OPTIONAL },
      ],
      state: {
        initial: {
          collecting: false,
          sampled: false,
          sessionId: '',
          buffered: 0,
          outbox: 0,
          sent: 0,
          dropped: 0,
          lastError: null,
        } as IAnalyticsData,
        policy: {
          collecting: { readable: true },
          sampled: { readable: true },
          sessionId: { readable: true },
          buffered: { readable: true },
          outbox: { readable: true },
          sent: { readable: true },
          dropped: { readable: true },
          lastError: { readable: true },
        },
      },
      async init(ctx) {
        now = options.now ?? (() => ctx.now());
        random = options.random ?? (() => ctx.random());
        const outbox: IAnalyticsBatch[] = [];
        let stored: IStoredOutbox | null = null;
        let sending: Promise<void> | null = null;
        let generation = 0; // a wipe raises it, so work of the old session is dropped

        const newSession = () => {
          ctx.state.update((s) => {
            s.sessionId = crypto.randomUUID();
            s.sampled = random() < sampleRate;
          });
        };
        newSession();

        const consent = () => ctx.dependency<IConsentLike>(CONSENT_ID);
        const granted = () => consent()?.commands.isGranted('analytics') ?? false;
        const online = () => {
          const fromState = ctx
            .dependency<IOnlineSource>(GLOBAL_STATE_ID)
            ?.views.state.getSnapshot().online;
          if (typeof fromState === 'boolean') return fromState;
          return browserOnline();
        };
        const saving = () => {
          const values = ctx.dependency<ISettingsLike>(SETTINGS_ID)?.views.values.getSnapshot();
          return values?.dataSaver === true || (values?.bandwidthMode ?? 'FULL') !== 'FULL';
        };
        const showCounts = () =>
          ctx.state.update((s) => {
            s.buffered = events.length;
            s.outbox = outbox.length;
          });
        const updateCollecting = () => {
          const collecting = granted() && ctx.state.get().sampled;
          if (collecting !== ctx.state.get().collecting) {
            ctx.state.update((s) => void (s.collecting = collecting));
          }
        };

        const makeBatch = (): IAnalyticsBatch =>
          createBatch({
            id: crypto.randomUUID(),
            sessionId: ctx.state.get().sessionId,
            createdAt: now(),
            counters,
            gauges,
            histograms,
            events,
          });

        /** Moves the buffer into the outbox (and Storage). */
        const seal = () => {
          if (empty()) return;
          const batch = makeBatch();
          clearBuffer();
          outbox.push(batch);
          while (outbox.length > maxStored) {
            const dropped = outbox.shift()!;
            void stored?.delete(dropped.id).catch(() => {});
            ctx.state.update((s) => void s.dropped++);
          }
          void stored?.set(batch.id, batch).catch((error: unknown) => ctx.report(error));
          showCounts();
        };

        const sendOne = async (batch: IAnalyticsBatch) => {
          if (options.send) return options.send(batch);
          const network = ctx.dependency<INetworkLike>(NETWORK_ID);
          if (network) {
            await network.commands.request({
              url: options.endpoint!,
              method: 'POST',
              body: batch,
              idempotencyKey: batch.id,
              importance: IMPORTANCE.LOW,
              background: true,
            });
            return;
          }
          await postBatch(options.endpoint!, batch);
        };

        /** Sends the outbox in order, until one fails. One run at a time. */
        const drain = (): Promise<void> => {
          if (sending) return sending;
          sending = (async () => {
            const started = generation;
            while (outbox.length > 0 && online() && granted()) {
              const batch = outbox[0]!;
              try {
                await sendOne(batch);
              } catch (error) {
                if (started === generation) {
                  ctx.state.update(
                    (s) => void (s.lastError = (error as Error)?.message ?? String(error)),
                  );
                }
                return;
              }
              if (started !== generation) return;
              if (outbox[0] === batch) outbox.shift();
              await stored?.delete(batch.id).catch(() => {});
              ctx.state.update((s) => {
                s.sent++;
                s.lastError = null;
              });
              showCounts();
            }
          })().finally(() => (sending = null));
          return sending;
        };

        const flush = async () => {
          seal();
          await drain();
        };

        /** The page hides: the last chance. Seal and beacon every batch. */
        const hide = () => {
          if (!granted()) return;
          seal();
          if (!options.endpoint) return void drain();
          for (const batch of [...outbox]) {
            if (!beacon(options.endpoint, JSON.stringify(batch))) break;
            outbox.splice(outbox.indexOf(batch), 1);
            void stored?.delete(batch.id).catch(() => {});
            ctx.state.update((s) => void s.sent++);
          }
          showCounts();
        };

        /** Deletes everything that was collected: consent revoked, or sign-out. */
        const wipe = async () => {
          generation++;
          clearBuffer();
          outbox.length = 0;
          showCounts();
          await stored?.clear().catch((error: unknown) => ctx.report(error));
        };

        api = {
          record(change, isEvent) {
            if (!ctx.state.get().collecting) return;
            change();
            if (isEvent) {
              ctx.state.update((s) => void (s.buffered = events.length));
              if (events.length >= batchSize) void flush();
            }
          },
          flush,
        };

        // Consent: collect only with the grant; a revoke deletes what was collected.
        let stopGrants: (() => void) | undefined;
        const stopConsent = ctx.watch<IConsentLike>(CONSENT_ID, (next) => {
          stopGrants?.();
          let wasGranted = granted();
          stopGrants = next?.views.grants.subscribe(() => {
            const isGranted = granted();
            updateCollecting();
            // Only a change of the analytics grant matters: a revoke deletes, a grant sends.
            if (wasGranted && !isGranted) void wipe();
            else if (!wasGranted && isGranted) void drain();
            wasGranted = isGranted;
          });
          updateCollecting();
        });

        // Storage: batches of an earlier page come back, and new ones are kept.
        const stopStorage = ctx.watch<IStorageLike>(STORAGE_ID, (storage) => {
          stored =
            typeof storage?.commands?.collection === 'function'
              ? storage.commands.collection({ name: ANALYTICS_OUTBOX, maxEntries: maxStored })
              : null;
          if (!stored) return;
          const started = generation;
          void stored
            .entries()
            .then((entries) => {
              // Batches of an earlier page wait for the grant; a revoke deletes them.
              if (started !== generation) return;
              const known = new Set(outbox.map((b) => b.id));
              // A damaged entry is not sent.
              const earlier = entries
                .map((e) => e.value)
                .filter((b) => isAnalyticsBatch(b) && !known.has(b.id));
              outbox.unshift(...earlier.sort((a, b) => a.createdAt - b.createdAt));
              showCounts();
              void drain();
            })
            .catch((error: unknown) => ctx.report(error));
        });

        // Online again: send what waits.
        let stopOnline: (() => void) | undefined;
        const stopGlobalState = ctx.watch<IOnlineSource>(GLOBAL_STATE_ID, (next) => {
          stopOnline?.();
          let last = next?.views.state.getSnapshot().online;
          stopOnline = next?.views.state.subscribe(() => {
            const value = next.views.state.getSnapshot().online;
            if (value === true && last !== true) void drain();
            last = value;
          });
        });
        const stopPage = watchPage({ onOnline: () => void drain(), onHide: hide });

        // The interval. With the data saver, batches go out only when full or when the page hides.
        const stopTimer = every(flushIntervalMs, () => {
          if (!saving()) void flush();
        });

        // Sign-out (§5.1): delete what the user did, and start a new session.
        const stopSignOut = watchSignOut(ctx, async () => {
          await wipe();
          newSession();
          updateCollecting();
        });

        return () => {
          stopTimer();
          stopSignOut();
          stopConsent();
          stopGrants?.();
          stopStorage();
          stopGlobalState();
          stopOnline?.();
          stopPage();
          api = null;
        };
      },
      control: (ctx) => {
        const record = (change: () => void, isEvent = false) => api?.record(change, isEvent);
        return {
          commands: {
            increment: (name: string, amount = 1) =>
              record(() => counters.set(name, (counters.get(name) ?? 0) + amount)),
            gauge: (name: string, value: number) => record(() => gauges.set(name, value)),
            histogram: (name: string, value: number) =>
              record(() => {
                let values = histograms.get(name);
                if (!values) histograms.set(name, (values = []));
                if (values.length < maxHistogramValues) values.push(value);
              }),
            track: (name: string, properties: Readonly<Record<string, unknown>> = {}) =>
              record(
                () =>
                  events.push({ name, properties: structuredClone(properties), timestamp: now() }),
                true,
              ),
            flush: () => api?.flush() ?? Promise.resolve(),
            snapshot: (): IAnalyticsBatch =>
              createBatch({
                id: '',
                sessionId: ctx.state.get().sessionId,
                createdAt: now(),
                counters,
                gauges,
                histograms,
                events,
              }),
          },
          views: { state: ctx.state.readable },
        };
      },
    }),
    options.features,
  );
}
