/**
 * The Worker of {{name}}: the WebKrnl handler (the socket on /socket, the
 * HTTP fallback on /global) runs in the Durable Object `WebKrnlHub`, and the
 * API of the app answers the other paths. The notes of the API live in the
 * memory of one isolate only: keep them in KV, D1 or a Durable Object.
 */
import { createHubObject, createWorkersHandler } from '@webkrnl/server-workers';

import { handleApi } from './api.ts';
import { demoUserOf } from './auth.ts';

/** The Durable Object that runs the WebKrnl handler (the binding `WEBKRNL_HUB` of wrangler.toml). */
export const WebKrnlHub = createHubObject({ authenticate: ({ token }) => demoUserOf(token) });

export default createWorkersHandler({
  binding: 'WEBKRNL_HUB',
  fallback: async (request) => (await handleApi(request)) ?? new Response(null, { status: 404 }),
});
