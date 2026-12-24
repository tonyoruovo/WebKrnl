/**
 * The boot cost on Node (CC-20). It runs only with `BOOT_COST=1`, because it
 * boots the platform about 300 times. `scripts/boot-cost-report.ts` reads the
 * report line from the output.
 */
import { describe, expect, it } from 'vitest';

import { BOOT_COST_MARKER, measureBootCost } from './boot';

describe.skipIf(process.env.BOOT_COST !== '1')('the boot cost on Node', () => {
  it('measures every case', async () => {
    const report = await measureBootCost(
      `Node ${process.version}`,
      Number(process.env.BOOT_COST_RUNS ?? 30),
    );
    console.log(BOOT_COST_MARKER + JSON.stringify(report));
    expect(Object.keys(report.cases)).toContain('catalogue');
  }, 900_000);
});
