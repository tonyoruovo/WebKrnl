/**
 * @fileoverview
 * @summary The canary build: one tarball for each package, for a release on GitHub. It does not go to npm or JSR.
 * @description
 * The workflow `.github/workflows/canary.yml` runs this after each push to
 * the branch `staging`, and attaches the tarballs to two prereleases: one
 * with the date and time of the build (`canary-20261225-143005`), which does
 * not change, and `canary`, which moves to the newest build. `pnpm add <url>`
 * installs a package from them.
 *
 * ```text
 *   node scripts/canary.ts pack [--stamp 20261225-143005] [--out canary] [--base-url <url>]
 *   ```
 *
 * In each tarball:
 *
 * - The version is `<major.minor.patch>-canary.<date><time>`, the same in
 *   every package, for example `0.1.0-canary.20261225143005`.
 * - Each dependency on another `@webkrnl` package is a peer dependency with
 *   the exact canary version. A dependency becomes a peer, because pnpm 11
 *   refuses a URL in the dependencies of a dependency (`blockExoticSubdeps`,
 *   also through `overrides`). So the app installs each `@webkrnl` package
 *   that it needs from the URLs of one release, and pnpm gives these to the
 *   peers. A missing package fails the install (the canary version is not
 *   on npm), so a mix of two builds cannot happen.
 *
 * Run `pnpm build` first: the tarballs hold `dist/`. The script changes
 * each `package.json` for the time of the pack, and then puts it back.
 * `--stamp` is the date and time of the build in UTC (the default is now).
 * It writes `manifest.json` (the tag, the version, the commit and the URL of
 * each package in the dated release), `NOTES.md` for the dated release and
 * `NOTES.canary.md` for the release `canary`, each with its own URLs.
 * `--base-url` replaces the URL of the release in these files, for a test
 * with a local server.
 *
 * @example
 * Example 1: Pack a canary with the time of now
 * ```ts
 * // pnpm build
 * // node scripts/canary.ts pack
 * ```
 *
 * @example
 * Example 2: Pack a canary for a test with a local server
 * ```ts
 * // node scripts/canary.ts pack --stamp 20261225-143005 --base-url http://127.0.0.1:4873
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
/** The name of the build: the prefix of the dated tag, and the tag that moves. */
const BUILD = 'canary';
const DEPENDENCY_FIELDS = ['dependencies', 'optionalDependencies'] as const;
/** `yyyymmdd-hhmmss`, in UTC. */
const STAMP = /^\d{8}-\d{6}$/;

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

/** The date and time of now in UTC: `20261225-143005`. */
function now(): string {
  const iso = new Date().toISOString(); // 2026-12-25T14:30:05.123Z
  return `${iso.slice(0, 10).replace(/-/g, '')}-${iso.slice(11, 19).replace(/:/g, '')}`;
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
const stamp = argument('stamp', now())!;
if (command !== 'pack' || !STAMP.test(stamp)) {
  console.error(
    'Usage: node scripts/canary.ts pack [--stamp yyyymmdd-hhmmss] [--out <dir>] [--base-url <url>]',
  );
  process.exit(1);
}

const tag = `${BUILD}-${stamp}`;
const out = resolve(root, argument('out', BUILD)!);
const baseUrl = argument('base-url', `${RELEASES}/${tag}`)!.replace(/\/$/, '');
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();

const dirs = readdirSync(packagesDir)
  .map((name) => join(packagesDir, name))
  .filter((dir) => existsSync(join(dir, 'package.json')));
const originals = new Map(
  dirs.map((dir) => [dir, readFileSync(join(dir, 'package.json'), 'utf8')]),
);
const manifests = new Map(dirs.map((dir) => [dir, JSON.parse(originals.get(dir)!) as TManifest]));
const core = manifests.get(dirs[0]!)!.version.split('-')[0];
// One numeric identifier: a part such as `000105` (a time after midnight) is not valid semver.
const version = `${core}-${BUILD}.${stamp.replace('-', '')}`;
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
// The platform needs core and the five subsystems: each one is a peer in the canary.
const CLIENT = [
  'core',
  'state',
  'security',
  'transport',
  'diagnostics',
  'branding',
  'platform',
].map((name) => `@webkrnl/${name}`);

/**
 * The release notes, with the URLs of one release: the dated release, or
 * `canary`, which moves. Each release shows its own URLs.
 */
function notesOf(base: string, moving: boolean): string {
  const url = (name: string) => `${base}/${assetOf(name)}`;
  return [
    `The canary build of \`${commit.slice(0, 7)}\` (branch \`staging\`), version \`${version}\`.`,
    '',
    ...(moving
      ? [
          `This release moves to each new canary. Now it is the build \`${tag}\`. With a lockfile, use the URLs of \`${tag}\`: they do not change (docs/CANARY.md).`,
          '',
        ]
      : []),
    'It is not on npm or JSR. It can have breaking changes, and it is not supported. Install every `@webkrnl` package that you need from the URLs of one release: in a canary, each `@webkrnl` dependency is a peer with the exact canary version.',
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
    `The URLs of every package of \`${tag}\` are in \`manifest.json\`. More in docs/CANARY.md of the repository.`,
    '',
  ].join('\n');
}

writeFileSync(join(out, 'NOTES.md'), notesOf(baseUrl, false));
// With --base-url (a local test), both notes use that URL.
writeFileSync(
  join(out, `NOTES.${BUILD}.md`),
  notesOf(argument('base-url') ? baseUrl : `${RELEASES}/${BUILD}`, true),
);
console.log(`${manifests.size} tarballs of ${version} in ${out}, for the release ${tag}.`);
