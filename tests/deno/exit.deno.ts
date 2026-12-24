/**
 * @fileoverview
 * @summary CC-38: on Deno, the process ends by itself after `platform.stop()`.
 * @description
 * Boots the catalogue twice and stops it, with no `Deno.exit`. CI runs it
 * under `timeout`, so a process that stays alive fails the job.
 *
 * ```text
 *   timeout 120 deno run --allow-all --unstable-sloppy-imports --unstable-byonm \
 *     --unstable-bare-node-builtins tests/deno/exit.deno.ts
 *   ```
 *
 * @author MathAid
 */
import { createPlatform } from '../../packages/platform/src/index.ts';

for (let i = 0; i < 2; i++) {
  const platform = createPlatform({ appName: `exit-${i}`, routes: null, onError: () => {} });
  await platform.start();
  await platform.stop();
}
console.log('The platform stopped. The process must end now.');
