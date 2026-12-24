/**
 * @fileoverview
 * @summary The boot cost on Bun (CC-20). Run it with `bun run tests/bun/boot.bun.ts`.
 * @description It prints one report line that `scripts/boot-cost-report.ts` reads.
 * @author MathAid
 */
import { BOOT_COST_MARKER, measureBootCost } from '../boot/boot.ts';

const bun = (globalThis as unknown as { Bun: { version: string } }).Bun;
const report = await measureBootCost(
  `Bun ${bun.version}`,
  Number(process.env.BOOT_COST_RUNS ?? 30),
);
console.log(BOOT_COST_MARKER + JSON.stringify(report));
