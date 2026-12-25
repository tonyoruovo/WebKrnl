/**
 * @fileoverview
 * @summary The runtime gate of the client packages: every boot case starts, each unit gets to `READY`, and the platform stops.
 * @description
 * A runtime gate runs this on a runtime other than Node (Bun now). It is
 * the evidence of the runtimes table (`docs/RUNTIMES.md`,
 * `scripts/runtimes.ts`) for the client packages: `core`, the five groups
 * and `platform`. It uses no API of a test runner, so any runtime with ES
 * modules and TypeScript can run it.
 *
 * A unit that is `DEGRADED` passes: it runs with less (for example Storage
 * without IndexedDB). A unit that is `FAILED`, or an error that a unit
 * reports without a caller, fails the case. In the case `catalogue` (every
 * subsystem on), each unit must run. In the other cases, a unit can stay
 * `UNINITIALIZED` when the case keeps a dependency of it off (Settings
 * needs Consent).
 *
 * @example
 * On Bun
 * ```ts
 * // bun run tests/bun/platform.bun.ts
 * ```
 *
 * @author MathAid
 */

import { createPlatform } from '../../packages/platform/src/index.ts';

import { bootCases } from './boot.ts';

/** The statuses of a unit that runs. */
const RUNNING = new Set(['READY', 'BUSY', 'DEGRADED']);

/**
 * @summary Boots and stops each case once, and returns the problems.
 * @returns {Promise<string[]>} One line for each problem. Empty when every case passes.
 */
export async function runRuntimeGate(): Promise<string[]> {
  const problems: string[] = [];
  for (const item of bootCases()) {
    const errors: string[] = [];
    const platform = createPlatform({
      appName: `runtime-gate-${item.name}`,
      routes: null,
      persistence: false,
      onError: (error, unitId) =>
        errors.push(`${unitId}: ${String((error as Error)?.message ?? error)}`),
      ...item.options,
    });
    await platform.start();
    const statuses = platform.kernel.statuses.getSnapshot();
    const all = item.name === 'catalogue';
    const stopped = platform.ids.filter((id) => {
      const status = statuses[id]?.status ?? 'unknown';
      return all ? !RUNNING.has(status) : status === 'FAILED';
    });
    await platform.stop();
    for (const id of stopped) problems.push(`${item.name}: ${id} is ${statuses[id]?.status}`);
    for (const error of errors) problems.push(`${item.name}: ${error}`);
    const ran = platform.ids.filter((id) => RUNNING.has(statuses[id]?.status ?? 'unknown'));
    if (!stopped.length && !errors.length)
      console.log(`${item.name}: ${ran.length} units ran, and the platform stopped.`);
  }
  return problems;
}
