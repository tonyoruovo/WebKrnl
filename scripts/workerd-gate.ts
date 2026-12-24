/**
 * @fileoverview
 * @summary The M18 gate on Cloudflare Workers: the conformance runner against `@webkrnl/server-workers` in `workerd`.
 * @description
 * Bundles `tests/workers/worker.ts` with rolldown, runs it in Miniflare (the
 * local `workerd` runtime) with the Durable Object binding `WEBKRNL_HUB`, and
 * runs the conformance runner of `@webkrnl/transport/conformance` against it.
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

import type * as Conformance from '../packages/transport/src/realtime/conformance/index.ts';

const directory = process.env.MINIFLARE_DIR;
if (!directory) {
  console.error('Set MINIFLARE_DIR to the folder where miniflare is installed.');
  process.exit(2);
}
const miniflarePath = createRequire(join(directory, 'package.json')).resolve('miniflare');
const { Miniflare } = (await import(pathToFileURL(miniflarePath).href)) as {
  Miniflare: new (options: object) => { ready: Promise<URL>; dispose(): Promise<void> };
};

/** Bundles a TypeScript source into one ES module: Node cannot load the sources, which import without extensions. */
async function bundle(source: string, file: string): Promise<string> {
  const build = await rolldown({
    input: fileURLToPath(new URL(source, import.meta.url)),
    platform: 'neutral',
    logLevel: 'silent',
  });
  await build.write({ file, format: 'esm' });
  await build.close();
  return file;
}

const out = mkdtempSync(join(tmpdir(), 'webkrnl-workerd-'));
// One ES module for workerd, and one for the runner of the client.
const script = await bundle('../tests/workers/worker.ts', join(out, 'worker.mjs'));
const runner = await bundle(
  '../packages/transport/src/realtime/conformance/index.ts',
  join(out, 'conformance.mjs'),
);
const { runConformance, testEnvelope } = (await import(
  pathToFileURL(runner).href
)) as typeof Conformance;

const mf = new Miniflare({
  modules: true,
  // The module name is the path from modulesRoot; workerd refuses a name with "..".
  modulesRoot: out,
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
