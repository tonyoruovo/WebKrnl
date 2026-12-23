/**
 * @fileoverview
 * @module @webkrnl/server-workers
 * @summary The public API of `@webkrnl/server-workers`.
 * @description
 * The Cloudflare Workers binding of `@webkrnl/server-core`
 * (docs/ARCHITECTURE.md §25.2): a Worker that routes to a Durable Object,
 * which runs the core.
 *
 * ```text
 *   @webkrnl/server-workers
 *   +-- createWorkersHandler   the fetch of the Worker: the paths of WebKrnl go to the object
 *   +-- createHubObject        the class of the Durable Object that runs a core
 *   ```
 *
 * @example
 * The Worker
 * ```ts
 * export const WebKrnlHub = createHubObject({ authenticate });
 * export default createWorkersHandler({ binding: 'WEBKRNL_HUB' });
 * ```
 *
 * @see [Package README](../README.md)
 * @author MathAid
 */

export { WorkersBindingError, WorkersRuntimeError } from './server-workers.error';
export { createHubObject, createWorkersHandler } from './server-workers';
export type {
  IDurableObjectNamespace,
  IDurableObjectStub,
  IHubObjectOptions,
  IWorkersHandlerOptions,
  IWorkersRuntime,
  IWorkersSocket,
  THubObjectClass,
} from './server-workers.types';
