/**
 * @fileoverview
 * @summary Checks that the conformance rules of `docs/CONFORMANCE.md` and the rules of the suites agree.
 * @description
 * Each rule of the document has a heading with its id and its level. Each
 * suite has an entry with the same id and level (ARCHITECTURE §28.3).
 *
 * ```text
 *   #### KRN-01 (must)                 in docs/CONFORMANCE.md
 *   id: 'KRN-01', level: 'must',       in packages/*\/src/**\/conformance/*.ts
 *   ```
 *
 * It finds a rule of the document without an entry in a suite, an entry
 * whose id is not in the document, two different levels for one id, and an
 * id that is in the document or in the suites two times. The tests of each
 * package run the suites, so a rule with an entry also runs in CI.
 *
 * Run it with `pnpm check:conformance`. `pnpm check` also runs it. It prints
 * one line for each problem and exits with code 1 when it finds one.
 *
 * @example
 * Example 1: Check the rules
 * ```ts
 * // pnpm check:conformance
 * ```
 *
 * @example
 * Example 2: A problem, and its fix
 * ```ts
 * // KRN-38 (must): docs/CONFORMANCE.md has it, no suite has an entry for it
 * // Fix: add { id: 'KRN-38', level: 'must', title, run } to the kernel suite.
 * ```
 *
 * @author MathAid
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const DOCUMENT = join(root, 'docs', 'CONFORMANCE.md');
const DOCUMENT_RULE = /^#### ([A-Z]{2,8}-\d{2}) \((must|should)\)\s*$/gm;
const SUITE_RULE = /\bid:\s*'([A-Z]{2,8}-\d{2})',\s*level:\s*'(must|should)'/g;
const COMMENT = /\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm;

/** Lists the `.ts` files of each `conformance` folder under `packages/*\/src`. */
function suiteFiles(): string[] {
  const files: string[] = [];
  const walk = (dir: string, inConformance: boolean) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path, inConformance || name === 'conformance');
      else if (inConformance && name.endsWith('.ts')) files.push(path);
    }
  };
  for (const pkg of readdirSync(join(root, 'packages'))) {
    const src = join(root, 'packages', pkg, 'src');
    try {
      if (statSync(src).isDirectory()) walk(src, false);
    } catch {
      // A package without src has no suite.
    }
  }
  return files;
}

/** Reads the rules of a text into a map from the id to the level, and reports repeated ids. */
function rulesOf(text: string, pattern: RegExp, where: string, problems: string[]) {
  const rules = new Map<string, string>();
  for (const [, id, level] of text.matchAll(pattern)) {
    if (rules.has(id!)) problems.push(`${id}: ${where} has it two times`);
    rules.set(id!, level!);
  }
  return rules;
}

const problems: string[] = [];
const documentRules = rulesOf(
  readFileSync(DOCUMENT, 'utf8'),
  DOCUMENT_RULE,
  'docs/CONFORMANCE.md',
  problems,
);
const suiteRules = new Map<string, { level: string; file: string }>();
for (const file of suiteFiles()) {
  const where = relative(root, file).replaceAll('\\', '/');
  // The TSDoc examples show rule entries too, so the comments do not count.
  const code = readFileSync(file, 'utf8').replace(COMMENT, '');
  for (const [id, level] of rulesOf(code, SUITE_RULE, where, problems)) {
    const before = suiteRules.get(id);
    if (before) problems.push(`${id}: ${before.file} and ${where} both have it`);
    suiteRules.set(id, { level, file: where });
  }
}

for (const [id, level] of documentRules) {
  const entry = suiteRules.get(id);
  if (!entry)
    problems.push(`${id} (${level}): docs/CONFORMANCE.md has it, no suite has an entry for it`);
  else if (entry.level !== level) {
    problems.push(
      `${id}: the level is ${level} in docs/CONFORMANCE.md and ${entry.level} in ${entry.file}`,
    );
  }
}
for (const [id, { file }] of suiteRules) {
  if (!documentRules.has(id)) problems.push(`${id}: ${file} has it, docs/CONFORMANCE.md does not`);
}

for (const problem of problems) console.error(problem);
console.log(
  `${documentRules.size} rule(s) in docs/CONFORMANCE.md, ${suiteRules.size} in the suites, ${problems.length} problem(s).`,
);
process.exitCode = problems.length ? 1 : 0;
