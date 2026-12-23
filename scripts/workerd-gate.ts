/**
 * @fileoverview
 * @summary The M18 gate on Cloudflare Workers: the conformance runner against `@webkrnl/server-workers` in `workerd`.
 * @description
 * Bundles `tests/workers/worker.ts` with rolldown, runs it in Miniflare (the
 * local `workerd` runtime) with the Durable Object binding `WEBKRNL_HUB`, and
 * runs the conformance runner of `@webkrnl/realtime/conformance` against it.
 * Miniflare is not a dependency of the repository: give the folder where it
 * is installed with `MINIFLARE_DIR` (CI: `npm install --prefix <dir> miniflare`).
 * The script exits with code 1 when a rule fails.
 *
 * ```text
 *   MINIFLARE_DIR=/tmp/mf node scripts/workerd-gate.ts
 *   ```
 *
 * @author MathAid
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { rolldown } from 'rolldown';

import { runConformance, testEnvelope } from '../packages/realtime/src/conformance/index.ts';

const directory = process.env.MINIFLARE_DIR;
if (!directory) {
  console.error('Set MINIFLARE_DIR to the folder where miniflare is installed.');
  process.exit(2);
}
const miniflarePath = createRequire(join(directory, 'package.json')).resolve('miniflare');
const { Miniflare } = (await import(pathToFileURL(miniflarePath).href)) as {
  Miniflare: new (options: object) => { ready: Promise<URL>; dispose(): Promise<void> };
};

// One ES module for workerd: every import is bundled.
const out = mkdtempSync(join(tmpdir(), 'webkrnl-workerd-'));
const script = join(out, 'worker.mjs');
const bundle = await rolldown({
  input: fileURLToPath(new URL('../tests/workers/worker.ts', import.meta.url)),
  platform: 'neutral',
  logLevel: 'silent',
});
await bundle.write({ file: script, format: 'esm' });
await bundle.close();

const mf = new Miniflare({
  modules: true,
  scriptPath: script,
  compatibilityDate: '2025-01-01',
  durableObjects: { WEBKRNL_HUB: 'WebKrnlHub' },
});
let failed: number;
try {
  const url = await mf.ready;
  const results = await runConformance({
    url: `ws://${url.host}/socket`,
    http: `http://${url.host}/global`,
    token: 'alice',
  });
  for (const r of results) console.log(r.passed ? 'pass' : 'FAIL', r.rule, r.detail);
  failed = results.filter((r) => !r.passed).length + (results.length === 7 ? 0 : 1);

  // Another user does not get the broadcast of alice.
  const bob = new WebSocket(`ws://${url.host}/socket?access_token=bob`);
  const got: string[] = [];
  bob.onmessage = (event) => got.push(String(event.data));
  await new Promise((resolve) => (bob.onopen = resolve));
  bob.send(JSON.stringify({ type: 'subscribe', topic: 'platform:global' }));
  await new Promise((resolve) => setTimeout(resolve, 200));
  const answer = await fetch(`http://${url.host}/global/publish`, {
    method: 'POST',
    headers: { authorization: 'Bearer alice', 'content-type': 'application/json' },
    body: JSON.stringify({
      channel: 'platform:global',
      envelope: testEnvelope('global', 'workerd'),
    }),
  });
  await new Promise((resolve) => setTimeout(resolve, 300));
  const isolated = answer.status === 200 && got.length === 0;
  console.log(
    isolated ? 'pass' : 'FAIL',
    'isolation',
    `status ${answer.status}, bob got ${got.length}`,
  );
  if (!isolated) failed++;
  bob.close();
  const other = await fetch(`http://${url.host}/other`);
  const fallback = (await other.text()) === 'the application';
  console.log(fallback ? 'pass' : 'FAIL', 'fallback');
  if (!fallback) failed++;
} finally {
  await mf.dispose();
  rmSync(out, { recursive: true, force: true });
}
console.log(failed ? `M18 gate on workerd: ${failed} failure(s)` : 'M18 gate on workerd: pass');
process.exitCode = failed ? 1 : 0;
