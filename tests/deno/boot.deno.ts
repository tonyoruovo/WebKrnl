/**
 * @fileoverview
 * @summary The boot cost on Deno (CC-20). Run it with the flags of `smoke.deno.ts` and `deno run`.
 * @description It prints a line after each case, and one report line that `scripts/boot-cost-report.ts` reads.
 * @author MathAid
 */
import { BOOT_COST_MARKER, measureBootCost } from '../boot/boot.ts';

const deno = (
  globalThis as unknown as {
    Deno: {
      version: { deno: string };
      env: { get(name: string): string | undefined };
      exit(code: number): never;
    };
  }
).Deno;
const report = await measureBootCost(
  `Deno ${deno.version.deno}`,
  Number(deno.env.get('BOOT_COST_RUNS') ?? 30),
  (line) => console.log(line),
);
console.log(BOOT_COST_MARKER + JSON.stringify(report));
// A worker or a timer that a subsystem left must not keep the process alive.
deno.exit(0);
