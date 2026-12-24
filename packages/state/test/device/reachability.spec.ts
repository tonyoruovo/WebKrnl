/**
 * The reachability probe (CC-15, ARCHITECTURE §10.1.1): a fake fetch and a
 * fake environment, a real kernel and real timers with short intervals.
 */
import { defineGroup, Kernel, defineSubsystem } from '@webkrnl/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  DEFAULT_PROBE_INTERVALS,
  PROBE_MAX_BACKOFF_FACTOR,
  ProbeUrlError,
  createDevice,
  createReachabilityProbe,
  createStaticEnvironment,
  isProbeUrl,
  type IDeviceControl,
  type IReachabilityControl,
  type IReachabilityOptions,
} from '../../src/device';

const URL_OK = 'https://api.example.com/health';
const INTERVALS = { FULL: 40, CONSERVATIVE: 80, MINIMAL: 160 };

/** A fake fetch: answers while `up`, rejects otherwise, and records each request. */
function fakeFetch() {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const server = {
    up: true,
    hang: false,
    calls,
    fetch: (url: string, init: RequestInit) => {
      calls.push({ url, init });
      if (server.hang) {
        return new Promise<never>((_resolve, reject) =>
          init.signal?.addEventListener('abort', () => reject(new Error('aborted'))),
        );
      }
      return server.up
        ? Promise.resolve({ type: 'opaque' })
        : Promise.reject(new TypeError('down'));
    },
  };
  return server;
}

/** A Settings stand-in: the values view and a command to change it. */
function fakeSettings(initial: Record<string, unknown> = {}) {
  return defineSubsystem({
    id: 'settings',
    scope: 'tab',
    kind: 'featurized',
    state: {
      initial: { dataSaver: false, bandwidthMode: 'FULL', ...initial } as Record<string, unknown>,
    },
    control: (ctx) => ({
      commands: {
        set: (key: string, value: unknown) => ctx.state.update((s) => void (s[key] = value)),
      },
      views: { values: ctx.state.view },
    }),
  });
}

const kernels: Kernel[] = [];
afterEach(async () => {
  for (const kernel of kernels.splice(0)) await kernel.stop();
});

async function boot(
  options: Partial<IReachabilityOptions> = {},
  extra: { settings?: Record<string, unknown>; clock?: { now: number } } = {},
) {
  const server = fakeFetch();
  const environment = createStaticEnvironment();
  const clock = extra.clock;
  const probe = createReachabilityProbe({
    url: URL_OK,
    intervalMs: INTERVALS,
    fetch: server.fetch,
    environment,
    ...options,
  });
  // Device reads Settings as `state/settings`, so both are members of a State group.
  const units = [
    defineGroup({
      id: 'state',
      members: [
        createDevice({ environment, tabIdentity: false, tabCount: false, features: [probe] }),
        ...(extra.settings ? [fakeSettings(extra.settings)] : []),
      ],
    }),
  ];
  const kernel = new Kernel(units, {
    random: () => 0.5, // no jitter
    ...(clock ? { now: () => clock.now } : {}),
  });
  kernels.push(kernel);
  await kernel.start();
  const globalState = kernel.unit<IDeviceControl>('state/device').control!;
  const probeControl = () =>
    kernel.unit<IReachabilityControl>('state/device/reachability').control!;
  return { kernel, server, environment, globalState, probe: probeControl };
}

