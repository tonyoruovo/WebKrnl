/**
 * @fileoverview
 * @summary The M18 gate on Bun: the conformance runner passes against `@webkrnl/server-bun` on `Bun.serve`.
 * @description
 * The server packages are not dependencies of the root package, so the
 * script imports their sources by path. Run with `bun run tests/bun/server.bun.ts` (CI job "Bun smoke tests"). It
 * exits with code 1 when a rule fails.
 * @author MathAid
 */
import assert from 'node:assert/strict';

import { runConformance, testEnvelope } from '@webkrnl/transport/conformance';

import { createBunHandlers } from '../../packages/server-bun/src/index.ts';
import { createServerCore } from '../../packages/server-core/src/index.ts';

/** The part of `Bun.serve` that the test uses. */
interface IBunServe {
  serve(options: object): { readonly port: number; stop(closeActive?: boolean): void };
}
const bun = (globalThis as unknown as { Bun: IBunServe }).Bun;

const core = createServerCore({
  authenticate: ({ token }) => (token === 'alice' || token === 'bob' ? { userId: token } : null),
});
const server = bun.serve({ port: 0, hostname: '127.0.0.1', ...createBunHandlers(core) });
const base = `127.0.0.1:${server.port}`;
try {
  const results = await runConformance({
    url: `ws://${base}/socket`,
    http: `http://${base}/global`,
    token: 'alice',
  });
  for (const r of results) console.log(r.passed ? 'pass' : 'FAIL', r.rule, r.detail);
  assert.deepEqual(
    results.filter((r) => !r.passed),
    [],
  );
  assert.equal(results.length, 7);

  // Another user does not get the broadcast of alice.
  const bob = new WebSocket(`ws://${base}/socket?access_token=bob`);
  const got: string[] = [];
  bob.onmessage = (event) => got.push(String(event.data));
  await new Promise((resolve) => (bob.onopen = resolve));
  bob.send(JSON.stringify({ type: 'subscribe', topic: 'platform:global' }));
  const answer = await fetch(`http://${base}/global/publish`, {
    method: 'POST',
    headers: { authorization: 'Bearer alice', 'content-type': 'application/json' },
    body: JSON.stringify({ channel: 'platform:global', envelope: testEnvelope('global', 'bun') }),
  });
  assert.equal(answer.status, 200);
  await new Promise((resolve) => setTimeout(resolve, 200));
  assert.deepEqual(got, []);
  bob.close();
  assert.equal(await fetch(`http://${base}/other`).then((r) => r.status), 404);
  console.log('M18 gate on Bun: pass');
} finally {
  await core.close();
  server.stop(true);
}
