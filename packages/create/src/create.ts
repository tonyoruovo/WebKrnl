/// <reference types="node" />
/**
 * @fileoverview
 * @summary The scaffolder: writes a new WebKrnl app from a template.
 * @description
 * Implements docs/ARCHITECTURE.md §22.4. It has no dependencies: it copies
 * the files of a template, and replaces a few placeholders.
 *
 * ```text
 *   templates/shared/**  +  templates/<template>/**  -->  <directory>/**   (a file of the template replaces a shared one)
 *     {{name}} {{template}} {{version}}       the app name, the template, the WebKrnl version
 *     {{dep:<package>}}                       '^<version>', or 'link:<local>/packages/<package>' with --local
 *     /* {{localAllow}} *\/                   the local checkout, for Vite's server.fs.allow
 *     /* {{localPaths}} *\/                   one copy of the framework for TypeScript, with --local (LOCAL_PATHS)
 *     {{probeUrl}}                            the URL of the reachability probe (--probe-url, or DEFAULT_PROBE_URL)
 *     {{server}} {{platform}}                 the server and its runtime (--server, --platform)
 *     {{serverUrl}}                           http://localhost:8787 with a server, '' without (dev-api.ts)
 *     {{apiScript}}                           the command of `npm run api` (angular): the mock, or the server
 *     {{serverReadme}}                        a sentence about server/ in the README, or ''
 *     /* {{localDeno}} *\/                    "sloppy-imports" for Deno, with --local
 *
 *   with --server:  templates/servers/shared/**  (+ servers/fetch/**)  +  servers/<server>-<platform>/**  -->  <directory>/server/**
 *     _gitignore                              .gitignore (npm drops .gitignore files from packages)
 *   ```
 *
 * @example
 * From a script
 * ```ts
 * await scaffold({ directory: 'my-app', template: 'vue' });
 * ```
 *
 * @author MathAid
 */

import { basename, join, relative, resolve } from 'node:path';

import {
  DEFAULT_PROBE_URL,
  FETCH_SERVERS,
  LOCAL_PATHS,
  MOCK_SERVER_FILES,
  SERVER_PLATFORMS,
  SERVER_PORT,
  SERVER_SUPPORT,
  SERVERS,
  TEMPLATES,
  TYPES_PACKAGES,
} from './create.const.ts';
import { CreateUsageError, ScaffoldError } from './create.error.ts';
import { copyFile, exists, isNotEmpty, list, ownVersion, TEMPLATES_DIR } from './create.io.ts';
import {
  isServer,
  isServerPlatform,
  isSupportedServer,
  isTemplate,
  probeUrlProblem,
} from './create.schema.ts';
import type {
  IScaffoldOptions,
  IScaffoldResult,
  TServer,
  TServerPlatform,
  TTemplate,
} from './create.types.ts';

/**
 * @summary Writes a new WebKrnl app from a template.
 *
 * @description
 * The folder must not exist, or must be empty. The name must be a valid npm
 * package name (lower case). After it, run `npm install` (or `pnpm install`
 * with `local`, which uses `link:`) in the folder.
 *
 * @example
 * Example 1: A Vue app
 * ```ts
 * const result = await scaffold({ directory: 'shop', template: 'vue' });
 * console.log(result.files.length);
 * ```
 *
 * @example
 * Example 2: Against this monorepo (the M10 gate)
 * ```ts
 * await scaffold({ directory: tmp, template: 'vanilla', local: process.cwd() });
 * ```
 *
 * @param {IScaffoldOptions} options The folder, the template, the name, and the source of the packages.
 * @returns {Promise<IScaffoldResult>} What was written.
 * @throws {ScaffoldError} When the folder is not empty, the template, the server or the runtime is unknown, the pair of server and runtime is not supported, the name is not valid, the probe URL is not valid, or `local` is not a checkout of the monorepo.
 *
 * @public
 */
