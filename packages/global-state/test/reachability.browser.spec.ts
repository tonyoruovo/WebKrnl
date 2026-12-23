/**
 * The M17 gate (docs/PLAN.md, CC-15): in a real browser, the online state of
 * Global State changes when a health endpoint stops, with no tab switch and
 * no `online` or `offline` event.
 *
 * The probe refuses a local host, so it gets a public-looking URL, and its
 * `fetch` sends the same request (the same `RequestInit`, from the browser)
 * to a health server of `scripts/test-probe-server.ts` on 127.0.0.1.
 */
import { Kernel } from '@webkrnl/core';
import { afterEach, describe, expect, inject, it } from 'vitest';

import { createGlobalState, createReachabilityProbe, type IGlobalStateControl } from '../src';

declare module 'vitest' {
  export interface ProvidedContext {
    /** The port of the control server of the health servers (scripts/test-probe-server.ts). */
    probeControlPort: number;
  }
}

const CONTROL = `http://127.0.0.1:${inject('probeControlPort')}`;
const PUBLIC_URL = 'https://health.example.test/health';

async function post(path: string): Promise<{ port: number }> {
  const response = await fetch(`${CONTROL}${path}`, { method: 'POST' });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return (await response.json()) as { port: number };
}

const kernels: Kernel[] = [];
afterEach(async () => {
  for (const kernel of kernels.splice(0)) await kernel.stop();
});

describe('M17 gate: the reachability probe in a browser', () => {
  it('the online state changes when the health endpoint stops, with no tab switch', async () => {
    const { port } = await post('/servers');
    const local = `http://127.0.0.1:${port}`;
    const events: string[] = [];
    const record = (event: Event) => events.push(event.type);
    for (const type of ['online', 'offline']) addEventListener(type, record);
    document.addEventListener('visibilitychange', record);

    const kernel = new Kernel([
      createGlobalState({
        tabIdentity: false,
        tabCount: false,
        features: [
          createReachabilityProbe({
            url: PUBLIC_URL,
            intervalMs: { FULL: 200 },
            timeoutMs: 3_000,
            fetch: (url, init) => fetch(url.replace('https://health.example.test', local), init),
          }),
        ],
      }),
    ]);
    kernels.push(kernel);
    await kernel.start();
    const state = () =>
      kernel.unit<IGlobalStateControl>('global-state').control!.views.state.getSnapshot();
    expect(document.visibilityState).toBe('visible');

    await expect.poll(() => state().reachable, { timeout: 10_000 }).toBe(true);
    expect(state().online).toBe(true);

    await post(`/servers/${port}/stop`);
    await expect.poll(() => state().online, { timeout: 15_000 }).toBe(false);
    expect(state().reachable).toBe(false);
    expect(navigator.onLine).toBe(true);

    await post(`/servers/${port}/start`);
    await expect.poll(() => state().online, { timeout: 15_000 }).toBe(true);
    expect(state().reachable).toBe(true);

    expect(events).toEqual([]); // no tab switch, no online or offline event
    for (const type of ['online', 'offline']) removeEventListener(type, record);
    document.removeEventListener('visibilitychange', record);
  });
});