describe('the URL of the probe', () => {
  it('accepts an http: or https: URL of a server that is not local', () => {
    expect(isProbeUrl(URL_OK)).toBe(true);
    expect(isProbeUrl('http://203.0.113.7:8080/ping')).toBe(true);
    expect(isProbeUrl('https://[2001:db8::1]/health')).toBe(true);
    expect(isProbeUrl('https://localhost.example.com/health')).toBe(true);
  });

  it('refuses a local host, another protocol, credentials and a value that is not a URL', () => {
    const refused = [
      'http://localhost/health',
      'http://LOCALHOST:3000/',
      'http://localhost./',
      'http://app.localhost/',
      'http://127.0.0.1/',
      'http://127.9.8.7/',
      'http://127.1/',
      'http://2130706433/',
      'http://[::1]/',
      'http://[0:0:0:0:0:0:0:1]/',
      'http://[::ffff:127.0.0.1]/',
      'http://0.0.0.0/',
      'ftp://example.com/',
      'ws://example.com/',
      '/health',
      'https://user:secret@example.com/',
      42,
    ];
    for (const url of refused) {
      expect(isProbeUrl(url), String(url)).toBe(false);
      expect(() => createReachabilityProbe({ url: url as string }), String(url)).toThrow(
        ProbeUrlError,
      );
    }
    try {
      createReachabilityProbe({ url: 'http://localhost:3000/health' });
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect((error as ProbeUrlError).name).toBe('ProbeUrlError');
      expect((error as ProbeUrlError).url).toBe('http://localhost:3000/health');
      expect((error as ProbeUrlError).reason).toContain('localhost is a local host');
    }
  });

  it('refuses an http: URL in a page served with https: (mixed content)', () => {
    vi.stubGlobal('location', { protocol: 'https:' });
    try {
      expect(() => createReachabilityProbe({ url: 'http://api.example.com/health' })).toThrow(
        'mixed content',
      );
      expect(() => createReachabilityProbe({ url: URL_OK })).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('refuses an interval or a timeout that is not a positive number', () => {
    expect(() => createReachabilityProbe({ url: URL_OK, intervalMs: { FULL: 0 } })).toThrow(
      'intervalMs.FULL',
    );
    expect(() =>
      createReachabilityProbe({ url: URL_OK, intervalMs: { MINIMAL: Number.NaN } }),
    ).toThrow(RangeError);
    expect(() => createReachabilityProbe({ url: URL_OK, timeoutMs: -1 })).toThrow('timeoutMs');
  });
});

describe('the probe', () => {
  it('sends a no-cors GET without cookies, referrer or cache, and reports to Global State', async () => {
    const { server, globalState, probe } = await boot();
    await vi.waitFor(() => expect(globalState.views.state.getSnapshot().reachable).toBe(true));
    expect(server.calls[0]).toEqual({
      url: URL_OK,
      init: expect.objectContaining({
        mode: 'no-cors',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
      }),
    });
    expect(globalState.views.state.getSnapshot().online).toBe(true);
    expect(probe().views.state.getSnapshot()).toMatchObject({
      url: URL_OK,
      reachable: true,
      failures: 0,
      mode: 'FULL',
    });
  });

  it('M17 gate (Node): the online state changes when the server stops, with no change of the environment', async () => {
    const { server, environment, globalState } = await boot();
    await vi.waitFor(() => expect(globalState.views.state.getSnapshot().reachable).toBe(true));
    const seen: boolean[] = [];
    globalState.views.state.subscribe(() =>
      seen.push(globalState.views.state.getSnapshot().online),
    );

    server.up = false; // the server stops; the browser still reports a connection
    await vi.waitFor(() => expect(globalState.views.state.getSnapshot().online).toBe(false));
    expect(globalState.views.state.getSnapshot().reachable).toBe(false);
    expect(environment.online()).toBe(true);

    server.up = true; // the server comes back
    await vi.waitFor(() => expect(globalState.views.state.getSnapshot().online).toBe(true), {
      timeout: 2_000,
    });
    expect(seen).toContain(false);
    expect(seen.at(-1)).toBe(true);
  });

  it('waits longer after each failure, up to 8 times the interval', async () => {
    const clock = { now: 1_000 };
    const { server, probe } = await boot({}, { clock });
    await vi.waitFor(() => expect(probe().views.state.getSnapshot().reachable).toBe(true));
    const gap = () => {
      const { checkedAt, nextCheckAt } = probe().views.state.getSnapshot();
      return nextCheckAt! - checkedAt!;
    };
    expect(gap()).toBe(INTERVALS.FULL);

    server.up = false;
    const gaps: number[] = [];
    for (let failures = 1; failures <= 5; failures++) {
      await probe().commands.check();
      expect(probe().views.state.getSnapshot().failures).toBe(failures);
      gaps.push(gap());
    }
    const f = INTERVALS.FULL;
    expect(gaps).toEqual([
      f,
      2 * f,
      4 * f,
      PROBE_MAX_BACKOFF_FACTOR * f,
      PROBE_MAX_BACKOFF_FACTOR * f,
    ]);

    server.up = true;
    await probe().commands.check();
    expect(probe().views.state.getSnapshot().failures).toBe(0);
    expect(gap()).toBe(f);
  });

  it('uses the interval of the bandwidth mode and the data saver of Settings', async () => {
    const clock = { now: 1_000 };
    const { kernel, probe } = await boot(
      {},
      { clock, settings: { bandwidthMode: 'CONSERVATIVE' } },
    );
    await vi.waitFor(() => expect(probe().views.state.getSnapshot().reachable).toBe(true));
    const state = () => probe().views.state.getSnapshot();
    expect(state().mode).toBe('CONSERVATIVE');
    expect(state().nextCheckAt! - state().checkedAt!).toBe(INTERVALS.CONSERVATIVE);

    const settings = kernel.unit<{
      commands: { set(key: string, value: unknown): void };
      views: Record<string, never>;
    }>('state/settings').control!;
    // A view of the kernel notifies in a later task.
    settings.commands.set('dataSaver', true);
    await vi.waitFor(() => expect(state().mode).toBe('MINIMAL'));
    expect(state().nextCheckAt! - state().checkedAt!).toBe(INTERVALS.MINIMAL);

    settings.commands.set('dataSaver', false);
    settings.commands.set('bandwidthMode', 'FULL');
    await vi.waitFor(() => expect(state().mode).toBe('FULL'));
    // Without the data saver and on a fast connection, the default intervals are 30 s, 2 min and 5 min.
    expect(DEFAULT_PROBE_INTERVALS).toEqual({
      FULL: 30_000,
      CONSERVATIVE: 120_000,
      MINIMAL: 300_000,
    });
  });

  it('pauses while offline or hidden, and checks at once when the device is online again', async () => {
    const { server, environment, probe } = await boot();
    await vi.waitFor(() => expect(probe().views.state.getSnapshot().reachable).toBe(true));

    environment.set({ online: false });
    expect(probe().views.state.getSnapshot().nextCheckAt).toBeNull();
    const before = server.calls.length;
    await new Promise((resolve) => setTimeout(resolve, INTERVALS.FULL * 3));
    expect(server.calls.length).toBe(before);

    environment.set({ online: true });
    expect(server.calls.length).toBe(before + 1);
    await vi.waitFor(() => expect(probe().views.state.getSnapshot().nextCheckAt).not.toBeNull());

    environment.set({ visible: false });
    expect(probe().views.state.getSnapshot().nextCheckAt).toBeNull();
    environment.set({ visible: true });
    expect(probe().views.state.getSnapshot().nextCheckAt).not.toBeNull();
  });

  it('counts a request without an answer as not reached after the timeout', async () => {
    const { server, globalState } = await boot({ timeoutMs: 30 });
    await vi.waitFor(() => expect(globalState.views.state.getSnapshot().reachable).toBe(true));
    server.hang = true;
    await vi.waitFor(() => expect(globalState.views.state.getSnapshot().reachable).toBe(false));
    expect(server.calls.at(-1)!.init.signal!.aborted).toBe(true);
  });

  it('gives a check that runs already to a second caller', async () => {
    const { server, probe } = await boot();
    await vi.waitFor(() => expect(probe().views.state.getSnapshot().reachable).toBe(true));
    const before = server.calls.length;
    const [a, b] = await Promise.all([probe().commands.check(), probe().commands.check()]);
    expect([a, b]).toEqual([true, true]);
    expect(server.calls.length).toBe(before + 1);
  });

  it('removes its result from Device when it is switched off', async () => {
    const { kernel, server, globalState } = await boot();
    await vi.waitFor(() => expect(globalState.views.state.getSnapshot().reachable).toBe(true));
    server.up = false;
    await kernel.unit<IReachabilityControl>('state/device/reachability').control!.commands.check();
    expect(globalState.views.state.getSnapshot()).toMatchObject({
      online: false,
      reachable: false,
    });

    await kernel.unit('state/device/reachability').disable();
    expect(globalState.views.state.getSnapshot()).toMatchObject({ online: true, reachable: null });
  });
});

describe('setReachable', () => {
  it('lets other code set the result, and notifies only on a change', async () => {
    const environment = createStaticEnvironment();
    const kernel = new Kernel([createDevice({ environment, tabIdentity: false, tabCount: false })]);
    kernels.push(kernel);
    await kernel.start();
    const globalState = kernel.unit<IDeviceControl>('device').control!;
    const state = () => globalState.views.state.getSnapshot();
    expect(state()).toMatchObject({ online: true, reachable: null });

    let notified = 0;
    globalState.views.state.subscribe(() => notified++);
    const flush = () => new Promise((resolve) => setTimeout(resolve, 10));
    globalState.commands.setReachable(false);
    expect(state()).toMatchObject({ online: false, reachable: false });
    await flush();
    expect(notified).toBe(1);
    globalState.commands.setReachable(false); // no change
    await flush();
    expect(notified).toBe(1);

    environment.set({ online: false });
    globalState.commands.setReachable(true);
    expect(state()).toMatchObject({ online: false, reachable: true });
    environment.set({ online: true });
    expect(state().online).toBe(true);
    globalState.commands.setReachable(null);
    expect(state()).toMatchObject({ online: true, reachable: null });
  });
});
