/**
 * The generated test of the server: the conformance runner of WebKrnl passes
 * against it with real sockets, and the API keeps a note.
 */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { runConformance } from '@webkrnl/transport/conformance';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createApp } from '../src/app.ts';

const { app, core, webkrnl } = createApp();
const server = createServer(app);
webkrnl.attach(server);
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
