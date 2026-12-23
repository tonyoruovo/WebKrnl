/**
 * @fileoverview
 * @summary Smoke tests that run under Deno: the packages load and their basic paths work.
 * @description
 * Vitest does not run as a Deno test, so this file checks a small set of
 * paths with `node:test` and `node:assert`, which Deno supports natively.
 * The file name ends in `.deno.ts`, so Vitest does not pick it up.
 *
 * The imports use the package sources, as a Deno user of the JSR packages
 * gets them. The sources use relative imports without an extension, so Deno
 * needs the same flags as `scripts/jsr.ts`:
 *
 * ```text
 *   deno test --no-check --allow-all --unstable-sloppy-imports --unstable-byonm \
 *     --unstable-bare-node-builtins tests/deno/smoke.deno.ts
 *   ```
 *
 * @author MathAid
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';

import { Kernel, decodeWire, defineSubsystem, encodeWire, isLogLevel } from '@webkrnl/core';
import { createTestClock, createTestPlatform } from '@webkrnl/core/testing';
import {
  createGlobalState,
  createReachabilityProbe,
  createStaticEnvironment,
  type IGlobalStateControl,
  type IReachabilityControl,
} from '@webkrnl/global-state';
import { sanitize } from '@webkrnl/logger';

test('the kernel boots a subsystem and runs its commands', async () => {
  const clock = createTestClock(0);
  const counter = defineSubsystem({
    id: 'counter',
    scope: 'tab',
    kind: 'featurized',
    state: { initial: { count: 0 } },
    control: (ctx) => ({
      commands: {
        increment(): number {
          ctx.state.update((s) => void (s.count += 1));
          return ctx.state.get().count;
        },
      },
      views: {},
    }),
  });
  const platform = createTestPlatform([counter], { clock });
  await platform.start();
  const { commands } = platform.unit<ReturnType<typeof counter.control>>('counter').control!;
  assert.equal(commands.increment(), 1);
  assert.equal(commands.increment(), 2);
  assert.equal(platform.status('counter'), 'READY');
  await platform.stop();
});

test('a wire envelope survives encode and decode', () => {
  const envelope = {
    v: 1,
    eventId: 'note:saved',
    actionName: 'note:saved',
    importance: 'MEDIUM',
    payload: { id: 'n1' },
    metadata: {
      messageId: '6f1c2a9e-4b7d-4d2a-9a51-0c3f8e2b7d10',
      source: 'notes',
      target: null,
      scope: 'global',
      timestamp: 1767225600000,
      traceId: '0b8f3c1d-2e4a-4f6b-8c9d-1a2b3c4d5e6f',
      spanId: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
    },
    fingerprints: { entries: [], dropped: 0 },
  };
  const decoded = decodeWire(encodeWire(decodeWire(envelope)));
  assert.equal(decoded.metadata.messageId, '6f1c2a9e-4b7d-4d2a-9a51-0c3f8e2b7d10');
  assert.deepEqual(decoded.payload, { id: 'n1' });
});

test('the validators of the former enums accept only known values', () => {
  assert.equal(isLogLevel('WARN'), true);
  assert.equal(isLogLevel('VERBOSE'), false);
});

test('the logger redacts secrets and never prints a function body', () => {
  function retry() {
    return 'secret-in-source';
  }
  const result = sanitize({ token: 't', onError: retry });
  assert.deepEqual(result, { token: '[REDACTED]', onError: '[Function retry]' });
});

test('the reachability probe sends a request that the fetch of Deno accepts (CC-15)', async () => {
  // The probe refuses a local host, so its fetch sends the same request to a local server.
  const server = createServer((_request, response) => response.writeHead(404).end('no'));
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const local = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const environment = createStaticEnvironment();
  const kernel = new Kernel([
    createGlobalState({
      environment,
      tabIdentity: false,
      tabCount: false,
      features: [
        createReachabilityProbe({
          url: 'https://health.example.test/health',
          environment,
          fetch: (url, init) => fetch(url.replace('https://health.example.test', local), init),
        }),
      ],
    }),
  ]);
  await kernel.start();
  const probe = kernel.unit<IReachabilityControl>('global-state/reachability').control!;
  const state = () =>
    kernel.unit<IGlobalStateControl>('global-state').control!.views.state.getSnapshot();
  assert.equal(await probe.commands.check(), true); // a 404 counts as reached
  assert.equal(state().online, true);

  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  assert.equal(await probe.commands.check(), false);
  assert.equal(state().online, false);
  await kernel.stop();
});
