/**
 * @fileoverview
 * @module @webkrnl/server-core
 * @summary The public API of `@webkrnl/server-core`.
 * @description
 * The server handler of the Global wire protocol (docs/WIRE-PROTOCOL.md,
 * docs/ARCHITECTURE.md §25.1). It is runtime neutral: a binding
 * (`@webkrnl/server-node`, `server-deno`, `server-bun`, `server-workers`)
 * gives it the sockets and the HTTP requests of its runtime.
 *
 * ```text
 *   @webkrnl/server-core
 *   +-- createServerCore     the handler: connect(socket, request), handleHttp(request), close()
 *   +-- createMemoryBus      the bus in memory (several cores in one process)
 *   +-- tokenOf              the token of a request (Bearer header, access_token)
 *   +-- isReservedTopic / isKnownReservedTopic
 *   +-- GLOBAL_TOPIC, WINDOW_TOPIC_PREFIX, SERVER_CLOSE_CODE, SERVER_CORE_DEFAULTS
 *   ```
 *
 * @example
 * A handler that checks a token
 * ```ts
 * import { createServerCore } from '@webkrnl/server-core';
 *
 * const core = createServerCore({
 *   authenticate: async ({ token }) => (token ? { userId: await userOf(token) } : null),
 * });
 * ```
 *
 * @see [Package README](../README.md)
 * @author MathAid
 */

export { createMemoryBus } from './bus';
export {
  GLOBAL_TOPIC,
  SERVER_CLOSE_CODE,
  SERVER_CORE_DEFAULTS,
  WINDOW_TOPIC_PREFIX,
} from './server-core.const';
export { ServerCoreOptionsError } from './server-core.error';
export { isKnownReservedTopic, isReservedTopic } from './server-core.schema';
export { createServerCore } from './server-core';
export type {
  IAudienceInput,
  IAuthenticateInput,
  IBusMessage,
  IServerBus,
  IServerConnection,
  IServerCore,
  IServerCoreOptions,
  IServerIdentity,
  IServerSocket,
} from './server-core.types';
export { tokenOf } from './server-core.utils';
