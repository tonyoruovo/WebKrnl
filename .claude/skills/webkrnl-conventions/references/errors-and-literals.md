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

### The rule (decided by the owner, 2026-12-23, conflicts.md C-06)

The owner's words: "Single digit (or string) literals are allowed only if they are unrelated to anything else when they are reused in 4 or more different places (not just files), then they need to be in some constant that logically groups their value(s). Boolean literals are allowed and must have a reason to be grouped. Array values [...] should prefer lazy instantiations via factory functions backed by an unexported file-wide local variable. Whenever there is a direct instantiation (i.e exported constants), then it should be immutable at compile time & runtime. The array rule applied to objects. The number and string rule applies to symbols & bigints."

How we apply it:

1. **Strings, single-digit numbers, symbols and bigints.** A literal can stay in the code. When a value with one meaning is used in 4 or more places (count places, not files), put it in a constant that groups the related values, in `<module>.const.ts`. Examples: the statuses of a unit (`UNIT_STATUS.SUSPENDED`), the operations of a processor (`SOCKET_OP.CONNECT`), the DOM events of a package (`DOM_EVENT.MESSAGE`), the characters of the ICU syntax (`ICU_SYNTAX.CLOSE`). When a list gets a named constant, every literal of that list in the package uses the constant.
2. **A value list by name.** A value list is a frozen `as const` tuple (CC-08). To read its values by name, use `namedValues` of `@webkrnl/core`: `export const UNIT_STATUS = namedValues(UNIT_STATUSES)`. The object is frozen and read-only, and TypeScript narrows a comparison or a `switch` with it.
3. **Booleans.** `true` and `false` stay in the code. Group them only for a reason.
4. **Arrays and objects at module level.** An exported array or object is frozen at run time (`Object.freeze`, or `deepFreeze` for nested values) and read-only in its type. Export no `Set` or `Map`, because `Object.freeze` cannot stop `add`: export a frozen tuple and a validator (`RUNNING_STATUSES` and `isRunningStatus`). A module-level array or object that is not exported is built on first use, by a factory over an unexported variable:

   ```ts
   let rtlLanguages: ReadonlySet<string> | undefined;

   function rtlLanguageSet(): ReadonlySet<string> {
     return (rtlLanguages ??= new Set(['ar', 'he', 'fa']));
   }
   ```

   An empty registry (`new Map()`, `new WeakMap()`) holds state, not a value, and can stay.

**Exceptions (they keep their literal):**

- A `typeof` result: `typeof x === 'string'`, `switch (typeof x)`, and a variable that holds a `typeof` result. TypeScript narrows only with a literal there (checked with TypeScript 6 on 2026-12-23).
- A property name: an object key, an `in` check (`'key' in op`), a `keyPath`.
- The discriminant of a discriminated union when the value repeats fewer than 4 times.
- An error message. A message that repeats goes into its error class (`TransactionSettledError`).
- `0`, `1`, `2` and `''` as an index, a count, a start value or an empty text. These have no shared meaning.

`pnpm check:structure` checks rule 4. Rule 1 needs a person: a value can repeat with two meanings (`'shared'` is a host kind and a lock mode). To find the candidates, count the literals of each package. To replace them, use the type checker: replace a literal only where its contextual type is the value list of the constant.

**Open question for the owner:** "Single digit" can mean that a number with two or more digits (`30_000`, `500`) must always be a constant. We applied the 4-places rule to every number (no number with two or more digits repeats 4 times now). The existing guidance also names limits, timeouts and defaults. Confirm which reading is right.

### Examples of magic strings to remove

| Where                                  | Problem                                                                  | Fix                                                       |
| -------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------- |
| An array of request names read by index | `onlineProbingRequest[2]` hides the meaning behind a number            | A frozen object `{ SUSPEND: 'suspend', ... }`, read by name |
| `scope: 'tab'` repeated in many files  | A typo compiles if the type is `string`                                  | `Scope.TAB` or a derived `TScope`                         |
| `eventId: 'auth:whoami'`               | The id is the contract between two packages                              | A constant exported by the package that owns the event    |

### What the style documents say

Literals (strings, numbers including `0` and `1`, regular expressions, template literals, literal types) are allowed only in `*.const.ts`. A lint rule enforces it. `typeof x === 'string'` becomes `typeof x === JS_TYPE.String`, with a shared table. Test titles come from const files. `true`, `false`, `null`, import paths and directives are exempt. The owner replaced this rule with the 4-places rule above (C-06, 2026-12-23).
