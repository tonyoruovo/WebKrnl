# Errors and literals

## Errors

### What the code does today

`packages/core/src` defines error classes in `*.error.ts` and throws them. Examples: `PayloadConsumedError`, `PacketExpiredError`, `IllegalTransitionError`, `DependencyCycleError`, `UnitUnavailableError`, `StateSerializationError`, `WireProtocolError`. `IUnitHandle.destroy` throws for a centralized root subsystem.

The owner decided on 2026-12-17: **all code throws** (conflicts.md, C-01). Follow this pattern:

```ts
/**
 * @summary Thrown when a packet's payload is read a second time.
 * @description A payload is read once per delivery. The message names the `messageId`.
 * @example
 * Example 1: Reading twice
 * ```ts
 * packet.take();
 * packet.take(); // throws PayloadConsumedError
 * ```
 * @public
 */
export class PayloadConsumedError extends Error {
  /** @summary The name of the error class: `'PayloadConsumedError'`. */
  override readonly name = 'PayloadConsumedError';

  /**
   * @summary Creates the error for one packet.
   * @param {string} messageId The id of the packet.
   */
  constructor(messageId: string) {
    super(`Packet ${messageId}: the payload was already taken. A payload is read once per delivery.`);
  }
}
```

Rules:

1. One class for each kind of failure. The class lives in `<module>.error.ts`.
2. Set a readonly `name`. Pass the original error as `cause` when you wrap one.
3. Write the message in ASD-STE100: what happened, and what the caller can do.
4. Document each thrown error with `@throws {ErrorClass} Reason.`
5. Do not throw a bare `Error` or a string from a public function.
6. A validator (`isX`, `canX`) never throws. It returns `false`.
7. Every function or method that can throw, including an assertion (`assertX`), has a `@throws <Error>` tag in its TSDoc, for each error class it can throw.
8. Do not return `Result` objects. A `Result` is an opinion that the application or the client chooses. A package gives the application the thrown error, and the application can wrap it.

### What the style documents say, and why we do not follow it

The style documents of the owner (written for another repository) want a package to **never throw** and to return `Result<T, E>`. The owner changed this on 2026-12-17: packages throw, and the application decides on `Result` (PLAN Q9, answered). Ignore the `Result` rules and the lint ban on `throw` in the style documents.

## Literals

### What to do now

- Give a name to every literal that has a meaning, or that appears more than once: a status, a kind, a scope, an event id, a limit, a timeout, a default. Put the name in `<module>.const.ts`.
- Use a tuple `as const` for a closed set. Derive the type from it (naming-and-types.md). Do not use `const enum` or `enum` (C-02).
- Do not export the tuple to the global scope. If it must be public, make it read-only at run time with `Object.freeze`.
- Put the run-time checks of the values in `<module>.schema.ts` (`isX`, `canX`), so that a user can test a value.
- A user-facing message stays in the error class that uses it.
- A one-time `0`, `1`, `''` or an obvious value in an expression can stay in the code.
- `packages/core/src` still has `const enum` declarations (`Importance`, `LogLevel`, `DependencyKind`, the processor and transport constants). They are a step of the restructure that CC-08 replaces with tuples. `UNIT_STATUSES` is the model to copy.

### Examples of magic strings to remove

| Where                                  | Problem                                                                  | Fix                                                       |
| -------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------- |
| An array of request names read by index | `onlineProbingRequest[2]` hides the meaning behind a number            | A frozen object `{ SUSPEND: 'suspend', ... }`, read by name |
| `scope: 'tab'` repeated in many files  | A typo compiles if the type is `string`                                  | `Scope.TAB` or a derived `TScope`                         |
| `eventId: 'auth:whoami'`               | The id is the contract between two packages                              | A constant exported by the package that owns the event    |

### What the style documents say

Literals (strings, numbers including `0` and `1`, regular expressions, template literals, literal types) are allowed only in `*.const.ts`. A lint rule enforces it. `typeof x === 'string'` becomes `typeof x === JS_TYPE.String`, with a shared table. Test titles come from const files. `true`, `false`, `null`, import paths and directives are exempt. This is a target for new modules. It is not enforced (conflicts.md, C-06).
