/**
 * The server of {{name}}: a Nest app with the WebKrnl handler (the socket on
 * /socket, the HTTP fallback on /global) and the API of the app.
 */
import 'reflect-metadata';

import { Module, type INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { attachToNest, webkrnlProvider } from '@webkrnl/nest';
import { createServerCore, type IServerCore } from '@webkrnl/server-core';

import { demoUserOf } from './auth.ts';
import { NotesController } from './notes.controller.ts';

export async function createApp(): Promise<{
  readonly app: INestApplication;
  readonly core: IServerCore;
}> {
  const core = createServerCore({ authenticate: ({ token }) => demoUserOf(token) });

  // A controller or a provider gets the core with @Inject(WEBKRNL_CORE).
  @Module({ controllers: [NotesController], providers: [webkrnlProvider(core)] })
  class AppModule {}

  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'] });
  attachToNest(app, core); // after create, before listen
  return { app, core };
}