export async function scaffold(options: IScaffoldOptions): Promise<IScaffoldResult> {
  const template = options.template ?? 'vue';
  if (!isTemplate(template)) {
    throw new ScaffoldError(`Unknown template "${template}". Use one of: ${TEMPLATES.join(', ')}.`);
  }
  const server = serverOf(options);
  const platform = options.platform ?? 'node';
  const directory = resolve(options.directory);
  const name = options.name ?? basename(directory);
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(name)) {
    throw new ScaffoldError(
      `"${name}" is not a valid package name: use lower case, digits, ".", "_" and "-".`,
    );
  }
  const probeUrl = options.probeUrl ?? DEFAULT_PROBE_URL;
  const problem = probeUrlProblem(probeUrl);
  if (problem) throw new ScaffoldError(`The probe URL is not valid: ${problem}`);
  if (await isNotEmpty(directory)) {
    throw new ScaffoldError(`The folder ${directory} is not empty.`);
  }
  const version = options.version ?? ownVersion();
  const local = options.local ? resolve(options.local).replaceAll('\\', '/') : null;
  if (local && !exists(join(local, 'packages', 'platform', 'package.json'))) {
    throw new ScaffoldError(
      `${local} is not a checkout of the WebKrnl monorepo (no packages/platform).`,
    );
  }
  const replace = (text: string) =>
    text
      .replaceAll('{{name}}', name)
      .replaceAll('{{template}}', template)
      .replaceAll('{{version}}', version)
      .replaceAll('{{probeUrl}}', probeUrl)
      .replaceAll('{{server}}', server)
      .replaceAll('{{platform}}', platform)
      .replaceAll('{{serverUrl}}', server === 'none' ? '' : `http://localhost:${SERVER_PORT}`)
      .replaceAll(
        '{{apiScript}}',
        server === 'none' ? 'node dev-api.ts' : 'npm --prefix server run dev',
      )
      .replaceAll('{{serverReadme}}', server === 'none' ? '' : serverReadme(server, platform))
      .replaceAll('/* {{localDeno}} */', local ? '"sloppy-imports"' : '')
      .replace(/\{\{dep:([a-z-]+)\}\}/g, (_match, pkg: string) =>
        local ? `link:${local}/packages/${pkg}` : `^${version}`,
      )
      .replaceAll(' /* {{localAllow}} */', local ? `, ${JSON.stringify(local)}` : '')
      .replaceAll(' /* {{localPaths}} */', local ? localPaths(template) : '');

  // Each layer: a folder of templates, the folder of the app that gets it, and the files to leave out.
  const omitted = server === 'none' ? [] : MOCK_SERVER_FILES[template];
  const layers: [string, string, readonly string[]][] = [
    ['shared', '', omitted],
    [template, '', omitted],
  ];
  if (server !== 'none') {
    const kind = `${server}-${platform}`;
    layers.push(['servers/shared', 'server/', []]);
    if (FETCH_SERVERS.includes(kind)) layers.push(['servers/fetch', 'server/', []]);
    layers.push([`servers/${kind}`, 'server/', []]);
  }
  const written: string[] = [];
  for (const [source, prefix, skip] of layers) {
    const root = join(TEMPLATES_DIR, source);
    for (const file of await list(root)) {
      if (skip.includes(file)) continue;
      const target = prefix + file.replace(/(^|\/)_gitignore$/, '$1.gitignore');
      await copyFile(join(root, file), join(directory, target), replace);
      if (!written.includes(target)) written.push(target);
    }
  }
  return { directory, name, template, server, platform, files: written.sort() };
}

/**
 * @summary Checks the server and the runtime of the options.
 * @example
 * Example 1: An Express server
 * ```ts
 * serverOf({ directory: 'shop', server: 'express' }); // 'express'
 * ```
 * @example
 * Example 2: A pair that the scaffolder refuses
 * ```ts
 * serverOf({ directory: 'shop', server: 'nest', platform: 'bun' }); // throws ScaffoldError
 * ```
 * @param {IScaffoldOptions} options The options.
 * @returns {TServer} The server, `none` when the options give none.
 * @throws {ScaffoldError} When the server or the runtime is unknown, a runtime is given without a server, or the pair is not supported.
 * @internal
 */
function serverOf(options: IScaffoldOptions): TServer {
  const server = options.server ?? 'none';
  if (!isServer(server)) {
    throw new ScaffoldError(`Unknown server "${server}". Use one of: ${SERVERS.join(', ')}.`);
  }
  const platform = options.platform ?? 'node';
  if (!isServerPlatform(platform)) {
    throw new ScaffoldError(
      `Unknown platform "${platform}". Use one of: ${SERVER_PLATFORMS.join(', ')}.`,
    );
  }
  if (server === 'none' && options.platform !== undefined) {
    throw new ScaffoldError('--platform is the runtime of a server: give --server too.');
  }
  if (!isSupportedServer(server, platform)) {
    const runtimes = server === 'none' ? [] : SERVER_SUPPORT[server];
    throw new ScaffoldError(
      `The server "${server}" runs on ${runtimes.join(', ')} only. Use --server plain for ${platform}.`,
    );
  }
  return server;
}

/**
 * @summary The sentence of the README of the client about its server.
 * @example
 * Example 1: An Express server
 * ```ts
 * serverReadme('express', 'node'); // ' The server is in `server/` (express on node): ...'
 * ```
 * @example
 * Example 2: A Worker
 * ```ts
 * serverReadme('plain', 'workers');
 * ```
 * @param {TServer} server The server.
 * @param {TServerPlatform} platform Its runtime.
 * @returns {string} The sentence, with a space before it.
 * @internal
 */
