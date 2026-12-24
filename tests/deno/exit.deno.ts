/**
 * @fileoverview
 * @summary CC-38: on Deno, the process ends by itself after `platform.stop()`.
 * @description
 * Boots one case of the boot cost (`tests/boot/boot.ts`) and stops it, with
 * no `Deno.exit`. The environment variable `CASE` names the case: a case of
 * `bootCases()`, or `import` to only load the modules. Without it, the
 * catalogue boots twice. CI runs it under `timeout`, so a process that stays
 * alive fails the job.
 *
 * ```text
 *   CASE=storage timeout 30 deno run --allow-all --unstable-sloppy-imports --unstable-byonm \
 *     --unstable-bare-node-builtins tests/deno/exit.deno.ts
 *   ```
 *
 * @author MathAid
 */
import { createPlatform } from '../../packages/platform/src/index.ts';
import { bootCases } from '../boot/boot.ts';

const name =
  (
    globalThis as unknown as { Deno: { env: { get(name: string): string | undefined } } }
  ).Deno.env.get('CASE') ?? 'catalogue-twice';

if (name !== 'import') {
  const item = bootCases().find((c) => c.name === name.replace('-twice', ''));
  if (!item) throw new Error(`Unknown case "${name}".`);
  for (let i = 0; i < (name.endsWith('-twice') ? 2 : 1); i++) {
    const platform = createPlatform({
      appName: `exit-${i}`,
      routes: null,
      onError: () => {},
      ...item.options,
    });
    await platform.start();
    await platform.stop();
  }
}
console.log(`${name}: the platform stopped. The process must end now.`);
