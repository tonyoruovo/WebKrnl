/**
 * @fileoverview
 * @summary Hosts: where a processor runs (main thread, dedicated worker, shared worker).
 * @description
 * Implements docs/ARCHITECTURE.md §8.2 and the failover triggers of §8.3.
 * A physical host reports a {@linkcode HostFailureError} when:
 *
 * 1. `unavailable`: the worker type does not exist, or the factory throws.
 * 2. `error`: the worker fires `error`, or the port fires `messageerror`.
 * 3. `handshake-timeout`: the worker does not answer the handshake in time.
 * 4. `heartbeat-missed`: a ping stays unanswered.
 *
 * On failure the worker is terminated and every pending call is rejected
 * with the same error, so the supervisor can move the work to the next host.
 *
 * ```text
 *   WorkerHost.start()
 *   +-- worker type missing / factory throws -----> unavailable
 *   +-- 'hello' handshake
 *   |     +-- no reply in time ------------------> handshake-timeout
 *   |     +-- 'error' / 'messageerror' event ----> error
 *   +-- heartbeat (shared hosts by default)
 *         +-- ping unanswered -------------------> heartbeat-missed
 *   ```
 *
 * @example
 * Hosts are normally created by a ProcessorRunner; creating one by hand
 * ```ts
 * import { createHost, createScheduler } from '@webkrnl/core';
 *
 * const host = createHost('dedicated', processorDef, { scheduler: createScheduler(), sliceBudgetMs: 5 });
 * host.onFailure((failure) => console.warn(failure.trigger));
 * await host.start();
 * await host.call(message);
 * ```
 *
 * @example
 * Running a processor on the main thread directly
 * ```ts
 * const host = new VirtualHost(() => import('./sum.processor').then((m) => m.sum), createScheduler(), 5);
 * await host.start();
 * await host.call([1, 2, 3]); // 6
 * ```
 *
 * @throws {HostFailureError} From {@linkcode WorkerHost.start}, and for calls pending when a host fails.
 * @author MathAid
 */
