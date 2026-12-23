/**
 * @fileoverview
 * @module @webkrnl/server-deno
 * @summary The public API of `@webkrnl/server-deno`.
 * @description
 * The Deno binding of `@webkrnl/server-core` (docs/ARCHITECTURE.md §25.2):
 * one handler for `Deno.serve`, for the socket and the HTTP fallback.
 *
 * ```text
 *   @webkrnl/server-deno
 *   +-- createDenoHandler   (request) => Promise<Response>, for Deno.serve
 *   +-- DenoRuntimeError    the handler upgraded a socket outside Deno
 *   ```
 *
 * @example
 * A server
 * ```ts
 * Deno.serve({ port: 8080 }, createDenoHandler(createServerCore({ authenticate })));
 * ```
 *
 * @see [Package README](../README.md)
 * @author MathAid
 */

export { DenoRuntimeError } from './server-deno.error';
export { createDenoHandler } from './server-deno';
export type { IDenoHandlerOptions } from './server-deno.types';
