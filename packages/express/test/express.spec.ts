/**
 * The Express wrapper (ARCHITECTURE §25.3) on a real Node server, with a
 * small middleware chain in the place of Express: the conformance runner
 * passes, the routes of the app keep working, and a body that a parser read
 * already is used. `express.framework.spec.ts` runs the same with Express.
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

import { createServerCore } from '@webkrnl/server-core';
import { runConformance, testEnvelope } from '@webkrnl/transport/conformance';
import { afterEach, describe, expect, it } from 'vitest';

import { createExpressWebKrnl, type TExpressMiddleware } from '../src';

const stops: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const stop of stops.splice(0)) await stop();
});

/** A chain of middleware, as Express runs it, and a last route. */
function app(...middleware: TExpressMiddleware[]) {
  return createServer((req, res) => {
    const run = (i: number, error?: unknown) => {
      if (error) return void res.writeHead(500).end(String(error));
      const next = middleware[i];
      if (next) return next(req, res, (e) => run(i + 1, e));
      res.writeHead(200, { 'content-type': 'text/plain' }).end('the app');
    };
    run(0);
  });
}

/** A body parser, as `express.json()` does it: it reads the stream and sets `req.body`. */
const json: TExpressMiddleware = (req, _res, next) => {
  let text = '';
  req.on('data', (chunk: Buffer) => (text += chunk.toString()));
  req.on('end', () => {
    (req as IncomingMessage & { body?: unknown }).body = text ? JSON.parse(text) : {};
    next();
  });
};

async function listen(server: ReturnType<typeof createServer>, close: () => Promise<void>) {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  stops.push(async () => {
    await close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  return `127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const authenticate = ({ token }: { token: string | null }) =>
  token === 'alice' ? { userId: 'alice' } : null;

describe('the Express wrapper', () => {
  it('passes every rule of the conformance runner, and keeps the routes of the app', async () => {
    const core = createServerCore({ authenticate });
    const webkrnl = createExpressWebKrnl(core);
    const server = app(webkrnl.middleware);
    webkrnl.attach(server);
    const host = await listen(server, () => core.close());
    const results = await runConformance({
      url: `ws://${host}/socket`,
      http: `http://${host}/global`,
      token: 'alice',
    });
    expect(results.filter((r) => !r.passed)).toEqual([]);
    expect(results).toHaveLength(7);
    expect(await (await fetch(`http://${host}/api/notes`)).text()).toBe('the app');
  });

  it('uses a body that a parser read already', async () => {
    const core = createServerCore({ authenticate });
    const webkrnl = createExpressWebKrnl(core);
    const host = await listen(app(json, webkrnl.middleware), () => core.close());
    const envelope = testEnvelope('global', 'express:parsed');
    const response = await fetch(`http://${host}/global/publish`, {
      method: 'POST',
      headers: { authorization: 'Bearer alice', 'content-type': 'application/json' },
      body: JSON.stringify({ channel: 'platform:global', envelope }),
    });
    expect(await response.json()).toEqual({
      ack: (envelope.metadata as { messageId: string }).messageId,
    });
  });

  it('gives an error of the core to next', async () => {
    const core = createServerCore({ authenticate });
    await core.close();
    const failing = { ...core, handleHttp: () => Promise.reject(new Error('The core broke.')) };
    const { middleware } = createExpressWebKrnl(failing as typeof core);
    const req = {
      url: '/global/poll?channels=platform:global',
      method: 'GET',
      headers: { host: 'x', authorization: 'Bearer alice' },
      socket: {},
    } as unknown as IncomingMessage;
    const res = { on: () => {} } as unknown as ServerResponse;
    const error = await new Promise((resolve) => middleware(req, res, resolve));
    expect(error).toEqual(new Error('The core broke.'));
  });
});
