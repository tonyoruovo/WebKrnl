/**
 * @fileoverview
 * @summary CC-38: on Deno, a platform that boots and stops leaves no timer, worker or channel open.
 * @description
 * Each case of the boot cost (`tests/boot/boot.ts`) boots the platform and
 * stops it in its own `Deno.test`. The sanitizers of `Deno.test` fail a test
 * that leaves an async operation or a resource open, and `--trace-leaks`
 * shows where it started. An open resource keeps the Deno process alive.
 *
 * ```text
 *   deno test --no-check --allow-all --unstable-sloppy-imports --unstable-byonm \
 *     --unstable-bare-node-builtins --trace-leaks tests/deno/stop.deno.ts
 *   ```
 *
 * @author MathAid
 */
import { createPlatform } from '../../packages/platform/src/index.ts';
import { bootCases } from '../boot/boot.ts';

const deno = (
  globalThis as unknown as {
    Deno: { test(name: string, run: () => Promise<void>): void };
  }
).Deno;

for (const item of bootCases()) {
  deno.test(`"${item.name}" boots, stops and leaves nothing open (CC-38)`, async () => {
    const platform = createPlatform({
      appName: `stop-${item.name}`,
      routes: null,
      onError: () => {},
      ...item.options,
    });
    await platform.start();
    await platform.stop();
  });
}
