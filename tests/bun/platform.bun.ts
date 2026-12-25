/**
 * @fileoverview
 * @summary The runtime gate on Bun: every boot case of the platform starts, each unit runs, and the platform stops.
 * @description
 * The evidence of the Bun column of `docs/RUNTIMES.md` for `core`, the five
 * groups and `platform`. CI runs it in the job "Bun smoke tests".
 *
 * @example
 * Run it
 * ```ts
 * // bun run tests/bun/platform.bun.ts
 * ```
 *
 * @author MathAid
 */

import { runRuntimeGate } from '../boot/runtime-gate.ts';

const problems = await runRuntimeGate();
for (const problem of problems) console.error(problem);
console.log(`${problems.length} problem(s) on Bun.`);
// A worker or a timer that a subsystem left must not keep the process alive.
process.exit(problems.length ? 1 : 0);
