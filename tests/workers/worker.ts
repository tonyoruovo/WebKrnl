/**
 * @fileoverview
 * @summary The Worker of the M18 gate on Cloudflare Workers: the handler and the Durable Object of `@webkrnl/server-workers`.
 * @description
 * `scripts/workerd-gate.ts` bundles this module and runs it in `workerd`
 * (Miniflare). A token is the id of its user.
 * @author MathAid
 */
import { createHubObject, createWorkersHandler } from '../../packages/server-workers/src/index.ts';

const USERS = new Set(['alice', 'bob']);

/** The Durable Object that runs the core (binding `WEBKRNL_HUB`). */
export const WebKrnlHub = createHubObject({
  authenticate: ({ token }) => (token && USERS.has(token) ? { userId: token } : null),
});

/** The fetch of the Worker. */
export default createWorkersHandler({
  binding: 'WEBKRNL_HUB',
  fallback: () => new Response('the application'),
});
