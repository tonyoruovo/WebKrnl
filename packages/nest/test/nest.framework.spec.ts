/**
 * The M18 gate of the Nest wrapper with Nest itself (ARCHITECTURE §25.3),
 * with the adapter of Express and the adapter of Fastify. Nest is not a
 * dependency of the repository: CI installs it beside the repository and
 * gives the folder in `FRAMEWORKS_DIR`. Without it, the test is skipped.
 *
 * The test has no decorator syntax: it calls the decorators of Nest as
 * functions, so the repository needs no setting for legacy decorators.
 */
import type { Server } from 'node:http';
import { createRequire } from 'node:module';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';

import { createServerCore } from '@webkrnl/server-core';
import { runConformance } from '@webkrnl/transport/conformance';
import { describe, expect, it } from 'vitest';

import { WEBKRNL_CORE, attachToNest, webkrnlProvider, type INestAppLike } from '../src';

const directory = process.env.FRAMEWORKS_DIR;

type TDecorator = (...target: unknown[]) => unknown;
interface INestApp extends INestAppLike {
  listen(port: number, host: string): Promise<unknown>;
  get(token: string): unknown;
  close(): Promise<void>;
}

describe.skipIf(!directory)('M18 gate: the Nest wrapper with Nest', () => {
  for (const adapter of ['express', 'fastify'] as const) {
    it(`passes every rule of the conformance runner on a Nest app (${adapter} adapter)`, async () => {
      const load = createRequire(join(directory!, 'package.json'));
      load('reflect-metadata');
      const { NestFactory } = load('@nestjs/core') as {
        NestFactory: { create(module: unknown, ...rest: unknown[]): Promise<INestApp> };
      };
      const common = load('@nestjs/common') as Record<
        'Module' | 'Controller' | 'Get',
        (arg?: unknown) => TDecorator
      >;
      console.log(
        '@nestjs/core',
        (load('@nestjs/core/package.json') as { version: string }).version,
      );

      const core = createServerCore({
        authenticate: ({ token }) => (token === 'alice' ? { userId: 'alice' } : null),
      });
      class NotesController {
        list() {
          return { controller: true };
        }
      }
      common.Controller('api')(NotesController);
      common.Get('notes')(
        NotesController.prototype,
        'list',
        Object.getOwnPropertyDescriptor(NotesController.prototype, 'list'),
      );
      class AppModule {}
      common.Module({ controllers: [NotesController], providers: [webkrnlProvider(core)] })(
        AppModule,
      );

      const extra =
        adapter === 'fastify'
          ? [
              new (
                load('@nestjs/platform-fastify') as { FastifyAdapter: new () => unknown }
              ).FastifyAdapter(),
            ]
          : [];
      const app = await NestFactory.create(AppModule, ...extra, { logger: false });
      const detach = attachToNest(app, core);
      await app.listen(0, '127.0.0.1');
      const host = `127.0.0.1:${((app.getHttpServer() as Server).address() as AddressInfo).port}`;
      try {
        expect(app.get(WEBKRNL_CORE)).toBe(core);
        const results = await runConformance({
          url: `ws://${host}/socket`,
          http: `http://${host}/global`,
          token: 'alice',
        });
        expect(results.filter((r) => !r.passed)).toEqual([]);
        expect(results).toHaveLength(7);
        expect(await (await fetch(`http://${host}/api/notes`)).json()).toEqual({
          controller: true,
        });
      } finally {
        detach();
        await core.close();
        await app.close();
      }
    });
  }
});
