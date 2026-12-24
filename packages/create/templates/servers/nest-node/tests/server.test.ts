/**
 * The generated test of the server: the conformance runner of WebKrnl passes
 * against it with real sockets, and the API keeps a note.
 */
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import type { INestApplication } from '@nestjs/common';
import type { IServerCore } from '@webkrnl/server-core';
import { runConformance } from '@webkrnl/transport/conformance';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createApp } from '../src/app.ts';

let app: INestApplication;
let core: IServerCore;
let base = '';
beforeAll(async () => {
  ({ app, core } = await createApp());
  await app.listen(0, '127.0.0.1');
  base = `127.0.0.1:${((app.getHttpServer() as Server).address() as AddressInfo).port}`;
});
afterAll(async () => {
  core.close();
  await app.close();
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
