/**
 * @fileoverview
 * @summary The nightly build: one tarball for each package, for a release on GitHub. It does not go to npm or JSR.
 * @description
 * The workflow `.github/workflows/nightly.yml` runs this each night on the
 * branch `staging`, and attaches the tarballs to two prereleases: one with
 * the date (`nightly-20261225`), which does not change, and `nightly`, which
 * moves to the newest build. `pnpm add <url>` installs a package from them.
 *
 * ```text
 *   node scripts/nightly.ts pack --tag nightly-20261225 [--out nightly] [--run 7] [--base-url <url>]
 *   ```
 *
 * In each tarball:
 *
 * - The version is `<major.minor.patch>-nightly.<date>.<run>`, the same in every package.
 * - Each dependency on another `@webkrnl` package is a peer dependency with
 *   the exact nightly version. A dependency becomes a peer, because pnpm 11
 *   refuses a URL in the dependencies of a dependency (`blockExoticSubdeps`,
 *   also through `overrides`). So the app installs each `@webkrnl` package
 *   that it needs from the URLs of one release, and pnpm gives these to the
 *   peers. A missing package fails the install (the nightly version is not
 *   on npm), so a mix of two builds cannot happen.
 *
 * Run `pnpm build` first: the tarballs hold `dist/`. The script changes
 * each `package.json` for the time of the pack, and then puts it back.
 * `--base-url` replaces the URL of the release in `manifest.json` and
 * `NOTES.md`, for a test with a local server.
 *
 * @example
 * Pack the build of tonight
 * ```ts
 * // pnpm build
 * // node scripts/nightly.ts pack --tag nightly-20261225 --run 1
 * ```
 *
 * @author MathAid
 */

import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const packagesDir = join(root, 'packages');
const RELEASES = 'https://github.com/tonyoruovo/WebKrnl/releases/download';
const DEPENDENCY_FIELDS = ['dependencies', 'optionalDependencies'] as const;

type TManifest = Record<string, unknown> & {
  name: string;
  version: string;
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
};

/** The value of `--name value` in the arguments, or `fallback`. */
function argument(name: string, fallback?: string): string | undefined {
  const args = process.argv.slice(2);
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : fallback;
}

/** The file name of the tarball of a package in the release: `webkrnl-core.tgz`. */
function assetOf(name: string): string {
  return `${name.slice(1).replace('/', '-')}.tgz`;
}

/** Runs pnpm in `cwd`, and returns what it prints. */
function pnpm(args: readonly string[], cwd: string): string {
  const windows = process.platform === 'win32';
  // On Windows, pnpm.cmd needs a shell, and the shell splits an argument with a space.
  const quoted = windows ? args.map((arg) => (arg.includes(' ') ? `"${arg}"` : arg)) : args;
  return execFileSync(windows ? 'pnpm.cmd' : 'pnpm', quoted, {
    cwd,
    encoding: 'utf8',
    shell: windows,
  });
}

const [command] = process.argv.slice(2);
const tag = argument('tag');
if (command !== 'pack' || !tag) {
  console.error(
    'Usage: node scripts/nightly.ts pack --tag <tag> [--out <dir>] [--run <n>] [--base-url <url>]',
  );
  process.exit(1);
}

const out = resolve(root, argument('out', 'nightly')!);
const run = argument('run', process.env.GITHUB_RUN_NUMBER ?? '0')!;
const baseUrl = argument('base-url', `${RELEASES}/${tag}`)!.replace(/\/$/, '');
const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();

const dirs = readdirSync(packagesDir)
  .map((name) => join(packagesDir, name))
  .filter((dir) => existsSync(join(dir, 'package.json')));
const originals = new Map(
  dirs.map((dir) => [dir, readFileSync(join(dir, 'package.json'), 'utf8')]),
);
const manifests = new Map(dirs.map((dir) => [dir, JSON.parse(originals.get(dir)!) as TManifest]));
const core = manifests.get(dirs[0]!)!.version.split('-')[0];
const version = `${core}-nightly.${date}.${run}`;
const names = new Set([...manifests.values()].map((manifest) => manifest.name));

const missing = dirs.filter((dir) => !existsSync(join(dir, 'dist')));
if (missing.length) {
  console.error(`No dist/ in: ${missing.join(', ')}. Run pnpm build first.`);
  process.exit(1);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const assets: Record<string, string> = {};
try {
  for (const [dir, manifest] of manifests) {
    manifest.version = version;
    const peers: Record<string, string> = { ...manifest.peerDependencies };
    for (const field of DEPENDENCY_FIELDS) {
      for (const dep of Object.keys(manifest[field] ?? {})) {
        if (!names.has(dep)) continue;
        peers[dep] = version;
        delete manifest[field]![dep];
      }
      if (manifest[field] && !Object.keys(manifest[field]!).length) delete manifest[field];
    }
    for (const dep of Object.keys(peers)) if (names.has(dep)) peers[dep] = version;
    if (Object.keys(peers).length) manifest.peerDependencies = peers;
    writeFileSync(join(dir, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  }
  for (const [dir, manifest] of manifests) {
    pnpm(['pack', '--pack-destination', out], dir);
    const packed = `${manifest.name.slice(1).replace('/', '-')}-${version}.tgz`;
    renameSync(join(out, packed), join(out, assetOf(manifest.name)));
    assets[manifest.name] = `${baseUrl}/${assetOf(manifest.name)}`;
    console.log(`${manifest.name}: ${assetOf(manifest.name)}`);
  }
} finally {
  for (const [dir, text] of originals) writeFileSync(join(dir, 'package.json'), text);
}

writeFileSync(
  join(out, 'manifest.json'),
  `${JSON.stringify({ tag, version, commit, packages: assets }, null, 2)}\n`,
);
const url = (name: string) => assets[name];
// The platform needs core and the five subsystems: each one is a peer in the nightly.
const CLIENT = [
  'core',
  'state',
  'security',
  'transport',
  'diagnostics',
  'branding',
  'platform',
].map((name) => `@webkrnl/${name}`);
writeFileSync(
  join(out, 'NOTES.md'),
  [
    `The nightly build of \`${commit.slice(0, 7)}\` (branch \`staging\`), version \`${version}\`.`,
    '',
    'It is not on npm or JSR. It can have breaking changes, and it is not supported. Install every `@webkrnl` package that you need from the URLs of this release: in a nightly, each `@webkrnl` dependency is a peer with the exact nightly version.',
    '',
    'A client app (the platform and its five subsystems):',
    '',
    '```sh',
    `pnpm add ${CLIENT.map(url).join(' ')}`,
    '```',
    '',
    'An adapter, for example Vue:',
    '',
    '```sh',
    `pnpm add ${url('@webkrnl/vue')}`,
    '```',
    '',
    'A server on Node:',
    '',
    '```sh',
    `pnpm add ${url('@webkrnl/core')} ${url('@webkrnl/server-core')} ${url('@webkrnl/server-node')}`,
    '```',
    '',
    'The URLs of every package are in `manifest.json`. More in docs/NIGHTLY.md of the repository.',
    '',
  ].join('\n'),
);
console.log(`${manifests.size} tarballs of ${version} in ${out}.`);
