/**
 * The server of {{name}}: the WebKrnl handler (the socket on /socket, the
 * HTTP fallback on /global) and the API of the app on the other paths.
 */
import { createServerCore, type IServerCore } from '@webkrnl/server-core';
import { createDenoHandler } from '@webkrnl/server-deno';

import { handleApi } from './api.ts';
import { demoUserOf } from './auth.ts';

export function createApp(): {
  readonly core: IServerCore;
  readonly handler: (request: Request) => Promise<Response>;
} {
  const core = createServerCore({ authenticate: ({ token }) => demoUserOf(token) });
  const handler = createDenoHandler(core, {
    fallback: async (request) => (await handleApi(request)) ?? new Response(null, { status: 404 }),
  });
  return { core, handler };
}
