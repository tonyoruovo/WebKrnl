/**
 * The M18 gate of the Express wrapper with Express itself (ARCHITECTURE
 * §25.3). Express is not a dependency of the repository: CI installs it
 * beside the repository and gives the folder in `FRAMEWORKS_DIR`. Without it,
 * the test is skipped.
 */
import type { Server } from 'node:http';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';

import { createServerCore } from '@webkrnl/server-core';
import { runConformance, testEnvelope } from '@webkrnl/transport/conformance';
import { describe, expect, it } from 'vitest';

import { createExpressWebKrnl, type TExpressMiddleware } from '../src';

const directory = process.env.FRAMEWORKS_DIR;

/** The part of Express that the test uses. */
interface IExpress {
  (): {
    use(handler: unknown): void;
    get(path: string, handler: (req: unknown, res: { send(body: string): void }) => void): void;
    listen(port: number, host: string, ready: () => void): Server;
  };
  json(): TExpressMiddleware;
}

describe.skipIf(!directory)('M18 gate: the Express wrapper with Express', () => {
  it('passes every rule of the conformance runner on an Express app with express.json()', async () => {
    const load = createRequire(join(directory!, 'package.json'));
    const express = load('express') as IExpress;
    console.log('express', (load('express/package.json') as { version: string }).version);
    const core = createServerCore({
      authenticate: ({ token }) => (token === 'alice' ? { userId: 'alice' } : null),
    });
    const webkrnl = createExpressWebKrnl(core);
    const app = express();
    app.use(express.json());
    app.use(webkrnl.middleware);
    app.get('/api/notes', (_req, res) => res.send('the app'));
    const server = await new Promise<Server>((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const detach = webkrnl.attach(server);
    const host = `127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const results = await runConformance({
        url: `ws://${host}/socket`,
        http: `http://${host}/global`,
        token: 'alice',
      });
      expect(results.filter((r) => !r.passed)).toEqual([]);
      expect(results).toHaveLength(7);
      expect(await (await fetch(`http://${host}/api/notes`)).text()).toBe('the app');
      const envelope = testEnvelope('global', 'express:json');
      const answer = await fetch(`http://${host}/global/publish`, {
        method: 'POST',
        headers: { authorization: 'Bearer alice', 'content-type': 'application/json' },
        body: JSON.stringify({ channel: 'platform:global', envelope }),
      });
      expect(answer.status).toBe(200);
    } finally {
      detach();
      await core.close();
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
