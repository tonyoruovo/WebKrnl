/**
 * The server of {{name}}: the WebKrnl handler (the socket on /socket, the
 * HTTP fallback on /global) and the API of the app on the other paths.
 */
import { createBunHandlers } from '@webkrnl/server-bun';
import { createServerCore, type IServerCore } from '@webkrnl/server-core';

import { handleApi } from './api.ts';
import { demoUserOf } from './auth.ts';

export function createApp() {
  const core: IServerCore = createServerCore({ authenticate: ({ token }) => demoUserOf(token) });
  const handlers = createBunHandlers(core, {
    fallback: async (request) => (await handleApi(request)) ?? new Response(null, { status: 404 }),
  });
  return { core, handlers };
}
