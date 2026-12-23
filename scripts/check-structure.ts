/**
 * @fileoverview
 * @summary Checks the structure of every `packages/*\/src` folder: no empty file or folder, an `EXAMPLES.md` in each folder, types in types files, and no import cycle between runtime files.
 * @description
 * The project rules (CHANGE-CATEGORIES CC-34, conflicts C-14) say:
 *
 * ```text
 *   a .ts file has code outside its comments     a file with only comments is a leftover
 *   a folder is not empty                        an empty folder is a leftover
 *   every folder under src has an EXAMPLES.md    the examples live next to the code they show
 *   a *.types.ts file has no runtime code        TypeScript removes all of it
 *   an exported interface or type alias          is in a *.types.ts file
 *   no import cycle between runtime files        a cycle must go through a file with no runtime code
 *   ```
 *
 * A file has no runtime code when TypeScript, with `verbatimModuleSyntax`,
 * gives an empty output for it. The cycle check reads every relative
 * `import` and `export ... from`, type-only ones too, and removes the files
 * with no runtime code from the graph. A cycle that is left is a problem.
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
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';

import ts from 'typescript';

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

/** @summary Every `.ts` file under a `packages/*\/src` folder. */
const sources: string[] = [];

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
      sources.push(path);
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

/** @summary The path of a file, relative to the repository, with `/`. */
function display(file: string): string {
  return relative(root, file).replace(/\\/g, '/');
}

/** @summary `true` for a types file: `<name>.types.ts`, or `types.ts` in `core/src/shared`. */
function isTypesFile(file: string): boolean {
  return /(^|\.)types\.ts$/.test(basename(file));
}

/** @summary `true` when TypeScript removes all the code of the file. */
function hasNoRuntimeCode(source: string): boolean {
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      verbatimModuleSyntax: true,
      removeComments: true,
    },
  }).outputText;
  return output.replace(/export\s*\{\s*\};?/g, '').trim() === '';
}

/** @summary Resolves a relative import to a source file, or `null`. */
function resolveImport(from: string, specifier: string, known: Set<string>): string | null {
  const base = resolve(dirname(from), specifier);
  for (const candidate of [base, `${base}.ts`, join(base, 'index.ts')]) {
    if (known.has(candidate) && existsSync(candidate)) return candidate;
  }
  return null;
}

/** @summary The C-14 checks: types files, exported types, and import cycles. */
function checkTypesAndCycles(): void {
  const known = new Set(sources);
  const runtime = new Set<string>();
  const edges = new Map<string, string[]>();
  for (const file of sources) {
    const source = readFileSync(file, 'utf8');
    const pure = hasNoRuntimeCode(source);
    if (!pure) runtime.add(file);
    if (isTypesFile(file)) {
      if (!pure) problems.push(`${display(file)}: a types file has runtime code`);
      continue;
    }
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.ES2022, true);
    const targets: string[] = [];
    for (const statement of tree.statements) {
      const exported = ts
        .getModifiers(statement as ts.HasModifiers)
        ?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);
      if (
        exported &&
        (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement))
      ) {
        problems.push(
          `${display(file)}: export of type ${statement.name.text} outside a types file`,
        );
      }
      if (
        (ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) &&
        statement.moduleSpecifier &&
        ts.isStringLiteral(statement.moduleSpecifier) &&
        statement.moduleSpecifier.text.startsWith('.')
      ) {
        const target = resolveImport(file, statement.moduleSpecifier.text, known);
        if (target) targets.push(target);
      }
    }
    edges.set(file, targets);
  }
  // Tarjan: the strongly connected parts of the graph of runtime files.
  let counter = 0;
  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const next = (file: string) => (edges.get(file) ?? []).filter((target) => runtime.has(target));
  const visit = (file: string): void => {
    index.set(file, counter);
    low.set(file, counter);
    counter += 1;
    stack.push(file);
    onStack.add(file);
    for (const target of next(file)) {
      if (!index.has(target)) {
        visit(target);
        low.set(file, Math.min(low.get(file)!, low.get(target)!));
      } else if (onStack.has(target)) {
        low.set(file, Math.min(low.get(file)!, index.get(target)!));
      }
    }
    if (low.get(file) !== index.get(file)) return;
    const part: string[] = [];
    let member: string;
    do {
      member = stack.pop()!;
      onStack.delete(member);
      part.push(member);
    } while (member !== file);
    if (part.length > 1 || next(file).includes(file)) {
      problems.push(`import cycle between runtime files: ${part.map(display).sort().join(', ')}`);
    }
  };
  for (const file of runtime) if (!index.has(file)) visit(file);
}

checkTypesAndCycles();

for (const problem of problems) console.log(problem);
console.log(`${problems.length} structure problem(s).`);
if (problems.length > 0) process.exit(1);
