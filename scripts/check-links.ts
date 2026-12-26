/**
 * @fileoverview
 * @summary Checks the links of the repository: each relative Markdown link goes to a file, and each TSDoc link names a declaration.
 * @description
 * A generator of documentation reads both kinds of link. A link to a file
 * that moved, or to a type with an old name, is broken in the site.
 *
 * ```text
 *   [text](../x/README.md#part)   in a tracked .md file     the file ../x/README.md exists (the part is not checked)
 *   {@link X} {@linkcode X.y}     in packages/*\/src/**\/*.ts   X is declared in a source file of a package
 *   ```
 *
 * A TSDoc link names the declaration by its first part (`X` of `X.y`). A
 * type parameter (`T`, `K`) is not a declaration that a generator can link:
 * write it as code (`` `T` ``). URLs and links inside fenced code blocks are
 * not checked.
 *
 * Run it with `pnpm check:links`. `pnpm check` also runs it. It prints one
 * line for each problem and exits with code 1 when it finds one.
 *
 * @example
 * Example 1: Check every link
 * ```ts
 * // pnpm check:links
 * ```
 *
 * @example
 * Example 2: A link that fails, and its fix
 * ```ts
 * // packages/core/src/transport/transport.ts:5  {@linkcode Transport}: no declaration named Transport
 * // Fix: {@linkcode ITransport}
 * ```
 *
 * @author MathAid
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const packagesDir = join(root, 'packages');

/** A Markdown link with a target: `[text](target)`. */
const MARKDOWN_LINK = /\]\(([^)\s]+)\)/g;
/** A fenced code block of Markdown. */
const FENCE = /^(\s*)(```|~~~)[\s\S]*?^\1\2/gm;
/** A target that is not a file of the repository. */
const NOT_A_FILE = /^(?:[a-z][a-z0-9+.-]*:|#|\{|<)/i;
/** A TSDoc link: `{@link X}`, `{@linkcode X.y | text}`, `{@linkplain X}`. */
const TSDOC_LINK = /\{@link(?:code|plain)?\s+([^\s|}]+)[^}]*\}/g;
/** A declaration that a TSDoc link can name. */
const DECLARATION =
  /\b(?:interface|type|class|function\*?|const|let|var|enum|namespace)\s+([A-Za-z_$][\w$]*)/g;

/** @summary The files of the repository that git tracks, with one of the extensions. */
function tracked(extension: string): string[] {
  return execFileSync('git', ['ls-files', '-z', `*${extension}`], { cwd: root, encoding: 'utf8' })
    .split('\0')
    .filter((file) => file && existsSync(join(root, file)));
}

/** @summary Every `.ts` file under a folder. */
function sources(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return sources(path);
    return path.endsWith('.ts') ? [path] : [];
  });
}

/** @summary The line of an index in a text, from 1. */
const lineOf = (text: string, index: number) => text.slice(0, index).split('\n').length;

const problems: string[] = [];

for (const file of tracked('.md')) {
  const text = readFileSync(join(root, file), 'utf8');
  // Keep the line numbers: replace a code block with its empty lines.
  const prose = text.replace(FENCE, (block) => block.replace(/[^\n]/g, ''));
  for (const match of prose.matchAll(MARKDOWN_LINK)) {
    const target = match[1]!;
    if (NOT_A_FILE.test(target)) continue;
    const path = decodeURI(target.split('#')[0]!);
    if (!path) continue;
    if (!existsSync(resolve(dirname(join(root, file)), path))) {
      problems.push(`${file}:${lineOf(prose, match.index)}  [..](${target}): no such file`);
    }
  }
}

const sourceFiles = readdirSync(packagesDir)
  .map((name) => join(packagesDir, name, 'src'))
  .filter((dir) => existsSync(dir))
  .flatMap(sources);
const texts = new Map(sourceFiles.map((file) => [file, readFileSync(file, 'utf8')]));
const declared = new Set(
  [...texts.values()].flatMap((text) => [...text.matchAll(DECLARATION)].map((m) => m[1]!)),
);
for (const [file, text] of texts) {
  for (const match of text.matchAll(TSDOC_LINK)) {
    const target = match[1]!;
    if (NOT_A_FILE.test(target) || target.startsWith('@')) continue;
    const name = target.split(/[.#~]/)[0]!;
    // A name of one letter is a type parameter, also when a file declares a local `T`.
    if (!declared.has(name) || name.length === 1) {
      problems.push(
        `${relative(root, file).replaceAll('\\', '/')}:${lineOf(text, match.index)}  ${match[0]}: no declaration named ${name}`,
      );
    }
  }
}

for (const problem of problems) console.error(problem);
console.log(`${problems.length} broken link(s).`);
process.exitCode = problems.length ? 1 : 0;
