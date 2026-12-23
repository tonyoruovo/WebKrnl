/**
 * @fileoverview
 * @module @webkrnl/core/worker
 * @summary `@webkrnl/core/worker`: serve a processor module from a worker entry file.
 * @description
 * The entry point worker files import. A worker entry file is two lines:
 * import the processor module, and pass it to {@linkcode serveProcessor}.
 *
 * It works in dedicated workers (messages on the worker scope) and shared
 * workers (one port per connecting tab). `setup` runs once per worker, on the
 * first handshake; in a shared worker, one-way posts go to every connected
 * tab.
 *
 * ```text
 *   tab (WorkerHost)                       worker (serveProcessor)
 *   'hello' ------------------------------> setup() once, reply { ok, host }
 *   'call'  message ----------------------> module.handle(message), reply result
 *   'ping'  n -----------------------------> reply n
 *   <-------------------------------------- 'post' notes from scope.post()
 *   'close' ------------------------------> teardown() (dedicated workers)
 *   ```
 *
 * @example
 * A dedicated or shared worker entry file
 * ```ts
 * // sync.worker.ts
 * import { serveProcessor } from '@webkrnl/core/worker';
 * import { syncProcessor } from './sync.processor';
 *
 * serveProcessor(syncProcessor);
 * ```
 *
 * @example
 * A larger slice budget for a worker that may block its own thread
 * ```ts
 * serveProcessor(indexProcessor, { sliceBudgetMs: 50 });
 * ```
 *
 * @see [Package README](../README.md#processors-and-workers)
 * @author MathAid
 */

export { serveProcessor } from './processor.utils';
