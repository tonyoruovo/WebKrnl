/**
 * @fileoverview
 * @summary CC-38: on Deno, the process ends by itself after `platform.stop()`.
 * @description
 * Boots one case of the boot cost (`tests/boot/boot.ts`) and stops it, with
 * no `Deno.exit`. The environment variable `CASE` names the case: a case of
 * `bootCases()`, or `import` to only load the modules. Without it, the
 * catalogue boots twice. CI runs it under `timeout`, so a process that stays
 * alive fails the job. The cases that start with `probe-` look for the cause
 * of CC-38.
 *
 * ```text
 *   CASE=storage timeout 30 deno run --allow-all --unstable-sloppy-imports --unstable-byonm \
 *     --unstable-bare-node-builtins tests/deno/exit.deno.ts
 *   ```
 *
 * @author MathAid
 */
import { createPlatform, type IPlatformOptions } from '../../packages/platform/src/index.ts';
import { ALONE, bootCases } from '../boot/boot.ts';

const name =
  (
    globalThis as unknown as { Deno: { env: { get(name: string): string | undefined } } }
  ).Deno.env.get('CASE') ?? 'catalogue-twice';

const off = Object.fromEntries(ALONE.map((unit) => [unit, false])) as IPlatformOptions;
const probes: Record<string, IPlatformOptions | (() => Promise<void>)> = {
  'probe-storage-memory': { ...off, storage: { backends: ['memory'], keys: null, quota: false } },
  'probe-storage-no-quota': { ...off, storage: { quota: false } },
  'probe-storage-no-keys': { ...off, storage: { keys: null } },
  'probe-storage-no-persistence': { ...off, storage: true, persistence: false },
  'probe-consent-no-persistence': { ...off, consent: true, persistence: false },
  'probe-caches': async () => {
    const cache = await caches.open('cc38');
    await cache.put(new Request('https://cc38.test/a'), new Response('a'));
    await caches.delete('cc38');
  },
  'probe-local-storage': async () => {
    localStorage.setItem('cc38', 'a');
    localStorage.removeItem('cc38');
  },
  'probe-broadcast': async () => {
    const channel = new BroadcastChannel('cc38');
    channel.addEventListener('message', () => {});
    channel.postMessage('a');
    channel.close();
  },
};

const boot = async (options: IPlatformOptions, i: number) => {
  const platform = createPlatform({
    appName: `exit-${i}`,
    routes: null,
    onError: () => {},
    ...options,
  });
  await platform.start();
  await platform.stop();
};

const probe = probes[name];
if (typeof probe === 'function') await probe();
else if (probe) await boot(probe, 0);
else if (name !== 'import') {
  const item = bootCases().find((c) => c.name === name.replace('-twice', ''));
  if (!item) throw new Error(`Unknown case "${name}".`);
  for (let i = 0; i < (name.endsWith('-twice') ? 2 : 1); i++) await boot(item.options, i);
}
console.log(`${name}: the platform stopped. The process must end now.`);

// CC-38: list what Deno still has open, and end a process that stays alive after 5 s.
const denoInternal = globalThis as unknown as {
  Deno: Record<symbol | string, unknown> & {
    internal: symbol;
    exit(code: number): never;
    unrefTimer(id: number): void;
  };
};
const core = (
  denoInternal.Deno[denoInternal.Deno.internal] as { core?: Record<string, () => unknown> }
)?.core;
console.log(`${name}: resources ${JSON.stringify(core?.resources?.() ?? null)}`);
console.log(`${name}: metrics ${JSON.stringify(core?.metrics?.() ?? null)}`);
const timer = setTimeout(() => {
  console.log(
    `${name}: still alive after 5 s, resources ${JSON.stringify(core?.resources?.() ?? null)}`,
  );
  denoInternal.Deno.exit(3);
}, 5_000) as unknown as number;
denoInternal.Deno.unrefTimer(timer);
