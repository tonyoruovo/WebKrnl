/**
 * @fileoverview
 * @summary The M18 gate on Deno: the conformance runner passes against `@webkrnl/server-deno` on `Deno.serve`.
 * @description
 * The server packages are not dependencies of the root package, so the
 * test imports their sources by path. Runs under Deno only, with the flags of `smoke.deno.ts` (see CI). The
 * runner opens real sockets and sends real HTTP requests to a local server.
 * @author MathAid
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { runConformance, testEnvelope } from '@webkrnl/transport/conformance';

import { createServerCore } from '../../packages/server-core/src/index.ts';
import { createDenoHandler } from '../../packages/server-deno/src/index.ts';

/** The part of `Deno.serve` that the test uses. */
interface IDenoServe {
  serve(
    options: { port: number; hostname: string; onListen: () => void },
    handler: (request: Request) => Promise<Response>,
  ): { readonly addr: { readonly port: number }; shutdown(): Promise<void> };
}
const deno = (globalThis as unknown as { Deno: IDenoServe }).Deno;

test('M18 gate on Deno: every rule of the conformance runner, and no broadcast to another user', async () => {
  const errors: unknown[] = [];
  const core = createServerCore({
    authenticate: ({ token }) => (token === 'alice' || token === 'bob' ? { userId: token } : null),
    onError: (error) => errors.push(error),
  });
  const server = deno.serve(
    { port: 0, hostname: '127.0.0.1', onListen: () => {} },
    createDenoHandler(core, { onError: (error) => errors.push(error) }),
  );
  const base = `127.0.0.1:${server.addr.port}`;
  try {
    const results = await runConformance({
      url: `ws://${base}/socket`,
      http: `http://${base}/global`,
      token: 'alice',
    });
    assert.deepEqual(
      { failed: results.filter((r) => !r.passed), errors: errors.map(String) },
      { failed: [], errors: [] },
    );
    assert.equal(results.length, 7);
    await new Promise((resolve) => setTimeout(resolve, 100)); // the sockets of the runner close

    // Another user does not get the broadcast of alice.
    const bob = new WebSocket(`ws://${base}/socket?access_token=bob`);
    const got: string[] = [];
    bob.onmessage = (event) => got.push(String(event.data));
    await new Promise((resolve) => (bob.onopen = resolve));
    bob.send(JSON.stringify({ type: 'subscribe', topic: 'platform:global' }));
    const answer = await fetch(`http://${base}/global/publish`, {
      method: 'POST',
      headers: { authorization: 'Bearer alice', 'content-type': 'application/json' },
      body: JSON.stringify({
        channel: 'platform:global',
        envelope: testEnvelope('global', 'deno'),
      }),
    });
    assert.equal(answer.status, 200);
    await answer.body?.cancel();
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.deepEqual(got, []);
    const closed = new Promise((resolve) => (bob.onclose = resolve));
    bob.close();
    await closed;
    const other = await fetch(`http://${base}/other`);
    await other.text(); // Deno reports a body that nobody reads as a leak
    assert.equal(other.status, 404);
  } finally {
    await core.close();
    await server.shutdown();
  }
});
