/**
 * @fileoverview
 * @summary Retry backoff: how long to wait before the next attempt.
 * @description
 * Ported from the project's original backoff library (`src/libs/backoff.ts`)
 * for every package that retries: the Queue (M3), and Network, Sync and
 * Realtime later. The formulas are unchanged; the API takes one options
 * object and the strategy is a string, so it can live in serializable
 * configuration.
 *
 * ```text
 *   strategy                    wait (before the cap)
 *   exponential                 base * 2^attempts
 *   multiplicative-exponential  base * multiplier^attempts
 *   linear                      base + attempts * multiplier
 *   exponential-jitter          random(0, base * 2^attempts)
 *   decorrelated-jitter         random(base, min(cap, previousWait * 3))
 *   ```
 *
 * | Scenario                                   | Strategy                                       |
 * |--------------------------------------------|------------------------------------------------|
 * | General-purpose transient faults           | `exponential`                                  |
 * | Tunable growth rate                        | `multiplicative-exponential`                   |
 * | Predictable, human-readable waits          | `linear`                                       |
 * | Many clients retrying the same endpoint    | `exponential-jitter` or `decorrelated-jitter`  |
 *
 * @example
 * Waiting before a retry
 * ```ts
 * import { computeBackoff } from '@webkrnl/core';
 *
 * const wait = computeBackoff({ base: 100, attempts: 3, strategy: 'exponential-jitter' });
 * await new Promise((r) => setTimeout(r, wait));
 * ```
 *
 * @example
 * Decorrelated jitter, carrying the previous wait
 * ```ts
 * let previousWait = 0;
 * for (let attempts = 1; attempts <= 5; attempts++) {
 *   previousWait = computeBackoff({ base: 100, attempts, previousWait, strategy: 'decorrelated-jitter' });
 * }
 * ```
 *
 * @see {@link https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/ Exponential backoff and jitter}
 * @author MathAid
 */
