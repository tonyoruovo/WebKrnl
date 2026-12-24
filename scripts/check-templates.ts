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
 * The script then checks each supported server alone (ARCHITECTURE §26.2): it
 * scaffolds a vanilla app with `--server` and `--platform`, installs the
 * folder `server/`, and runs its `typecheck` and `test` scripts. The test of
 * each server runs the WebKrnl conformance runner against it. The Deno and Bun
 * servers need `deno` and `bun` on the PATH.
 *
 * Last, one full pair (`--template vue --server express`): the script starts
 * the server and the preview server of the built client, and runs the
 * conformance runner and a request of the API through the proxy of the client
 * (`dev-api.ts`). A template and a server that pass alone pass together,
 * because they share only the protocol.
 *
 * Select templates with `TEMPLATES=vue,vanilla` (`none` for no template), servers with
 * `SERVERS=plain-node,express-node` (`none` for no server), and skip the pair
 * with `PAIR=0`. Keep the folders with `KEEP=1`. The script exits with code 1
 * when a check fails.
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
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
import { fileURLToPath, pathToFileURL } from 'node:url';

import { rolldown } from 'rolldown';

import {
  scaffold,
  SERVER_PORT,
  SERVER_SUPPORT,
  TEMPLATES,
  type TServer,
  type TServerPlatform,
  type TTemplate,
} from '../packages/create/src/index.ts';
import type * as Conformance from '../packages/transport/src/realtime/conformance/index.ts';

const REPO = fileURLToPath(new URL('../', import.meta.url));
const ROOT = join(tmpdir(), `webkrnl-templates-${Date.now()}`);
const selected = (process.env.TEMPLATES?.split(',') ?? [...TEMPLATES]).filter(
  (template) => template !== 'none',
) as TTemplate[];
const ALL_SERVERS = Object.entries(SERVER_SUPPORT).flatMap(([server, platforms]) =>
  platforms.map((platform) => `${server}-${platform}`),
);
const servers = (process.env.SERVERS?.split(',') ?? ALL_SERVERS).filter((kind) => kind !== 'none');
const PAIR = { template: 'vue', server: 'express', platform: 'node' } as const;
const PREVIEW_PORT = 41790;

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
const folders: string[] = [];
const fail = (what: string, output: string) => {
  failed++;
  console.log(`FAIL ${what}\n${output}`);
};

/** Runs scripts in a folder, in order, and stops at the first that fails. */
function runScripts(directory: string, what: string, scripts: readonly string[]): boolean {
  const install = pnpm(directory, ['install']);
  if (install.code !== 0) return (fail(`${what}: pnpm install`, install.output), false);
  for (const script of scripts) {
    const run = pnpm(directory, ['run', script]);
    if (run.code !== 0) return (fail(`${what}: ${script}`, run.output), false);
  }
  return true;
}

/** Starts a command in a folder, in the background. */
function start(directory: string, command: string): ChildProcess {
  return spawn(command, {
    cwd: directory,
    shell: true,
    stdio: 'ignore',
    detached: process.platform !== 'win32',
  });
}

/** Stops a process that `start` started, with its children. */
function stop(child: ChildProcess) {
  if (child.pid === undefined || child.exitCode !== null) return;
  if (process.platform === 'win32') spawnSync(`taskkill /pid ${child.pid} /T /F`, { shell: true });
  else process.kill(-child.pid, 'SIGTERM');
}

/**
 * Bundles the conformance runner of `@webkrnl/transport` into one module and
 * loads it. Node cannot load the sources, which import without extensions.
 */
async function loadConformance(): Promise<typeof Conformance> {
  const file = join(ROOT, 'conformance.mjs');
  const build = await rolldown({
    input: fileURLToPath(
      new URL('../packages/transport/src/realtime/conformance/index.ts', import.meta.url),
    ),
    platform: 'neutral',
    logLevel: 'silent',
  });
  await build.write({ file, format: 'esm' });
  await build.close();
  return (await import(pathToFileURL(file).href)) as typeof Conformance;
}

/** Waits until a URL answers. */
async function waitFor(url: string, ms = 60_000) {
  const end = Date.now() + ms;
  for (;;) {
    try {
      await fetch(url);
      return;
    } catch {
      if (Date.now() > end) throw new Error(`${url} did not answer in ${ms} ms.`);
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
}

mkdirSync(ROOT, { recursive: true });
try {
  for (const template of selected) {
    const directory = join(ROOT, `check-${template}`);
    folders.push(directory);
    await scaffold({ directory, template, local: REPO });
    if (runScripts(directory, template, ['typecheck', 'test', 'build'])) {
      console.log(`OK   ${template} (typecheck, test, build)`);
    }
  }

  for (const kind of servers) {
    const [server, platform] = kind.split('-') as [TServer, TServerPlatform];
    const directory = join(ROOT, `server-${kind}`);
    folders.push(directory, join(directory, 'server'));
    await scaffold({ directory, template: 'vanilla', server, platform, local: REPO });
    if (runScripts(join(directory, 'server'), `server ${kind}`, ['typecheck', 'test'])) {
      console.log(`OK   server ${kind} (typecheck, test)`);
    }
  }

  if (process.env.PAIR !== '0') {
    const what = `pair ${PAIR.template} + ${PAIR.server} on ${PAIR.platform}`;
    const directory = join(ROOT, 'pair');
    folders.push(directory, join(directory, 'server'));
    await scaffold({ directory, ...PAIR, local: REPO });
    if (runScripts(join(directory, 'server'), what, []) && runScripts(directory, what, ['build'])) {
      const backend = start(join(directory, 'server'), 'pnpm run start');
      const preview = start(
        directory,
        `pnpm exec vite preview --port ${PREVIEW_PORT} --strictPort`,
      );
      try {
        const base = `localhost:${PREVIEW_PORT}`;
        await waitFor(`http://localhost:${SERVER_PORT}/health`);
        await waitFor(`http://${base}/`);
        // Through the proxy of the client: the API, the health check, and the WebKrnl protocol.
        const put = await fetch(`http://${base}/api/notes/n1`, {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ text: 'Buy tea' }),
        });
        const ids = await (await fetch(`http://${base}/api/notes`)).json();
        const health = (await fetch(`http://${base}/health`)).status;
        const { runConformance } = await loadConformance();
        const results = await runConformance({
          url: `ws://${base}/socket`,
          http: `http://${base}/global`,
          token: 'check-user',
        });
        const failedRules = results.filter((result) => !result.passed);
        if (put.status !== 200 || JSON.stringify(ids) !== '["n1"]' || health !== 204) {
          fail(
            what,
            `The API through the proxy: PUT ${put.status}, GET ${JSON.stringify(ids)}, health ${health}.`,
          );
        } else if (failedRules.length > 0) {
          fail(
            what,
            `The conformance runner through the proxy: ${JSON.stringify(failedRules, null, 2)}`,
          );
        } else {
          console.log(
            `OK   ${what} (the API and ${results.length} rules of the protocol through the proxy)`,
          );
        }
      } catch (error) {
        fail(what, String(error));
      } finally {
        stop(preview);
        stop(backend);
      }
    }
  }
} finally {
  if (process.env.KEEP === '1') console.log(`The apps are in ${ROOT}.`);
  else {
    for (const folder of folders.reverse()) removeApp(folder);
    rmSync(ROOT, { recursive: true, force: true });
  }
}

process.exitCode = failed ? 1 : 0;
