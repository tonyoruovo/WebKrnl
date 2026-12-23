/// <reference types="node" />
/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/create`: the template folder, the version of the package, the files of the new app, and the question in the terminal.
 * @description Every file-system and terminal call of the scaffolder is in this file (conventions, C-09).
 * @author MathAid
 */
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

/**
 * @summary The folder of the templates, next to `src/`.
 * @constant
 * @internal
 */
export const TEMPLATES_DIR = fileURLToPath(new URL('../templates/', import.meta.url));

/**
 * @summary The version of `@webkrnl/create`, from its `package.json`, or `0.0.0`.
 * @returns {string} The version.
 * @internal
 */
export function ownVersion(): string {
  const path = fileURLToPath(new URL('../package.json', import.meta.url));
  return existsSync(path)
    ? (JSON.parse(readFileSync(path, 'utf8')) as { version: string }).version
    : '0.0.0';
}

/**
 * @summary Lists every file under a folder, as paths relative to it, with `/` separators.
 * @param {string} root The folder.
 * @param {string} [prefix] The sub-folder to list, relative to `root`.
 * @returns {Promise<string[]>} The paths.
 * @internal
 */
export async function list(root: string, prefix = ''): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(join(root, prefix), { withFileTypes: true })) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...(await list(root, path)));
    else out.push(path);
  }
  return out;
}

/**
 * @summary Tells whether a folder exists and has at least one entry.
 * @param {string} directory The folder.
 * @returns {Promise<boolean>} `true` for a folder that is not empty.
 * @internal
 */
export async function isNotEmpty(directory: string): Promise<boolean> {
  return existsSync(directory) && (await readdir(directory)).length > 0;
}

/**
 * @summary Tells whether a path exists.
 * @param {string} path The path.
 * @returns {boolean} `true` when it exists.
 * @internal
 */
export function exists(path: string): boolean {
  return existsSync(path);
}

/**
 * @summary Copies one file, and changes its text on the way. A binary file is copied as it is.
 * @param {string} source The file to copy.
 * @param {string} destination The new file. Its folders are created.
 * @param {(text: string) => string} transform Changes the text of a text file.
 * @returns {Promise<void>} Resolves when the file is written.
 * @internal
 */
export async function copyFile(
  source: string,
  destination: string,
  transform: (text: string) => string,
): Promise<void> {
  await mkdir(join(destination, '..'), { recursive: true });
  const content = await readFile(source);
  const binary = content.includes(0);
  await writeFile(destination, binary ? content : transform(content.toString('utf8')));
}

/**
 * @summary Asks the user for the URL of the reachability probe, when a terminal can answer.
 * @description
 * Without a terminal (CI, a script), it returns `undefined` at once, and the
 * scaffolder uses `DEFAULT_PROBE_URL`. An empty answer also keeps the
 * default. An answer that `check` refuses is asked again.
 * @param {string} fallback The default, to show in the question.
 * @param {(url: string) => string | null} check Finds what is wrong with an answer.
 * @returns {Promise<string | undefined>} The URL, or `undefined` for the default.
 * @internal
 */
export async function askProbeUrl(
  fallback: string,
  check: (url: string) => string | null,
): Promise<string | undefined> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) return undefined;
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  try {
    for (;;) {
      const answer = (
        await terminal.question(
          `The URL that the reachability probe requests (the health endpoint of your server).\nPress Enter for ${fallback}: `,
        )
      ).trim();
      if (!answer) return undefined;
      const problem = check(answer);
      if (!problem) return answer;
      console.log(`Not valid: ${problem}`);
    }
  } finally {
    terminal.close();
  }
}
