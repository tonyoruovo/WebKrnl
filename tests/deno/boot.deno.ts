/**
 * @fileoverview
 * @summary The boot cost on Deno (CC-20). Run it with the flags of `smoke.deno.ts` and `deno run`.
 * @description It prints one report line that `scripts/boot-cost-report.ts` reads.
 * @author MathAid
 */
import { BOOT_COST_MARKER, measureBootCost } from '../boot/boot.ts';

const deno = (
  globalThis as unknown as {
    Deno: { version: { deno: string }; env: { get(name: string): string | undefined } };
  }
).Deno;
const report = await measureBootCost(
  `Deno ${deno.version.deno}`,
  Number(deno.env.get('BOOT_COST_RUNS') ?? 30),
);
console.log(BOOT_COST_MARKER + JSON.stringify(report));
