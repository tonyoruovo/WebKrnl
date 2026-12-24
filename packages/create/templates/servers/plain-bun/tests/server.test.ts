/**
 * The generated test of the server: the conformance runner of WebKrnl passes
 * against it with real sockets, and the API keeps a note.
 */
import { afterAll, describe, expect, it } from 'bun:test';

import { runConformance } from '@webkrnl/transport/conformance';

import { createApp } from '../src/app.ts';

const { core, handlers } = createApp();
const server = Bun.serve({ port: 0, hostname: '127.0.0.1', ...handlers });
const base = `127.0.0.1:${server.port}`;
afterAll(async () => {
  core.close();
  await server.stop(true);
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

  it('keeps a note, and answers the health check', async () => {
    const put = await fetch(`http://${base}/api/notes/n1`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: 'Buy tea' }),
    });
    expect(put.status).toBe(200);
    expect(await (await fetch(`http://${base}/api/notes`)).json()).toEqual(['n1']);
    expect((await fetch(`http://${base}/health`)).status).toBe(204);
  });
});
