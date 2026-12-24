/**
 * @fileoverview
 * @summary Type-checks, tests and builds each app template of the scaffolder.
 * @description
 * Run with `pnpm check:templates`. For each template, the script scaffolds an
 * app in a temporary folder with `--local` (the app links the packages of this
 * checkout), installs it with pnpm, and runs the scripts `typecheck` (`tsc`,
 * `vue-tsc` or `svelte-check`), `test` (the generated test boots the platform)
 * and `build` (Vite, or the Angular CLI) of the app. These are the checks that
 * a user runs, so a template that uses a removed or renamed name fails here
 * and not in a new app (ARCHITECTURE §22.4 and §26.2).
 *
 * Select templates with `TEMPLATES=vue,vanilla`. Keep the folders with
 * `KEEP=1`. The script exits with code 1 when a template fails.
 */
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  rmSync,
  rmdirSync,
  unlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { scaffold, TEMPLATES, type TTemplate } from '../packages/create/src/index.ts';

const REPO = fileURLToPath(new URL('../', import.meta.url));
const ROOT = join(tmpdir(), `webkrnl-templates-${Date.now()}`);
const selected = (process.env.TEMPLATES?.split(',') ?? [...TEMPLATES]) as TTemplate[];

/** Runs pnpm in a folder, and returns the exit code and the output. */
function pnpm(cwd: string, args: string[]) {
  // One command string: Node deprecates separate arguments with `shell: true` (DEP0190).
  const command = ['pnpm', ...args].join(' ');
  const run = spawnSync(command, { cwd, shell: true, encoding: 'utf8', timeout: 600_000 });
  return { code: run.status ?? 1, output: `${run.stdout}\n${run.stderr}`.trim() };
}

/** Removes the links into this checkout before the folder goes, so nothing in the checkout goes. */
function removeApp(folder: string) {
  const scope = join(folder, 'node_modules', '@webkrnl');
  if (existsSync(scope)) {
    for (const name of readdirSync(scope)) {
      const link = join(scope, name);
      if (lstatSync(link).isSymbolicLink()) {
        try {
          unlinkSync(link);
        } catch {
          rmdirSync(link); // a junction on Windows
        }
      }
    }
  }
  rmSync(folder, { recursive: true, force: true });
}

let failed = 0;
mkdirSync(ROOT, { recursive: true });
try {
  for (const template of selected) {
    const directory = join(ROOT, `check-${template}`);
    await scaffold({ directory, template, local: REPO });
    const install = pnpm(directory, ['install']);
    if (install.code !== 0) {
      failed++;
      console.log(`FAIL ${template}: pnpm install\n${install.output}`);
      continue;
    }
    const step = ['typecheck', 'test', 'build'].find((script) => {
      const run = pnpm(directory, ['run', script]);
      if (run.code !== 0) console.log(`FAIL ${template}: ${script}\n${run.output}`);
      return run.code !== 0;
    });
    if (step) {
      failed++;
      continue;
    }
    console.log(`OK   ${template} (typecheck, test, build)`);
  }
} finally {
  if (process.env.KEEP === '1') console.log(`The apps are in ${ROOT}.`);
  else {
    for (const template of selected) removeApp(join(ROOT, `check-${template}`));
    rmSync(ROOT, { recursive: true, force: true });
  }
}

process.exitCode = failed ? 1 : 0;
