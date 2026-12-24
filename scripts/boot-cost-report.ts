/**
 * @fileoverview
 * @summary Makes the Markdown tables of the boot cost (CC-20) from the output of the runs.
 * @description
 * Reads the report lines (`BOOT_COST_REPORT {...}`) from the files that it
 * gets, and prints one section for each runtime, with the machine that runs
 * the script (CPU, cores, memory, system) and the date. The gate metric is the
 * 95th percentile of 30 runs (owner decision).
 *
 * ```text
 *   node scripts/boot-cost-report.ts node.log browsers.log >> "$GITHUB_STEP_SUMMARY"
 *   ```
 *
 * @author MathAid
 */
import { readFileSync } from 'node:fs';
import { cpus, platform, release, totalmem } from 'node:os';

// A type import only: Node cannot load the sources that boot.ts imports.
import type { IBootReport } from '../tests/boot/boot.ts';

/** The marker of a report line: `BOOT_COST_MARKER` of tests/boot/boot.ts. */
const BOOT_COST_MARKER = 'BOOT_COST_REPORT ';

const reports: IBootReport[] = [];
for (const file of process.argv.slice(2)) {
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const at = line.indexOf(BOOT_COST_MARKER);
    if (at >= 0) reports.push(JSON.parse(line.slice(at + BOOT_COST_MARKER.length)) as IBootReport);
  }
}
if (reports.length === 0) {
  console.error('No boot cost report in the files.');
  process.exit(1);
}

const ms = (value: number) => value.toFixed(1);
const mib = (bytes: number | null) => (bytes === null ? 'n/a' : (bytes / 1_048_576).toFixed(1));
const cpu = cpus()[0];
console.log(
  `**Machine:** ${cpu?.model ?? 'unknown CPU'}, ${cpus().length} cores, ${(totalmem() / 2 ** 30).toFixed(1)} GiB, ${platform()} ${release()}.\n`,
);
for (const report of reports) {
  console.log(`### ${report.runtime}\n`);
  console.log(
    `${report.date.slice(0, 10)}, ${report.runs} runs for each case. Times in ms, heap in MiB.\n`,
  );
  console.log('| Case | p50 | p95 | max | heap p95 | workers | own init p95 |');
  console.log('| --- | --- | --- | --- | --- | --- | --- |');
  for (const [name, result] of Object.entries(report.cases)) {
    // A case of one subsystem shows the time of that unit in INITIALIZING; base and catalogue show the slowest unit.
    const id = name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
    const unit = result.units[id];
    const slowest = Object.entries(result.units).sort((a, b) => b[1].initP95 - a[1].initP95)[0];
    const own = unit ? ms(unit.initP95) : slowest ? `${slowest[0]} ${ms(slowest[1].initP95)}` : '-';
    console.log(
      `| ${name} | ${ms(result.total.p50)} | ${ms(result.total.p95)} | ${ms(result.total.max)} | ${mib(result.heapP95)} | ${result.workers} | ${own} |`,
    );
  }
  const catalogue = report.cases.catalogue;
  if (catalogue) {
    console.log('\nThe catalogue, by unit (p95):\n');
    console.log('| Unit | init | ready |');
    console.log('| --- | --- | --- |');
    for (const [id, unit] of Object.entries(catalogue.units)) {
      console.log(`| ${id} | ${ms(unit.initP95)} | ${ms(unit.readyP95)} |`);
    }
  }
  console.log('');
}
