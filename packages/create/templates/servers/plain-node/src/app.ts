/**
 * The server of {{name}}: the WebKrnl handler (the socket on /socket, the
 * HTTP fallback on /global) and the API of the app on the other paths.
 */
import type { Server } from 'node:http';

import { createServerCore, type IServerCore } from '@webkrnl/server-core';
import { createNodeServer } from '@webkrnl/server-node';

import { api } from './api.ts';
import { demoUserOf } from './auth.ts';

export function createApp(): { readonly core: IServerCore; readonly server: Server } {
  const core = createServerCore({ authenticate: ({ token }) => demoUserOf(token) });
  return { core, server: createNodeServer(core, { fallback: api }) };
}
