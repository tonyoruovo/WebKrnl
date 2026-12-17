# Checklist

## New module

1. The module has its own `index.ts`, with a `@fileoverview` block and named exports.
2. It has only the files that it needs. No empty file.
3. File names: `<module>.types.ts`, `<module>.const.ts`, `<module>.utils.ts`, `<module>.schema.ts`, `<module>.error.ts`, `<module>.ts`.
4. Interfaces start with `I`. Aliases and generics start with `T`.
5. Public types have optional keys. Private types can have optional values.
6. Each non-cosmetic type has a constructor (`createX` or `makeX`) and a validator (`isX` or `canX`).
7. Each meaningful literal has a name in `*.const.ts`. Types derive from the constants.
8. Each error is a class in `*.error.ts` with a readonly `name`.
9. No import cycle. No import of a framework. Relative imports have no extension.
10. The package barrel (`src/index.ts`) exports the new public names.
11. `EXAMPLES.md` has at least one example per public entry. `pnpm check:examples` passes.
12. Every declaration and every public member has TSDoc. `pnpm check:docs` passes.
13. The README of the package, ARCHITECTURE and `CHANGELOG.md` match the change.

## Review of a change

1. Does the change keep the exported names of a published package? If not, is there an amendment?
2. Does it follow the interim rules of `conflicts.md`? Does it make a decision that belongs to the owner?
3. Are the tests in the right place (`test/`)? Do they cover the error cases?
4. Is the prose in ASD-STE100? (Run the `ste-writing` skill on the new prose.)
5. Did `pnpm check` pass? Say which checks you ran. Say which you could not run.
6. Did you touch files that the owner has not committed? List them.
