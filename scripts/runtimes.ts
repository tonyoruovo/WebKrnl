/**
 * @fileoverview
 * @summary The runtimes of each package: the table of `docs/RUNTIMES.md`, and the runtime compatibility of JSR.
 * @description
 * One record for each package of `packages/`. A value is `true` when CI
 * runs the tests or a gate of the package on that runtime, `false` when the
 * package cannot work there (it needs the API of another runtime), and
 * `null` when nobody tested it. JSR knows five runtimes: `browser`, `deno`,
 * `node`, `workerd` and `bun`. LLRT (AWS) is not one of them, so the table
 * has a column for it, and JSR does not get it.
 *
 * ```text
 *   node scripts/runtimes.ts table           prints the table
 *   node scripts/runtimes.ts write           writes the table into docs/RUNTIMES.md
 *   node scripts/runtimes.ts check           fails when a package has no record, or the doc is not the table
 *   node scripts/runtimes.ts jsr [names]     prints the requests that set the runtimes on JSR
 *   node scripts/runtimes.ts jsr --apply     sends them (needs JSR_TOKEN: a token of a member of the scope)
 *   ```
 *
 * JSR sets the runtimes through its API, not through `jsr.json`:
 * `PATCH https://api.jsr.io/scopes/<scope>/packages/<package>` with the body
 * `{ "runtimeCompat": { "browser": true, ... } }`. Each value is `true`,
 * `false` or `null`.
 *
 * @example
 * After a change to the tests of a runtime
 * ```ts
 * // edit RUNTIMES below, then:
 * // node scripts/runtimes.ts write
 * ```
 *
 * @author MathAid
 */

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const packagesDir = join(root, 'packages');
const docPath = join(root, 'docs', 'RUNTIMES.md');
const BEGIN = '<!-- runtimes:begin (node scripts/runtimes.ts write) -->';
const END = '<!-- runtimes:end -->';
const JSR_API = 'https://api.jsr.io';

/** The runtimes of JSR, in the order of the table. */
const JSR_RUNTIMES = ['browser', 'deno', 'node', 'workerd', 'bun'] as const;

type TJsrRuntime = (typeof JSR_RUNTIMES)[number];

/** The runtimes of one package, and where the evidence is. */
interface IRuntimes extends Readonly<Record<TJsrRuntime, boolean | null>> {
  /** LLRT (AWS Lambda): not a runtime of JSR. */
  readonly llrt: boolean | null;
  /** Where CI tests the package, in short. */
  readonly evidence: string;
}

const SERVER_ONLY = { browser: false, llrt: null } as const;

/** The record of each package, by the name of its folder. */
const RUNTIMES: Readonly<Record<string, IRuntimes>> = {
  core: {
    browser: true,
    deno: true,
    node: true,
    workerd: true,
    bun: true,
    llrt: null,
    evidence:
      'Browser and Node tests; the Deno smoke tests; the platform boot on Bun; the Workers gate (through `server-core`).',
  },
  state: {
    browser: true,
    deno: true,
    node: true,
    workerd: null,
    bun: true,
    llrt: null,
    evidence:
      'Browser and Node tests; the Deno smoke tests and platform boot; the platform boot on Bun.',
  },
  security: {
    browser: true,
    deno: true,
    node: true,
    workerd: null,
    bun: true,
    llrt: null,
    evidence: 'Browser and Node tests; the platform boot on Deno and Bun (Crypto, Consent).',
  },
  transport: {
    browser: true,
    deno: true,
    node: true,
    workerd: null,
    bun: true,
    llrt: null,
    evidence:
      'Browser and Node tests; the platform boot and the conformance runner on Deno and Bun. The hub needs a browser.',
  },
  diagnostics: {
    browser: true,
    deno: true,
    node: true,
    workerd: null,
    bun: true,
    llrt: null,
    evidence:
      'Node tests; the browser M9 gate; the Deno smoke tests; the platform boot on Deno and Bun.',
  },
  branding: {
    browser: true,
    deno: true,
    node: true,
    workerd: null,
    bun: true,
    llrt: null,
    evidence:
      'Browser and Node tests; the platform boot on Deno and Bun (Translation, Design System).',
  },
  platform: {
    browser: true,
    deno: true,
    node: true,
    workerd: null,
    bun: true,
    llrt: null,
    evidence: 'Browser and Node tests; the boot and stop of every case on Deno and Bun.',
  },
  vue: {
    browser: true,
    deno: null,
    node: true,
    workerd: null,
    bun: null,
    llrt: null,
    evidence:
      'Node tests with Vue; the template gate builds a browser app. No test in a browser yet.',
  },
  react: {
    browser: true,
    deno: null,
    node: true,
    workerd: null,
    bun: null,
    llrt: null,
    evidence: 'Browser and Node tests; the template gate builds a browser app.',
  },
  svelte: {
    browser: true,
    deno: null,
    node: true,
    workerd: null,
    bun: null,
    llrt: null,
    evidence:
      'Node tests with Svelte; the template gate builds a browser app. No test in a browser yet.',
  },
  angular: {
    browser: true,
    deno: null,
    node: true,
    workerd: null,
    bun: null,
    llrt: null,
    evidence:
      'Node tests with Angular; the template gate builds a browser app. No test in a browser yet.',
  },
  'server-core': {
    ...SERVER_ONLY,
    deno: true,
    node: true,
    workerd: true,
    bun: true,
    evidence: 'The conformance runner against each server package on its own runtime.',
  },
  'server-node': {
    ...SERVER_ONLY,
    deno: null,
    node: true,
    workerd: false,
    bun: null,
    evidence: 'Node tests and the conformance runner. It uses `node:http`.',
  },
  'server-deno': {
    ...SERVER_ONLY,
    deno: true,
    node: false,
    workerd: false,
    bun: false,
    evidence: 'The conformance runner on `Deno.serve`.',
  },
  'server-bun': {
    ...SERVER_ONLY,
    deno: false,
    node: false,
    workerd: false,
    bun: true,
    evidence: 'The conformance runner on `Bun.serve`.',
  },
  'server-workers': {
    ...SERVER_ONLY,
    deno: false,
    node: false,
    workerd: true,
    bun: false,
    evidence: 'The Workers gate in `workerd` (Miniflare). It needs Durable Objects.',
  },
  express: {
    ...SERVER_ONLY,
    deno: null,
    node: true,
    workerd: false,
    bun: null,
    evidence: 'The conformance runner against a real Express app on Node.',
  },
  nest: {
    ...SERVER_ONLY,
    deno: null,
    node: true,
    workerd: false,
    bun: null,
    evidence: 'The conformance runner against real Nest apps (Express and Fastify) on Node.',
  },
  next: {
    ...SERVER_ONLY,
    deno: null,
    node: true,
    workerd: null,
    bun: null,
    evidence: 'Node tests of the route handlers. The Edge runtime is not tested.',
  },
  create: {
    browser: false,
    deno: null,
    node: true,
    workerd: false,
    bun: null,
    llrt: null,
    evidence: 'Node tests; the template gate runs it on Node. It is a command-line tool.',
  },
};

