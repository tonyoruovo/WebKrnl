/**
 * @fileoverview
 * @summary CC-38: on Deno, the process ends by itself after `platform.stop()`.
 * @description
 * Boots one case of the boot cost (`tests/boot/boot.ts`) and stops it, with
 * no `Deno.exit`. The environment variable `CASE` names the case: a case of
 * `bootCases()`, or `import` to only load the modules. Without it, the
 * catalogue boots twice. CI runs it under `timeout`, so a process that stays
 * alive fails the job. A process that is still alive after 5 s prints the
 * resources that Deno has open, and ends with the exit code 3.
 *
 * The cause of CC-38 was the scheduler of `@webkrnl/core`: its `MessageChannel`
 * listened all the time, and Deno has no `unref()` for a port.
 *
 * ```text
 *   CASE=storage timeout 30 deno run --allow-all --unstable-sloppy-imports --unstable-byonm \
 *     --unstable-bare-node-builtins tests/deno/exit.deno.ts
 *   ```
 *
 * @author MathAid
 */
import { createPlatform, type IPlatformOptions } from '../../packages/platform/src/index.ts';
import { bootCases } from '../boot/boot.ts';

const name =
  (
    globalThis as unknown as { Deno: { env: { get(name: string): string | undefined } } }
  ).Deno.env.get('CASE') ?? 'catalogue-twice';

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

if (name !== 'import') {
  const item = bootCases().find((c) => c.name === name.replace('-twice', ''));
  if (!item) throw new Error(`Unknown case "${name}".`);
  for (let i = 0; i < (name.endsWith('-twice') ? 2 : 1); i++) await boot(item.options, i);
}
console.log(`${name}: the platform stopped. The process must end now.`);

// List what Deno still has open, and end a process that stays alive after 5 s.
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
const timer = setTimeout(() => {
  console.log(
    `${name}: still alive after 5 s, resources ${JSON.stringify(core?.resources?.() ?? null)}`,
  );
  denoInternal.Deno.exit(3);
}, 5_000) as unknown as number;
denoInternal.Deno.unrefTimer(timer);
