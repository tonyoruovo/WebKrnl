/**
 * @fileoverview
 * @summary The main-thread task scheduler behind virtual hosts.
 * @description
 * Implements the fallback chain of docs/ARCHITECTURE.md §8.2:
 *
 * ```text
 *   postTask:  scheduler.postTask  -->  MessageChannel macrotask  -->  setTimeout(0)
 *   yield:     scheduler.yield     -->  a postTask round-trip
 *   idle:      requestIdleCallback -->  a background postTask
 *   ```
 *
 * `queueMicrotask` is deliberately absent: a microtask does not give the
 * thread back to the browser, so it cannot keep input responsive.
 *
 * @example
 * Running work as a separate task
 * ```ts
 * import { createScheduler } from '@webkrnl/core';
 *
 * const scheduler = createScheduler();
 * const result = await scheduler.postTask(() => expensive(), 'background');
 * ```
 *
 * @example
 * Yielding inside a long loop on the main thread
 * ```ts
 * for (const chunk of chunks) {
 *   process(chunk);
 *   await scheduler.yield();
 * }
 * ```
 *
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/Prioritized_Task_Scheduling_API Prioritized Task Scheduling API}
 * @author MathAid
 */
