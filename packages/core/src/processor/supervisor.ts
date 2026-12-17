/**
 * @fileoverview
 * @summary Hybrid failover: runs a processor on its preferred host, moving down the list on failure.
 * @description
 * Implements docs/ARCHITECTURE.md §8.3 and §8.5. A {@linkcode ProcessorRunner}
 * tries the hosts in order, skipping ones over the worker budget. When the
 * running host fails, the runner switches to the next host and re-runs the
 * calls that were in flight. A failed host is not retried until the runner
 * restarts. The last host is always `virtual`.
 *
 * ```text
 *   hosts: [shared, dedicated, virtual]
 *
 *   start   shared --x unavailable --> dedicated (ok)          failovers: [shared]
 *   call    dedicated --x heartbeat-missed --> virtual          failovers: [shared, dedicated]
 *           the in-flight call is re-run on virtual
 *   ```
 *
 * @example
 * Running a processor outside the kernel
 * ```ts
 * import { ProcessorRunner } from '@webkrnl/core';
 *
 * const runner = new ProcessorRunner(sumDef);
 * await runner.start();
 * await runner.call([1, 2, 3]); // 6, on the best available host
 * runner.status.getSnapshot();  // { host: 'dedicated', failovers: [] }
 * await runner.stop();
 * ```
 *
 * @example
 * Showing failovers in a diagnostics panel
 * ```ts
 * const sum = ctx.processor('sum');
 * sum.status.subscribe(() => {
 *   const { host, failovers } = sum.status.getSnapshot();
 *   panel.textContent = `${host} (${failovers.map((f) => `${f.host}: ${f.trigger}`).join(', ')})`;
 * });
 * ```
 *
 * @throws {ProcessorStartError} From {@linkcode ProcessorRunner.start} when no host can start.
 * @author MathAid
 */
