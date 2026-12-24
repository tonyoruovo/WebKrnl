/**
 * The WebKrnl handler of {{name}}, and the notes of the API. Next loads a
 * module again on each change, and the custom server (server.ts) and the
 * route handlers load it in two graphs of modules. So both values live on
 * `globalThis`, and every module gets the same ones.
 */
import { createServerCore, type IServerCore } from '@webkrnl/server-core';

import { demoUserOf } from './auth.ts';

const shared = globalThis as { webkrnl?: IServerCore; notes?: Map<string, unknown> };

export const core: IServerCore = (shared.webkrnl ??= createServerCore({
  authenticate: ({ token }) => demoUserOf(token),
}));

/** The notes of Sync. It keeps them in memory: replace the map with your database. */
export const notes: Map<string, unknown> = (shared.notes ??= new Map());
