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
 *   an exported array or object is frozen        Object.freeze or deepFreeze, at run time too (C-06)
 *   a module-level array or object is lazy       a factory over an unexported variable (C-06)
 *   a .ts file has a role name                   <folder>.ts, <folder>.<role>.ts, <folder>.worker.ts or index.ts (C-14)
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

/** @summary `true` for a types file: `<name>.types.ts`. */
function isTypesFile(file: string): boolean {
  return basename(file).endsWith('.types.ts');
}

/** @summary The role suffixes of a module file (C-14). */
const ROLE_SUFFIXES = ['types', 'const', 'utils', 'schema', 'error', 'io', 'worker'];

/**
 * @summary Checks that a source file has a role name (C-14).
 * @description The module name is the name of the folder, or the name of the
 * package for a file directly in `src`. A file is `index.ts`, `<module>.ts`,
 * or `<module>.<role>.ts`. Any other runtime file becomes a module folder.
 */
function checkRoleName(file: string): void {
  const parts = relative(packagesDir, file).replace(/\\/g, '/').split('/');
  const name = parts.at(-1)!;
  const module = parts.length > 3 ? parts.at(-2)! : parts[0]!;
  const allowed =
    name === 'index.ts' ||
    name === `${module}.ts` ||
    ROLE_SUFFIXES.some((role) => name === `${module}.${role}.ts`);
  if (!allowed) {
    problems.push(
      `${display(file)}: not a role name of the folder "${module}". Use ${module}.ts, ${module}.<role>.ts or a module folder (C-14)`,
    );
  }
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

/** @summary Removes `as`, `satisfies` and parentheses around an expression. */
function unwrap(expression: ts.Expression): ts.Expression {
  let current = expression;
  while (
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isParenthesizedExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

/** @summary `true` for an array literal or an object literal. */
function isLiteralValue(expression: ts.Expression): boolean {
  const value = unwrap(expression);
  return ts.isArrayLiteralExpression(value) || ts.isObjectLiteralExpression(value);
}

/** @summary `true` for `new Set(...)`, `new Map(...)` and their weak forms. */
function isCollection(expression: ts.Expression): boolean {
  const value = unwrap(expression);
  return (
    ts.isNewExpression(value) &&
    ts.isIdentifier(value.expression) &&
    /^(Weak)?(Set|Map)$/.test(value.expression.text)
  );
}

/** @summary The argument of `Object.freeze(x)` or `deepFreeze(x)`, or `null`. */
function frozenValue(expression: ts.Expression): ts.Expression | null {
  const value = unwrap(expression);
  if (!ts.isCallExpression(value) || value.arguments.length !== 1) return null;
  const callee = value.expression.getText();
  return callee === 'Object.freeze' || callee === 'deepFreeze' ? value.arguments[0]! : null;
}

/**
 * @summary The C-06 checks of one module-level variable statement.
 * @description An exported array or object is frozen, and an exported
 * `Set` or `Map` is not allowed, because `Object.freeze` cannot stop `add`.
 * A module-level array or object that is not exported is built on first use
 * by a factory, over an unexported variable. An empty registry
 * (`new Map()`) holds state, not a value, so it is allowed.
 */
function checkModuleValue(file: string, statement: ts.VariableStatement, exported: boolean): void {
  for (const declaration of statement.declarationList.declarations) {
    const initializer = declaration.initializer;
    if (!initializer) continue;
    const name = declaration.name.getText();
    const inner = frozenValue(initializer);
    if (exported) {
      if (isCollection(inner ?? initializer)) {
        problems.push(
          `${display(file)}: exported ${name} is a Set or a Map, which cannot be frozen. Export a frozen tuple and a validator (C-06)`,
        );
      } else if (inner === null && isLiteralValue(initializer)) {
        problems.push(`${display(file)}: exported ${name} is not frozen. Use Object.freeze (C-06)`);
      }
      continue;
    }
    const value = inner ?? initializer;
    const eagerCollection =
      isCollection(value) && ((unwrap(value) as ts.NewExpression).arguments?.length ?? 0) > 0;
    if (isLiteralValue(value) || eagerCollection) {
      problems.push(
        `${display(file)}: module-level ${name} is built at load time. Build it on first use, in a factory over an unexported variable (C-06)`,
      );
    }
  }
}

/** @summary Resolves a relative import to a source file, or `null`. */
function resolveImport(from: string, specifier: string, known: Set<string>): string | null {
  const base = resolve(dirname(from), specifier);
  for (const candidate of [base, `${base}.ts`, join(base, 'index.ts')]) {
    if (known.has(candidate) && existsSync(candidate)) return candidate;
  }
  return null;
}

/** @summary The C-14 checks (types files, exported types, import cycles) and the C-06 checks of module-level values. */
function checkTypesAndCycles(): void {
  const known = new Set(sources);
  const runtime = new Set<string>();
  const edges = new Map<string, string[]>();
  for (const file of sources) {
    checkRoleName(file);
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
      if (ts.isVariableStatement(statement)) checkModuleValue(file, statement, exported === true);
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
