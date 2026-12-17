/**
 * @fileoverview
 * @summary Checks the structure of every `packages/*\/src` folder: no empty file, no empty folder, and an `EXAMPLES.md` in each folder.
 * @description
 * The project rules (CHANGE-CATEGORIES CC-34) say:
 *
 * ```text
 *   a .ts file has code outside its comments     a file with only comments is a leftover
 *   a folder is not empty                        an empty folder is a leftover
 *   every folder under src has an EXAMPLES.md    the examples live next to the code they show
 *   ```
 *
 * Run it with `pnpm check:structure`. `pnpm check` also runs it. It prints one
 * line for each problem and exits with code 1 when it finds one.
 *
 * @example
 * Check every package
 * ```ts
 * // pnpm check:structure
 * // packages/core/src/state/view.ts: no code outside comments
 * // 1 structure problem(s).
 * ```
 *
 * @author MathAid
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const packagesDir = join(root, 'packages');

/** @summary The problems found, one line each. */
const problems: string[] = [];

/**
 * @summary Removes block comments and line comments from TypeScript source.
 * @description A simple scan, good enough for this check: a `//` or `/*`
 * inside a string can hide code, but then the file still has code.
 */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

/** @summary Checks one folder and the folders in it. */
function walk(dir: string): void {
  const names = readdirSync(dir);
  const where = relative(root, dir).replace(/\\/g, '/');
  if (names.length === 0) problems.push(`${where}: empty folder`);
  else if (!names.includes('EXAMPLES.md')) problems.push(`${where}: no EXAMPLES.md`);
  for (const name of names) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (name.endsWith('.ts') && !name.endsWith('.d.ts')) {
      if (stripComments(readFileSync(path, 'utf8')).trim() === '')
        problems.push(`${relative(root, path).replace(/\\/g, '/')}: no code outside comments`);
    }
  }
}

for (const name of readdirSync(packagesDir)) {
  const src = join(packagesDir, name, 'src');
  try {
    if (!statSync(src).isDirectory()) continue;
  } catch {
    continue;
  }
  walk(src);
}

for (const problem of problems) console.log(problem);
console.log(`${problems.length} structure problem(s).`);
if (problems.length > 0) process.exit(1);
