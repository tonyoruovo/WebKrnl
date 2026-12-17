/**
 * @fileoverview
 * @summary A bounded, append-only list with an observable view.
 * @description
 * Logs, histories and trails keep their last N items. A {@linkcode createStore}
 * of an array would copy and freeze the whole array on every append; a
 * {@linkcode RingBuffer} appends in place and builds the frozen snapshot only
 * when someone reads it after a change.
 *
 * ```text
 *   push(item) --> [ oldest ... newest ]   (capacity reached: the oldest is evicted, `dropped` + 1)
 *                         |
 *                  view.getSnapshot()  --> frozen copy, rebuilt only after a change
 *                  view.subscribe(fn)  --> fn runs once per task after changes
 *   ```
 *
 * Items are frozen as they are pushed, so a snapshot never needs a deep copy.
 *
 * @example
 * A log of the last 100 events
 * ```ts
 * const events = createRingBuffer<string>(100);
 * events.push('started');
 * events.view.getSnapshot(); // ['started']
 * ```
 *
 * @example
 * Rendering it
 * ```ts
 * events.view.subscribe(() => render(events.view.getSnapshot()));
 * ```
 *
 * @author MathAid
 */
