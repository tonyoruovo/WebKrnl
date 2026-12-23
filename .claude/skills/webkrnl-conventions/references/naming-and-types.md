# Names and types

Source: `old-docs/contr.md` and the code of `packages/core/src`.

## Prefixes

- An interface starts with `I`: `IUnitHandle`, `IPacketEnvelope`, `IKernelOptions`.
- A type alias and a generic parameter start with `T`: `TUnitStatus`, `TImportance`, `TArray<T>`.
- A class has no prefix: `Kernel`, `Packet`, `CorrelationRegistry`.
- A constant is `UPPER_SNAKE_CASE` (`UNIT_STATUSES`). An enum member is `UPPER_CASE`.
- Use `interface` for an object contract that a caller implements or reads. Use `type` for a union, a tuple, a mapped type or an alias.

```ts
export type TGender = 'male' | 'female';
export interface IAnimal<TBreathes extends boolean> {
  sex?: TGender;
  canBreatheAir(): TBreathes;
}
```

## Optional values

- A **public** type has optional **keys**. The caller can omit the argument.
- A **private** type can have optional **values**. The value is `T | undefined`.

```ts
// private: value optional
function privatelyDo(optional: string | undefined) {
  /* ... */
}
// public: key optional
export function publiclyDo(optional?: string) {
  return privatelyDo(optional);
}
```

Reason: a public caller must not write `undefined` by hand. A private caller must pass every argument, so the compiler finds a missing one.

## A type from a constant

A named value gives the type. This keeps one source of truth.

```ts
// unit.const.ts
export const UNIT_STATUSES = ['UNINITIALIZED', 'INITIALIZING', 'READY' /* ... */] as const;

// unit.types.ts
export type TUnitStatus = (typeof UNIT_STATUSES)[number];
```

`packet.types.ts` accepts both the enum and its string value: `` type TImportance = `${(typeof Importance)[keyof typeof Importance]}` | Importance ``. A public function can then take `'HIGH'` or `Importance.HIGH`. Keep this pattern for public inputs.

## Constructors and validators

A type that is not only cosmetic gets a validator and a constructor. The owner decided on 2026-12-23 which types count: the **boundary types**, the data that crosses a port, the wire or storage. Examples: `IPacketEnvelope`, `IFingerprint`, `IPersistedState`, `IAuthSession`, `IFrame`, `IStorageEnvelope`, `IChange`, `IDeadLetter`, the payloads of broadcasts (`IAuthChanged`, `IKeysChanged`) and the records of the backends (`IDBRecord`). Option bags, control interfaces and state shapes are not boundary types and need neither.

A boundary type gets three functions:

| Thing           | Name                  | File                  | Example                                   |
| --------------- | --------------------- | --------------------- | ----------------------------------------- |
| A constructor   | `createX`, `makeX`    | `<module>.utils.ts`   | `createEnvelope`, `makeFingerprint`       |
| A validator     | `isX`, `canX`         | `<module>.schema.ts`  | `isPortableFunction`, `canTransition`     |
| A class (when state or identity matters) | `X` | `<module>.ts` | `Packet`, `Lifecycle`             |

The validator works like `instanceof`: it takes `unknown` and returns a type predicate. It never trusts its input.

```ts
export function isPortableFunction(value: unknown): value is IPortableFunction {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { __portable?: unknown }).__portable === 'function' &&
    typeof (value as { source?: unknown }).source === 'string'
  );
}
```

A validator has two forms. Both live in `<module>.schema.ts` (conflicts.md, C-05, decided):

```ts
export function isX(x: unknown): x is IX { /* returns a boolean, never throws */ }

export function assertX(x: unknown): asserts x is IX {
  if (!isX(x)) throw new InvalidXError(x);
}
```

- Write both as `function` declarations. TypeScript refuses an assertion signature on a `const` arrow function that has no explicit type (error TS2775).
- Write `assertX` with `isX`, so the two cannot disagree. An assertion also has a `@throws` tag, to be explicit.
- `assertX` throws `ValidationError` of `@webkrnl/core` (a `TypeError` with `typeName`). Do not add one error class for each type.
- `createX(fields)` takes the keys, fills the defaults of the optional or nullable keys, calls `assertX`, and returns a new object. It does not freeze the result, because the owner of the value may update it.
- A cosmetic type (a plain alias such as `TDisposer`) needs neither.

## Immutability

- Mark data `readonly` in public interfaces.
- Freeze constant objects: `Object.freeze(...)` (the code does this) or `as const` for tuples and tables.
- Do not mutate an argument. Return a new value.
- A module-level `let` is allowed (C-13, decided). Never write `export let`. Export a getter and a setter instead, because direct re-assignment is easy to abuse. `let evaluates` in `processor.schema.ts` and `let sharedBudget` in `processor.utils.ts` follow this today (none is exported).

## Derived state fields (decided by the owner, 2026-12-23, CC-09 section 2)

A derived field is a state field that a pure function computes from other values, for example `IStorageData.persistent` (from `backend`) or `ITranslationData.direction` (from `locale`). Views read it, so it can stay in the state. The risk is a second writer that changes it in another way.

1. The TSDoc of the field has a line `Derived from <fields>`, and it names the function that computes it.
2. Only one function computes the field. When two call sites write it (`IGlobalStateData.status`), they call the same function, and a test checks after every change that the field equals the function result.
3. Do not add a derived field when a view can compute the value cheaply from the fields that it already reads.
