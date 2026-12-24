/**
 * The boot cost in a browser (CC-20). It runs only when the browser project
 * provides `bootCost` (`BOOT_COST=1`), because it boots the platform about
 * 300 times. `scripts/boot-cost-report.ts` reads the report line from the output.
 */
import { describe, expect, inject, it } from 'vitest';

import { BOOT_COST_MARKER, measureBootCost } from './boot';

declare module 'vitest' {
  export interface ProvidedContext {
    /** `true` when the boot cost runs (`BOOT_COST=1`). */
    bootCost: boolean;
    /** The number of runs of each case. */
    bootCostRuns: number;
  }
}

/** A name for the browser, from its user agent (the WebKit of Playwright says "Macintosh" on every system). */
function browserName(agent: string): string {
  const mobile = /Mobile/.test(agent) ? ' (mobile)' : '';
  const match =
    /Edg\/([\d.]+)/.exec(agent) ??
    /Firefox\/([\d.]+)/.exec(agent) ??
    /(?:HeadlessChrome|Chrome)\/([\d.]+)/.exec(agent) ??
    /Version\/([\d.]+).*Safari/.exec(agent);
  const engine = /Edg\//.test(agent)
    ? 'Edge'
    : /Firefox\//.test(agent)
      ? 'Firefox'
      : /Chrome\//.test(agent)
        ? 'Chromium'
        : 'WebKit';
  return `${engine} ${match?.[1] ?? '?'}${mobile}`;
}

describe.skipIf(!inject('bootCost'))('the boot cost in a browser', () => {
  it('measures every case', async () => {
    const report = await measureBootCost(browserName(navigator.userAgent), inject('bootCostRuns'));
    console.log(BOOT_COST_MARKER + JSON.stringify(report));
    expect(Object.keys(report.cases)).toContain('catalogue');
  }, 900_000);
});