function serverReadme(server: TServer, platform: TServerPlatform): string {
  return ` The server is in \`server/\` (${server} on ${platform}): run \`npm install\` and \`npm run dev\` there, before the dev server of the app. See \`server/README.md\`.`;
}

/**
 * @summary Makes the `paths` entry of a `tsconfig.json` for an app that links a local checkout.
 * @description Each package of {@linkcode LOCAL_PATHS} resolves to the copy in
 * the `node_modules` of the app. A pattern with `/*` maps the subpaths too.
 * @example
 * Example 1: The Vue template
 * ```ts
 * localPaths('vue'); // ',\n    "paths": {\n      "vue": ["./node_modules/vue"], ...'
 * ```
 * @example
 * Example 2: The vanilla template has no framework
 * ```ts
 * localPaths('vanilla'); // ''
 * ```
 * @param {TTemplate} template The template.
 * @returns {string} The text to put after the last compiler option, or `''`.
 * @internal
 */
function localPaths(template: TTemplate): string {
  const patterns = LOCAL_PATHS[template];
  if (patterns.length === 0) return '';
  const entries = patterns.map((pattern) => {
    const root = pattern.replace(/\/\*$/, '');
    const folder = `./node_modules/${TYPES_PACKAGES[root] ?? root}${pattern.endsWith('/*') ? '/*' : ''}`;
    return `      ${JSON.stringify(pattern)}: [${JSON.stringify(folder)}]`;
  });
  return `,\n    "paths": {\n${entries.join(',\n')}\n    }`;
}

/**
 * @summary Reads the arguments of the command.
 *
 * @example
 * Example 1: A folder and a template
 * ```ts
 * parseArguments(['shop', '--template', 'vanilla']); // { directory: 'shop', template: 'vanilla' }
 * ```
 *
 * @example
 * Example 2: Help
 * ```ts
 * parseArguments(['--help']); // { help: true }
 * ```
 *
 * @param {readonly string[]} argv The arguments, without `node` and the script.
 * @returns {IScaffoldOptions | { help: true }} The options, or a request for help.
 * @throws {CreateUsageError} For an unknown option, an option without its value, or no folder.
 *
 * @public
 */
export function parseArguments(argv: readonly string[]): IScaffoldOptions | { help: true } {
  const values: Record<string, string> = {};
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const argument = argv[i]!;
    if (argument === '--help' || argument === '-h') return { help: true };
    const match = /^--(template|server|platform|name|probe-url|local)(?:=(.*))?$/.exec(argument);
    if (match) {
      const value = match[2] ?? argv[++i];
      if (value === undefined || value.startsWith('--'))
        throw new CreateUsageError(`--${match[1]} needs a value.`);
      values[match[1]!] = value;
    } else if (argument.startsWith('-')) {
      throw new CreateUsageError(`Unknown option ${argument}.`);
    } else {
      positional.push(argument);
    }
  }
  if (positional.length !== 1) throw new CreateUsageError('Give one folder for the new app.');
  return {
    directory: positional[0]!,
    ...(values.template ? { template: values.template as TTemplate } : {}),
    ...(values.server ? { server: values.server as TServer } : {}),
    ...(values.platform ? { platform: values.platform as TServerPlatform } : {}),
    ...(values.name ? { name: values.name } : {}),
    ...(values['probe-url'] ? { probeUrl: values['probe-url'] } : {}),
    ...(values.local ? { local: values.local } : {}),
  };
}

/**
 * @summary Says what to do after a scaffold.
 *
 * @example
 * Printing it
 * ```ts
 * console.log(nextSteps(await scaffold(options), process.cwd(), false));
 * ```
 *
 * @param {IScaffoldResult} result What was written.
 * @param {string} cwd The folder of the command.
 * @param {boolean} local `true` when the app links a local checkout (then use pnpm).
 * @returns {string} The text.
 *
 * @public
 */
export function nextSteps(result: IScaffoldResult, cwd: string, local: boolean): string {
  const folder = relative(cwd, result.directory) || '.';
  const install = local ? 'pnpm install' : 'npm install';
  const run = local ? 'pnpm' : 'npm run';
  const kind = result.server === 'none' ? '' : `, ${result.server} server on ${result.platform}`;
  const server =
    result.server === 'none'
      ? ''
      : `\n\n  cd ${folder}/server\n  ${install}\n  ${run} dev       # in a second terminal`;
  return `Created ${result.name} (${result.template}${kind}, ${result.files.length} files) in ${folder}.${server}

  cd ${folder}
  ${install}
  ${run} dev`;
}
