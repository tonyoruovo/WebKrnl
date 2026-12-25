/**
 * @fileoverview
 * @summary The measurement of the boot cost (CC-20, ARCHITECTURE §25.4): the same code on every runtime.
 * @description
 * Boots the platform many times in each case, and returns the 50th and 95th
 * percentiles. The gate metric is the 95th percentile of 30 runs (owner
 * decision). One run before the measured runs warms the runtime up.
 *
 * ```text
 *   case        the platform with
 *   base        the centralized subsystems and the Logger only
 *   <name>      the base and one subsystem (Sync also needs Network)
 *   catalogue   the defaults of createPlatform
 *
 *   each run    total     createPlatform + start(), until every unit is READY
 *               init      the time of each unit in INITIALIZING (its own cost)
 *               ready     the time from the start to READY of each unit
 *               heap      the heap after start() minus before (where the runtime gives it)
 *               workers   the Worker and SharedWorker objects that the boot made
 *   ```
 *
 * The Hub needs a page of the site, and Auth, Realtime and Analytics need
 * the configuration of an application, so they are not measured alone.
 *
 * @author MathAid
 */

import { createPlatform, type IPlatformOptions } from '../../packages/platform/src/index.ts';

/** The optional subsystems that boot without the configuration of an application. */
export const ALONE = [
  'crypto',
  'storage',
  'consent',
  'settings',
  'network',
  'sync',
  'translation',
  'designSystem',
] as const;

/** One case: a name and the options of the platform. */
export interface IBootCase {
  readonly name: string;
  readonly options: IPlatformOptions;
}

/** The result of one case. */
export interface IBootCaseResult {
  readonly total: { readonly p50: number; readonly p95: number; readonly max: number };
  readonly heapP95: number | null;
  readonly workers: number;
  readonly units: Record<string, { readonly initP95: number; readonly readyP95: number }>;
}

/** The result of every case on one runtime. */
export interface IBootReport {
  readonly runtime: string;
  readonly runs: number;
  readonly date: string;
  readonly cases: Record<string, IBootCaseResult>;
}

/** The subsystem of each feature that boots alone: its key in the options of the platform. */
const SUBSYSTEM_OF = {
  crypto: 'security',
  storage: 'state',
  consent: 'security',
  settings: 'state',
  network: 'transport',
  sync: 'state',
  translation: 'branding',
  designSystem: 'branding',
} as const satisfies Record<(typeof ALONE)[number], keyof IPlatformOptions>;

/** The options of the platform with the features of `on` on, and the other features of `ALONE` off. */
function optionsWith(on: readonly string[]): IPlatformOptions {
  const options: Record<string, Record<string, boolean>> = {};
  for (const name of ALONE) (options[SUBSYSTEM_OF[name]] ??= {})[name] = on.includes(name);
  return options as IPlatformOptions;
}

/** The cases, in order. */
export function bootCases(): IBootCase[] {
  return [
    { name: 'base', options: optionsWith([]) },
    ...ALONE.map((name) => ({
      name,
      options: optionsWith(name === 'sync' ? [name, 'network'] : [name]),
    })),
    { name: 'catalogue', options: {} },
  ];
}

/** The value at a percentile of sorted numbers (nearest rank). */
export function percentile(values: readonly number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)] ?? 0;
}

/** The used heap in bytes, where the runtime gives it. */
function heapUsed(): number | null {
  const scope = globalThis as {
    process?: { memoryUsage?: () => { heapUsed: number } };
    Deno?: { memoryUsage?: () => { heapUsed: number } };
  };
  const fromProcess = scope.process?.memoryUsage?.().heapUsed;
  if (typeof fromProcess === 'number') return fromProcess;
  const fromDeno = scope.Deno?.memoryUsage?.().heapUsed;
  if (typeof fromDeno === 'number') return fromDeno;
  const fromChrome = (performance as { memory?: { usedJSHeapSize: number } }).memory
    ?.usedJSHeapSize;
  return typeof fromChrome === 'number' ? fromChrome : null;
}

