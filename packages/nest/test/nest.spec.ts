/**
 * The Nest wrapper (ARCHITECTURE §25.3) on a real Node server, with a small
 * stand-in for a Nest application: `use` adds a middleware in front of the
 * controllers, and `getHttpServer` returns the server of Node.
 * `nest.framework.spec.ts` runs the same with Nest.
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

import { createServerCore } from '@webkrnl/server-core';
import { runConformance } from '@webkrnl/transport/conformance';
import { afterEach, describe, expect, it } from 'vitest';

import { WEBKRNL_CORE, attachToNest, webkrnlProvider, type INestAppLike } from '../src';

type TMiddleware = (req: IncomingMessage, res: ServerResponse, next: (e?: unknown) => void) => void;

const stops: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const stop of stops.splice(0)) await stop();
});

/** A stand-in for a Nest application: global middleware, then a controller. */
function nestApp() {
  const middleware: TMiddleware[] = [];
  const server = createServer((req, res) => {
    const run = (i: number) => {
      const next = middleware[i];
      if (next) return next(req, res, () => run(i + 1));
      res.writeHead(200, { 'content-type': 'application/json' }).end('{"controller":true}');
    };
    run(0);
  });
  const app: INestAppLike = {
    use: (handler) => middleware.push(handler as unknown as TMiddleware),
    getHttpServer: () => server,
  };
  return { app, server };
}

describe('the Nest wrapper', () => {
  it('passes every rule of the conformance runner, and keeps the controllers', async () => {
    const core = createServerCore({
      authenticate: ({ token }) => (token === 'alice' ? { userId: 'alice' } : null),
    });
    const { app, server } = nestApp();
    const detach = attachToNest(app, core);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    stops.push(async () => {
      detach();
      await core.close();
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    });
    const host = `127.0.0.1:${(server.address() as AddressInfo).port}`;
    const results = await runConformance({
      url: `ws://${host}/socket`,
      http: `http://${host}/global`,
      token: 'alice',
    });
    expect(results.filter((r) => !r.passed)).toEqual([]);
    expect(results).toHaveLength(7);
    expect(await (await fetch(`http://${host}/api/notes`)).json()).toEqual({ controller: true });
  });

  it('gives the core to the injector with a frozen value provider', () => {
    const core = createServerCore({ authenticate: () => null });
    const provider = webkrnlProvider(core);
    expect(provider).toEqual({ provide: WEBKRNL_CORE, useValue: core });
    expect(WEBKRNL_CORE).toBe('WEBKRNL_CORE');
    expect(Object.isFrozen(provider)).toBe(true);
    void core.close();
  });
});
