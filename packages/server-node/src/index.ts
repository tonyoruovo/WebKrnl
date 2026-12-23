/**
 * @fileoverview
 * @module @webkrnl/server-node
 * @summary The public API of `@webkrnl/server-node`.
 * @description
 * The Node binding of `@webkrnl/server-core` (docs/ARCHITECTURE.md §25.2):
 * the socket on an `http` or `https` server (with the `ws` package), and the
 * HTTP fallback.
 *
 * ```text
 *   @webkrnl/server-node
 *   +-- attachWebKrnl          the socket on an existing server (the 'upgrade' event)
 *   +-- createNodeHttpHandler  the HTTP fallback, for a server or a framework
 *   +-- createNodeServer       an http server with both
 *   ```
 *
 * @example
 * WebKrnl beside an application
 * ```ts
 * import { createServerCore } from '@webkrnl/server-core';
 * import { createNodeServer } from '@webkrnl/server-node';
 *
 * const core = createServerCore({ authenticate });
 * createNodeServer(core, { fallback: app }).listen(8080);
 * ```
 *
 * @see [Package README](../README.md)
 * @author MathAid
 */

export { attachWebKrnl, createNodeHttpHandler, createNodeServer } from './server-node';
export type { IAttachOptions, INodeServerOptions, TNodeHttpHandler } from './server-node.types';
