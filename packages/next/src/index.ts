/**
 * @fileoverview
 * @module @webkrnl/next
 * @summary The public API of `@webkrnl/next`.
 * @description
 * The Next wrapper of `@webkrnl/server-core` (docs/ARCHITECTURE.md §25.3):
 * the route handlers of the HTTP fallback, for the App Router. It does not
 * depend on Next.
 *
 * ```text
 *   @webkrnl/next
 *   +-- createNextHandlers   { GET, POST } for app/global/[...webkrnl]/route.ts
 *   ```
 *
 * @example
 * route.ts
 * ```ts
 * export const { GET, POST } = createNextHandlers(core);
 * ```
 *
 * @see [Package README](../README.md)
 * @author MathAid
 */

export { createNextHandlers } from './next';
export type { INextHandlers } from './next.types';