const names = readdirSync(packagesDir).filter((name) =>
  existsSync(join(packagesDir, name, 'package.json')),
);

/** The text of one cell. */
function cell(value: boolean | null): string {
  return value === true ? 'Yes' : value === false ? 'No' : 'Not tested';
}

/** The markdown table, in the order of `RUNTIMES`. */
function table(): string {
  const rows = Object.entries(RUNTIMES).map(
    ([name, r]) =>
      `| \`@webkrnl/${name}\` | ${JSR_RUNTIMES.map((runtime) => cell(r[runtime])).join(' | ')} | ${cell(r.llrt)} | ${r.evidence} |`,
  );
  return [
    '| Package | Browsers | Deno | Node.js | Workers (workerd) | Bun | LLRT | Evidence |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows,
  ].join('\n');
}

/** The doc with the table between the markers. */
function docWithTable(doc: string): string {
  const begin = doc.indexOf(BEGIN);
  const end = doc.indexOf(END);
  if (begin < 0 || end < begin) throw new Error(`docs/RUNTIMES.md has no ${BEGIN} ... ${END}.`);
  return `${doc.slice(0, begin + BEGIN.length)}\n\n${table()}\n\n${doc.slice(end)}`;
}

/** The name of the package without its scope, and its scope, from its package.json. */
function jsrNameOf(name: string): { scope: string; pkg: string } {
  const manifest = JSON.parse(readFileSync(join(packagesDir, name, 'package.json'), 'utf8')) as {
    name: string;
  };
  const [scope, pkg] = manifest.name.slice(1).split('/');
  return { scope: scope!, pkg: pkg! };
}

const [command, ...rest] = process.argv.slice(2);
const only = rest.filter((arg) => !arg.startsWith('--'));

if (command === 'table') {
  console.log(table());
} else if (command === 'write') {
  writeFileSync(docPath, docWithTable(readFileSync(docPath, 'utf8')));
  console.log('docs/RUNTIMES.md written. Run Prettier on it.');
} else if (command === 'check') {
  const missing = names.filter((name) => !RUNTIMES[name]);
  const extra = Object.keys(RUNTIMES).filter((name) => !names.includes(name));
  const problems = [
    ...missing.map((name) => `${name}: no record in scripts/runtimes.ts`),
    ...extra.map((name) => `${name}: a record for a package that does not exist`),
  ];
  // Prettier pads the table, so compare the cells and not the spaces.
  const squash = (text: string) => text.replace(/ +/g, ' ').replace(/-+/g, '-');
  const doc = readFileSync(docPath, 'utf8');
  if (squash(docWithTable(doc)) !== squash(doc))
    problems.push(
      'docs/RUNTIMES.md: the table is not the data. Run: node scripts/runtimes.ts write',
    );
  for (const problem of problems) console.error(problem);
  console.log(`${problems.length} runtime problem(s).`);
  process.exitCode = problems.length ? 1 : 0;
} else if (command === 'jsr') {
  const apply = rest.includes('--apply');
  const token = process.env.JSR_TOKEN;
  if (apply && !token) {
    console.error('Set JSR_TOKEN to a token of a member of the scope.');
    process.exitCode = 1;
  } else {
    let failed = false;
    for (const name of names.filter((n) => only.length === 0 || only.includes(n))) {
      const { scope, pkg } = jsrNameOf(name);
      const runtimeCompat = Object.fromEntries(JSR_RUNTIMES.map((r) => [r, RUNTIMES[name]![r]]));
      const url = `${JSR_API}/scopes/${scope}/packages/${pkg}`;
      const body = JSON.stringify({ runtimeCompat });
      if (!apply) {
        console.log(`PATCH ${url} ${body}`);
        continue;
      }
      const response = await fetch(url, {
        method: 'PATCH',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body,
      });
      console.log(`${response.status} @${scope}/${pkg}`);
      if (!response.ok) {
        failed = true;
        console.error(await response.text());
      }
    }
    process.exitCode = failed ? 1 : 0;
  }
} else {
  console.error('Usage: node scripts/runtimes.ts table | write | check | jsr [names...] [--apply]');
  process.exitCode = 1;
}