/** Counts the workers that the code makes until `stop`. */
function countWorkers(): { count: () => number; stop: () => void } {
  let count = 0;
  const scope = globalThis as Record<string, unknown>;
  const originals: Array<[string, unknown]> = [];
  for (const name of ['Worker', 'SharedWorker']) {
    const Original = scope[name] as (new (...args: unknown[]) => object) | undefined;
    if (typeof Original !== 'function') continue;
    originals.push([name, Original]);
    scope[name] = new Proxy(Original, {
      construct(target, args) {
        count++;
        return Reflect.construct(target, args) as object;
      },
    });
  }
  return {
    count: () => count,
    stop: () => {
      for (const [name, original] of originals) scope[name] = original;
    },
  };
}

let serial = 0;

/** Boots the platform once, and returns its timings. */
async function bootOnce(options: IPlatformOptions) {
  const workers = countWorkers();
  const heapBefore = heapUsed();
  const start = performance.now();
  const platform = createPlatform({
    appName: `boot-cost-${Date.now()}-${++serial}`,
    routes: null,
    onError: () => {},
    ...options,
  });
  const timeline: Record<string, { initializing?: number; ready?: number }> = {};
  const record = () => {
    const at = performance.now() - start;
    for (const [id, snapshot] of Object.entries(platform.kernel.statuses.getSnapshot())) {
      const times = (timeline[id] ??= {});
      if (snapshot.status === 'INITIALIZING') times.initializing ??= at;
      if (snapshot.status === 'READY') times.ready ??= at;
    }
  };
  const stop = platform.kernel.statuses.subscribe(record);
  record();
  await platform.start();
  record();
  const total = performance.now() - start;
  const heapAfter = heapUsed();
  stop();
  workers.stop();
  await platform.stop();
  return {
    total,
    heap: heapBefore === null || heapAfter === null ? null : heapAfter - heapBefore,
    workers: workers.count(),
    timeline,
  };
}

/** The longest wait for one boot, in milliseconds: a boot that takes longer stops the measurement. */
export const BOOT_TIMEOUT_MS = 30_000;

/** Boots once, and throws when the boot or the stop takes longer than {@link BOOT_TIMEOUT_MS}. */
async function bootWithin(name: string, options: IPlatformOptions) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(
      () => reject(new Error(`The case "${name}" did not boot and stop in ${BOOT_TIMEOUT_MS} ms.`)),
      BOOT_TIMEOUT_MS,
    );
  });
  try {
    return await Promise.race([bootOnce(options), late]);
  } finally {
    clearTimeout(timer);
  }
}

/** Measures every case, `runs` times each, after one run to warm up. `progress` gets a line after each case. */
export async function measureBootCost(
  runtime: string,
  runs = 30,
  progress: (line: string) => void = () => {},
): Promise<IBootReport> {
  const cases: Record<string, IBootCaseResult> = {};
  for (const item of bootCases()) {
    progress(`${runtime}: ${item.name}...`);
    await bootWithin(item.name, item.options); // warm-up
    const samples: Array<Awaited<ReturnType<typeof bootOnce>>> = [];
    for (let i = 0; i < runs; i++) samples.push(await bootWithin(item.name, item.options));
    const ids = [...new Set(samples.flatMap((s) => Object.keys(s.timeline)))].sort();
    const heaps = samples.map((s) => s.heap).filter((h): h is number => h !== null);
    cases[item.name] = {
      total: {
        p50: percentile(
          samples.map((s) => s.total),
          50,
        ),
        p95: percentile(
          samples.map((s) => s.total),
          95,
        ),
        max: Math.max(...samples.map((s) => s.total)),
      },
      heapP95: heaps.length ? percentile(heaps, 95) : null,
      workers: Math.max(...samples.map((s) => s.workers)),
      units: Object.fromEntries(
        ids.map((id) => {
          const own = samples.map((s) => {
            const t = s.timeline[id];
            return t?.ready !== undefined && t.initializing !== undefined
              ? t.ready - t.initializing
              : 0;
          });
          const ready = samples.map((s) => s.timeline[id]?.ready ?? s.total);
          return [id, { initP95: percentile(own, 95), readyP95: percentile(ready, 95) }];
        }),
      ),
    };
  }
  return { runtime, runs, date: new Date().toISOString(), cases };
}

/** The marker of a report line in the output of a run. */
export const BOOT_COST_MARKER = 'BOOT_COST_REPORT ';
