/**
 * The generated test of the server: the conformance runner of WebKrnl passes
 * against the handler of the app with real sockets, and the route handlers
 * keep a note. It does not start Next.
 */
import type { AddressInfo } from 'node:net';

import { runConformance } from '@webkrnl/transport/conformance';
import { createNodeServer } from '@webkrnl/server-node';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { DELETE, PUT } from '../app/api/notes/[id]/route.ts';
import { GET as list } from '../app/api/notes/route.ts';
import { GET as health } from '../app/health/route.ts';
import { core } from '../src/core.ts';

const server = createNodeServer(core);
let base = '';
beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  core.close();
  await new Promise((resolve) => server.close(resolve));
});

describe('{{name}} server', () => {
  it('passes every rule of the WebKrnl conformance runner', async () => {
    const results = await runConformance({
      url: `ws://${base}/socket`,
      http: `http://${base}/global`,
      token: 'test-user',
    });
    expect(results.filter((result) => !result.passed)).toEqual([]);
  });

  it('keeps a note, removes it, and answers the health check', async () => {
    const params = Promise.resolve({ id: 'n1' });
    const body = JSON.stringify({ text: 'Buy tea' });
    expect(
      (await PUT(new Request('http://app/api/notes/n1', { method: 'PUT', body }), { params }))
        .status,
    ).toBe(200);
    expect(await list().json()).toEqual(['n1']);
    await DELETE(new Request('http://app/api/notes/n1', { method: 'DELETE' }), { params });
    expect(await list().json()).toEqual([]);
    expect(health().status).toBe(204);
  });
});
