// Helpers - Note: functions prefixed with `t_` are internal and must not be called by external code

import { isNil } from './schema';
import type {
  IBackoffOptions,
  TArray,
  TConstructor,
  TFunction,
  TItemOf,
  TRequireProps,
  TSimplify,
  TSorter,
  TStringRecord,
  TType,
  TTypedPart,
} from './types';

/**
 * @summary base type for a JavaScript function.
 */
type TMacro = TFunction<unknown[], unknown>;
/**
 * @summary Options for comparing functions in `defaultSorter`.
 * @description
 * This interface defines the options for comparing functions in the `defaultSorter` function.
 */
interface IFunctionComparatorOptions {
  /** Compare function names. Default: true */
  compareName?: boolean;

  /** Compare declared parameter counts. Default: true */
  compareLength?: boolean;

  /** Compare function source representations. Default: true */
  compareSource?: boolean;
}
/**
 * @summary Returns the default value for a given JavaScript type.
 * @description
 * This utility function provides the default value for a specified JavaScript type.
 * The default values are as follows:
 * - `undefined`: `undefined`
 * - `boolean`: `false`
 * - `number`: `0`
 * - `string`: `''` (empty string)
 * - `symbol`: `Symbol()`
 * - `bigint`: `0n`
 * - `function`: `() => {}` (an empty function)
 * - `object`: `null`
 * - `never`: `never` (no value)
 *
 * @template T The JavaScript type for which to get the default value.
 * @param {T} type The JavaScript type.
 * @returns {TDefault<T>} The default value for the specified type.
 */
export type TDefault<T extends TType> = T extends 'undefined'
  ? undefined
  : T extends 'boolean'
    ? false
    : T extends 'number'
      ? 0
      : T extends 'string'
        ? ''
        : T extends 'symbol'
          ? symbol
          : T extends 'bigint'
            ? 0n
            : T extends 'function'
              ? TFunction<unknown[], unknown>
              : T extends 'object'
                ? null
                : never;
/**
 * @summary Returns a default sorter function for a given JavaScript type.
 * @description
 * This utility function provides a default sorting function for a specified JavaScript type.
 * The sorting functions are as follows:
 * - `undefined`: Compares `undefined` values.
 * - `boolean`: Compares boolean values.
 * - `number`: Compares numeric values.
 * - `string`: Compares string values using locale comparison.
 * - `symbol`: Compares symbol values based on their descriptions.
 * - `bigint`: Compares bigint values.
 * - `function`: Compares functions based on their kind, name, length, and source representation.
 * - `object`: Compares objects based on their properties and values.
 *
 * @template T The JavaScript type for which to get the default sorter.
 */
export type TDefaultSorter<T extends TType> = T extends 'undefined'
  ? TSorter<undefined>
  : T extends 'boolean'
    ? TSorter<boolean>
    : T extends 'number'
      ? TSorter<number>
      : T extends 'string'
        ? TSorter<string>
        : T extends 'symbol'
          ? TSorter<symbol>
          : T extends 'bigint'
            ? TSorter<bigint>
            : T extends 'function'
              ? TSorter<TFunction<unknown[], unknown>>
              : T extends 'object'
                ? TSorter<object>
                : never;

/**
 * @summary Resolves a class constructor type to its instance type while preserving non-constructor types.
 *
 * @description
 * Conditionally determines whether `T` represents a class constructor and, if so, extracts
 * the type of instances produced by that constructor. Otherwise, it preserves `T` unchanged.
 *
 * This utility uses TypeScript's conditional types to distinguish constructable class types
 * from ordinary types. When `T` satisfies `TConstructor<unknown, unknown[]>`, the built-in
 * `InstanceType<T>` utility extracts its corresponding instance type. For all other types,
 * the original type is returned without modification.
 *
 * This makes `TResolveInstance` useful when designing APIs that accept either a class constructor
 * or an already-resolved instance. It allows both representations to share a common instance-level
 * type without requiring separate overloads or explicit conversion types.
 *
 * Because conditional types distribute over unions when the checked type is a naked generic
 * parameter, union types containing constructors and non-constructors are resolved member by
 * member.
 *
 * **Resolution behavior:**
 *
 * | Input | Resolved type |
 * |---|---|
 * | `User` (class constructor) | `User` (instance type) |
 * | `TConstructor<User>` | `User` |
 * | `User` (instance) | `User` |
 * | `string` | `string` |
 * | `number` | `number` |
 * | `TConstructor<User> \| User` | `User` |
 * | `TConstructor<User> \| string` | `User \| string` |
 *
 * **Common use cases:**
 * - APIs accepting either constructors or pre-instantiated dependencies.
 * - Dependency injection and service resolution.
 * - Factory abstractions and lazy initialization.
 * - Class-based plugin and strategy registries.
 * - Generic configuration and schema definitions.
 * - Normalizing constructor-based and instance-based type declarations.
 *
 * @template T - The input type to resolve. If it is a constructable class type, its instance
 * type is extracted; otherwise, the original type is retained.
 *
 * @example
 * // Dependency injection: accepting constructors or existing instances.
 *
 * class Logger {
 *   log(message: string): void {
 *     console.log(message);
 *   }
 * }
 *
 * type LoggerReference = TResolveInstance<typeof Logger>;
 * // Logger
 *
 * type ExistingLogger = TResolveInstance<Logger>;
 * // Logger
 *
 * @example
 * // Factory abstraction: normalizing constructor and instance references.
 *
 * class Database {
 *   constructor(public readonly connectionString: string) {}
 *
 *   connect(): void {
 *     // Establish database connection.
 *   }
 * }
 *
 * type DatabaseReference = typeof Database | Database;
 *
 * type ResolvedDatabase = TResolveInstance<DatabaseReference>;
 * // Database
 *
 * function resolveDatabase(
 *   reference: DatabaseReference | TConstructor<Database, [string]>,
 *   connectionString?: string
 * ): ResolvedDatabase {
 *   return typeof reference === "function"
 *     ? new (reference as TConstructor<Database, [string]>)(
 *         connectionString ?? ""
 *       )
 *     : reference;
 * }
 *
 * @example
 * // Plugin architecture: resolving heterogeneous plugin declarations.
 *
 * abstract class Plugin {
 *   abstract initialize(): void;
 * }
 *
 * class AuthenticationPlugin extends Plugin {
 *   initialize(): void {
 *     // Initialize authentication.
 *   }
 * }
 *
 * type PluginDefinition =
 *   typeof AuthenticationPlugin | AuthenticationPlugin;
 *
 * type ResolvedPlugin = TResolveInstance<PluginDefinition>;
 * // AuthenticationPlugin
 *
 * @example
 * // Strategy pattern: extracting the instance type from a strategy constructor.
 *
 * interface PaymentStrategy {
 *   pay(amount: number): Promise<void>;
 * }
 *
 * class CardPayment implements PaymentStrategy {
 *   async pay(amount: number): Promise<void> {
 *     // Process payment.
 *   }
 * }
 *
 * type StrategyReference =
 *   typeof CardPayment | PaymentStrategy;
 *
 * type ResolvedStrategy = TResolveInstance<StrategyReference>;
 * // CardPayment | PaymentStrategy
 *
 * @example
 * // Type-level normalization of mixed values.
 *
 * class User {
 *   constructor(public readonly id: string) {}
 * }
 *
 * type ResolvedValue = TResolveInstance<
 *   typeof User | User | string | number
 * >;
 * // User | string | number
 *
 * @see {@link TConstructor | TConstructor}
 * @see {@link https://www.typescriptlang.org/docs/handbook/2/conditional-types.html | TypeScript Conditional Types}
 * @see {@link https://www.typescriptlang.org/docs/handbook/utility-types.html#instancetypetype | TypeScript InstanceType}
 * @see {@link https://www.typescriptlang.org/docs/handbook/2/typeof-types.html | TypeScript typeof Type Operator}
 */
export type TResolveInstance<T> = [T] extends [TConstructor<unknown, unknown[]>]
  ? InstanceType<T>
  : T;
/**
 * @summary Represents the promise-based outcome of an asynchronous operation with explicitly handled rejection values.
 *
 * @description
 * Describes a promise that resolves to a discriminated tuple representing
 * either a successful operation or a recognized error.
 *
 * The outcome uses two tuple variants:
 *
 * - Success: `readonly [undefined, TResult]`
 * - Handled error: `readonly [TResolveInstance<TItemOf<TErrors>>]`
 *
 * The success tuple contains an explicit `undefined` first element and the
 * resolved operation value as its second element. The error tuple contains
 * exactly one element representing a handled error.
 *
 * Error types are derived from the individual members of `TErrors` through
 * `TItemOf`, with constructor references converted to their corresponding
 * instance types through `TResolveInstance`.
 *
 * The resulting tuple union supports positional outcome inspection without
 * requiring callers to use exception handling for errors that the operation
 * explicitly recognizes.
 *
 * Importantly, this type describes the resolved value of the promise, not an
 * unconditional guarantee that the promise will fulfill. Errors that are not
 * recognized by the associated error-handling logic may still reject the
 * promise.
 *
 * @template TResult
 * The type of the value produced when the underlying promise fulfills.
 *
 * @template TErrors
 * A tuple of error references or values accepted by the associated
 * error-handling logic. Its individual members determine the possible
 * handled-error outcome types. Defaults to an empty tuple (`[]`).
 *
 * @example
 * // Promise-based operation with explicit success and error outcomes.
 *
 * type UserOutcome = TPromiseOutcome<
 *   User,
 *   ["USER_NOT_FOUND", "ACCESS_DENIED"]
 * >;
 *
 * // Promise<
 * //   readonly [undefined, User] |
 * //   readonly ["USER_NOT_FOUND" | "ACCESS_DENIED"]
 * // >
 *
 * @example
 * // Constructor-based error declarations.
 *
 * class UserNotFoundError extends Error {}
 * class AccessDeniedError extends Error {}
 *
 * type UserOutcome = TPromiseOutcome<
 *   User,
 *   [
 *     typeof UserNotFoundError,
 *     typeof AccessDeniedError
 *   ]
 * >;
 *
 * // Promise<
 * //   readonly [undefined, User] |
 * //   readonly [UserNotFoundError | AccessDeniedError]
 * // >
 *
 * @example
 * // Functional programming: composing asynchronous outcomes.
 *
 * type Result<T, E> = TPromiseOutcome<T, [E]>;
 *
 * async function loadConfiguration():
 *   Result<Configuration, "CONFIG_NOT_FOUND"> {
 *   // Implementation omitted.
 *   throw "CONFIG_NOT_FOUND";
 * }
 *
 * @see {@link TResolveInstance | TResolveInstance}
 * @see {@link https://www.typescriptlang.org/docs/handbook/2/objects.html#tuple-types | TypeScript Tuple Types}
 * @see {@link https://www.typescriptlang.org/docs/handbook/2/conditional-types.html | TypeScript Conditional Types}
 * @see {@link https://www.typescriptlang.org/docs/handbook/utility-types.html#promisetype | TypeScript Promise}
 */
export type TPromiseOutcome<TResult, TErrors extends unknown[] = []> = Promise<
  readonly [undefined, TResult] | readonly [TResolveInstance<TItemOf<TErrors>>]
>;

/** Holds value information (lazily initialized by {@linkcode t_jsTypesCtor}) that is inferred by {@linkcode TType} */
let t_JsTypes: unknown;
/** Holds value information (lazily initialized by {@linkcode t_functionCtor}) that is inferred by {@linkcode TFunction} */
let t_functionType: unknown;
/** Holds value information (lazily initialized by {@linkcode t_backoffStrategyCtor}) that is inferred by {@linkcode TBackoffStrategy} */
let t_backoffStrategy: unknown;
/**
 * Lazily populates `t_JsTypes` and returns a runtime guaranteed readonly array for all js runtime types
 * @internal Not for external use. Use {@linkcode TType} instead.
 */
export function t_jsTypesCtor() {
  if (t_JsTypes) return t_JsTypes as typeof local;
  const local = Object.freeze([
    'undefined',
    'boolean',
    'number',
    'string',
    'symbol',
    'bigint',
    'function',
    'object',
  ] as const);
  t_JsTypes = local;
  return t_JsTypes as typeof local;
}
export function t_backoffStrategyCtor() {
  if (t_backoffStrategy) return t_backoffStrategy as typeof local;
  const local = Object.freeze([
    'exponential',
    'multiplicative-exponential',
    'linear',
    'exponential-jitter',
    'decorrelated-jitter',
  ] as const);
  t_backoffStrategy = local;
  return t_backoffStrategy as typeof local;
}

/**
 * Lazily populates `t_functionType` and returns a js function
 * @internal Not for external use. Use {@linkcode TFunction} instead.
 */
export function t_functionCtor<TParams extends unknown[] = [], TReturn = void>(
  local = (..._args: TParams) => undefined as unknown as TReturn,
) {
  if (t_functionType) return t_functionType as typeof local;
  if (typeof local !== 'function') {
    local = (..._: TParams) => undefined as unknown as TReturn;
  }
  t_functionType = local;
  return t_functionType as typeof local;
}

/**
 * @summary Returns the default value for a given JavaScript type.
 * @param {T} type The JavaScript type.
 * @returns {TDefault<T>} The default value for the specified type.
 *
 * @template T The JavaScript type for which to get the default value.
 */
export function defaultValue<T extends TType>(type: T): TDefault<T> {
  switch (type) {
    case 'string':
      return '' as TDefault<T>;
    case 'number':
      return 0 as TDefault<T>;
    case 'bigint':
      return 0n as TDefault<T>;
    case 'boolean':
      return false as TDefault<T>;
    case 'symbol':
      return Symbol() as TDefault<T>;
    case 'undefined':
      return undefined as TDefault<T>;
    case 'function':
      // Not t_functionCtor: its cache keeps the first function that any caller gave it.
      return (() => undefined) as TDefault<T>;
    case 'object':
      return null as TDefault<T>;
  }
}
/**
 * @summary Returns a default sorter function for a given JavaScript type.
 * @description
 * This utility function provides a default sorting function for a specified JavaScript type.
 * Must be exactly the same type to be compared or some types of sorters may throw E.g comparing
 * a string with `null` or `undefined` will throw an error.
 * @param {T} type The JavaScript type.
 * @returns {TDefaultSorter<T>} The default sorter function for the specified type.
 *
 * @template T The JavaScript type for which to get the default sorter.
 */
export function defaultSorter<T extends TType>(type: T): TDefaultSorter<T> {
  function compareObjects<T extends object>(a: T, b: T) {
    if (a === b) return 0;
    if (a === null) return -1;
    if (b === null) return 1;

    const typeA = Object.prototype.toString.call(a);
    const typeB = Object.prototype.toString.call(b);

    if (typeA !== typeB) {
      return typeA < typeB ? -1 : 1;
    }

    // Prioritize indexable records and POJOs.
    const keysA = Reflect.ownKeys(a);
    const keysB = Reflect.ownKeys(b);

    const keyCount = Math.min(keysA.length, keysB.length);

    for (let i = 0; i < keyCount; i++) {
      const keyA = keysA[i];
      const keyB = keysB[i];

      const keyComparison = compareKeys(keyA, keyB);

      if (keyComparison !== 0) return keyComparison;

      const valueComparison = compareValues(Reflect.get(a, keyA), Reflect.get(b, keyB));

      if (valueComparison !== 0) return valueComparison;
    }

    return keysA.length - keysB.length;
  }

  function compareKeys(a: PropertyKey, b: PropertyKey): number {
    const typeA = typeof a;
    const typeB = typeof b;

    if (typeA !== typeB) return typeA < typeB ? -1 : 1;

    const x = String(a);
    const y = String(b);

    return x < y ? -1 : x > y ? 1 : 0;
  }

  function compareValues(a: unknown, b: unknown): number {
    if (Object.is(a, b)) return 0;

    if (a === null) return -1;
    if (b === null) return 1;

    const typeA = typeof a;
    const typeB = typeof b;

    if (typeA !== typeB) return typeA < typeB ? -1 : 1;

    if (typeA === 'string' || typeA === 'number' || typeA === 'bigint' || typeA === 'boolean') {
      return a! < b! ? -1 : 1;
    }

    if (typeA === 'symbol') {
      return String(a) < String(b) ? -1 : 1;
    }

    if (typeA === 'undefined') return 0;

    if (typeA === 'function') {
      return String(a) < String(b) ? -1 : 1;
    }

    return compareObjects(a as object, b as object);
  }

  function compareNullable(l?: null | undefined, r?: unknown) {
    if (l === r) return 0;
    if (l === null) {
      return r === undefined ? 1 : -1;
    }
    if (r === null) {
      return l === undefined ? -1 : 1;
    }
    return l === undefined ? -1 : 1;
  }

  function compareFunctions(
    a: TMacro,
    b: TMacro,
    options: IFunctionComparatorOptions = {},
  ): number {
    if (a === b) return 0;

    const { compareName = true, compareLength = true, compareSource = true } = options;

    // Function kind.
    const kindA = getFunctionKind(a);
    const kindB = getFunctionKind(b);

    let result = compareStrings(kindA, kindB);
    if (result !== 0) return result;

    // Function name.
    if (compareName) {
      result = compareStrings(a.name, b.name);
      if (result !== 0) return result;
    }

    // Declared parameter count.
    if (compareLength) {
      result = compareNumbers(a.length, b.length);
      if (result !== 0) return result;
    }

    // Function source representation.
    if (compareSource) {
      result = compareStrings(
        Function.prototype.toString.call(a),
        Function.prototype.toString.call(b),
      );

      if (result !== 0) return result;
    }

    return 0;
  }

  function compareStrings(a: string, b: string): number {
    return a < b ? -1 : a > b ? 1 : 0;
  }

  function compareNumbers(a: number, b: number): number {
    return a < b ? -1 : a > b ? 1 : 0;
  }

  function compareBoolean(a: boolean, b: boolean): number {
    return a < b ? -1 : a > b ? 1 : 0;
  }

  function getFunctionKind(fn: TMacro): string {
    const tag = Object.prototype.toString.call(fn);

    switch (tag) {
      case '[object AsyncFunction]':
        return 'async';

      case '[object GeneratorFunction]':
        return 'generator';

      case '[object AsyncGeneratorFunction]':
        return 'async-generator';

      default:
        return 'function';
    }
  }

  switch (type) {
    case 'undefined':
      return compareNullable as TDefaultSorter<'undefined'> as TDefaultSorter<T>;
    case 'boolean':
      return compareBoolean as TDefaultSorter<'boolean'> as TDefaultSorter<T>;
    case 'number':
      return compareNumbers as TDefaultSorter<'number'> as TDefaultSorter<T>;
    case 'string':
      return ((l: string, r: string) => {
        return l.localeCompare(r);
      }) as TDefaultSorter<'string'> as TDefaultSorter<T>;
    case 'symbol':
      return ((l: symbol, r: symbol) => {
        return !l.description
          ? -1
          : !r.description
            ? 1
            : l.description.localeCompare(r.description);
      }) as TDefaultSorter<'symbol'> as TDefaultSorter<T>;
    case 'bigint':
      return ((l: bigint, r: bigint) => {
        return l > r ? 1 : l < r ? -1 : 0;
      }) as TDefaultSorter<'bigint'> as TDefaultSorter<T>;
    case 'function':
      return compareFunctions as TDefaultSorter<'function'> as TDefaultSorter<T>;
    case 'object':
      return compareObjects as TDefaultSorter<'object'> as TDefaultSorter<T>;
  }
}

/**
 * @summary Reverses the order of a given sorter function.
 * @description
 * This utility function takes a sorter function and returns a new sorter, of the same
 * type, function that reverses the order of comparison.
 * @param {TSorter<T>} sorter The sorter function to be reversed.
 * @returns {TSorter<T>} A new sorter function that reverses the order of comparison.
 *
 * @template T The type of the elements being compared by the sorter function.
 */
export function reverseSorter<T>(sorter: TSorter<T>): TSorter<T> {
  return (lhs, rhs) => {
    const compared = sorter(lhs, rhs);
    return compared === 0 ? 0 : compared > 0 ? -1 : 1;
  };
}
/**
 * @summary Picks all fields named by {@linkcode K} found within {@linkcode T}
 * @description
 * This utility function creates a new object by picking all properties from the
 * input object that are specified in the `keys` array. It returns a new object
 * containing only the picked properties, while preserving their types. If a specified
 * key does not exist in the input object, it will be ignored. Also, if the `value` is
 * not an object, it is immediately returned as-is.
 * @param {T} value The input object from which to pick properties.
 * @param {K} keys Variable arguments representing the property names to be picked from
 * the input object.
 * @returns {Pick<T, TItemOf<K>>} A new object containing only the picked properties from the input object.
 *
 * @template T The type of the input object.
 * @template K An array of property names to be picked from the input object.
 */
export function pick<T, K extends TArray<keyof T>>(
  value: T,
  ...keys: K
): TSimplify<Pick<T, TItemOf<K>>> {
  if (!value || typeof value === 'function' || typeof value !== 'object' || Array.isArray(value))
    return value as TSimplify<Pick<T, TItemOf<K>>>;

  const picked = {} as TSimplify<Pick<T, TItemOf<K>>>;
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    (picked as T)[key] = value[key];
  }

  return picked;
}
/**
 * @summary Omits all fields named by {@linkcode K} found within {@linkcode T}
 * @description
 * This utility function creates a new object by omitting all properties from the
 * input object that are specified in the `keys` array. It returns a new object
 * containing only the properties that are not omitted, while preserving their types. If a specified
 * key does not exist in the input object, it will be ignored. Also, if the `value` is
 * not an object, it is immediately returned as-is.
 * @param {T} value The input object from which to omit properties.
 * @param {K} keys Variable arguments representing the property names to be omitted from
 * the input object.
 * @returns {Omit<T, TItemOf<K>>} A new object containing only the properties that
 * are not omitted from the input object.
 */
export function omit<T, K extends TArray<keyof T>>(
  value: T,
  ...keys: K
): TSimplify<Omit<T, TItemOf<K>>> {
  if (!value || typeof value === 'function' || typeof value !== 'object' || Array.isArray(value))
    return value as TSimplify<Omit<T, TItemOf<K>>>;

  const result = {} as TSimplify<Omit<T, TItemOf<K>>>;
  const keysInValue = Reflect.ownKeys(value) as (keyof T)[];
  for (let i = 0; i < keysInValue.length; i++) {
    const keyInValue = keysInValue[i];

    if (keys.includes(keyInValue)) continue;

    (result as T)[keyInValue] = value[keyInValue];
  }

  return result;
}
/**
 * @summary Strips fields matching the `match` value from an object.
 * @description
 * Removes all fields whose value(s) matches `match` from the input
 * object
 *
 * @example
 * const obj = { a: 1, b: null, c: 3, d: null };
 * const stripped = stripFieldsMatching(obj, null);
 * // Result: { a: 1, c: 3 }
 * @example
 * const obj2 = { a: 1, b: null, c: 3, d: null } as const;
 * const stripped = stripFieldsMatching(obj, 3 as const);
 * // Result: { a: 1, b: null, d: null }
 *
 * @template T the type of the input object
 * @template TMatch the type of the match
 *
 * @param {T} obj The object to strip fields from
 * @param {TMatch} match The value to match against for stripping fields
 * @returns {Omit<T, keyof TTypedPart<T, TMatch>>} The stripped object
 */
export function stripFieldsMatching<const T extends object = TStringRecord, const TMatch = unknown>(
  obj: T,
  match: TMatch,
): TSimplify<Omit<T, keyof TTypedPart<T, TMatch>>> {
  const keys = Reflect.ownKeys(obj) as (keyof T)[];
  const result = {} as T;
  for (const key of keys) {
    const value = obj[key];
    if (value !== match) {
      result[key] = value;
    }
  }
  return result as unknown as TSimplify<Omit<T, keyof TTypedPart<T, TMatch>>>;
}
/**
 * @summary Strips fields matching any of the `matches` values from an object.
 * @description
 * Removes all fields whose value(s) matches any of the values in `matches` from the input
 * object
 *
 * @example
 * const obj = { a: 1, b: null, c: 3, d: null } as const;
 * const stripped = stripFieldsMatchingMulti(obj, null, 3 as const);
 * // Result: { a: 1 }
 * @param {T} obj The object to strip fields from
 * @param {TMatches} matches Variable arguments representing the values to match
 * against for stripping fields
 * @returns {Omit<T, keyof TTypedPart<T, TItemOf<TMatches>>>} The stripped object
 *
 * @template T the type of the input object
 * @template TMatches an array of values to match against for stripping fields
 */
export function stripFieldsMatchingMulti<
  const T extends object = TStringRecord,
  const TMatches extends unknown[] = [], // ReadonlyArray<Readonly<unknown>> = []
>(obj: T, ...matches: TMatches): TSimplify<Omit<T, keyof TTypedPart<T, TItemOf<TMatches>>>> {
  const keys = Reflect.ownKeys(obj) as (keyof T)[];
  const result = {} as T;
  for (const key of keys) {
    const value = obj[key];
    if (matches.includes(value)) continue;
    result[key] = value;
  }
  return result as unknown as TSimplify<Omit<T, keyof TTypedPart<T, TItemOf<TMatches>>>>;
}

/**
 * @summary Ensures that all properties defined in the schema are present in the value object.
 * @description
 * This utility function takes an object and a schema, and ensures that all properties
 * defined in the schema are present in the value object. If a property is missing in the
 * value object, it will be added with a default value based on the schema. The function
 * returns a new object that includes all required properties.
 *
 * @template T The type of the input object.
 * @param {T} value The input object to be validated and potentially modified.
 * @param {Record<keyof T, TType>} schema The schema defining the required properties and
 * their types.
 * @returns {TRequireProps<T, keyof T>} A new object that includes all required properties
 * from the schema, with default values for any missing properties.
 *
 * @example
 * const schema = { name: 'string', age: 'number' };
 * const value = { name: 'Alice' };
 * const result = requireProps(value, schema);
 * // Result: { name: 'Alice', age: 0 } (assuming default value for 'number' is 0)
 *
 * @example
 * const schema = { name: 'string', age: 'number' };
 * const value = { name: 'Bob', age: 25 };
 * const result = requireProps(value, schema);
 * // Result: { name: 'Bob', age: 25 } (no changes, as all required properties are present)
 *
 * @template T The type of the input object.
 */
export function requireProps<T>(
  value: T,
  schema: Record<keyof T, TType>,
): TRequireProps<T, keyof T> {
  if (!value || typeof value !== 'object') return value as TRequireProps<T, keyof T>;

  const requiredKeys = Object.keys(schema) as (keyof T)[];

  for (let i = 0; i < requiredKeys.length; i++) {
    const key = requiredKeys[i];
    (value as Record<keyof T, T[keyof T]>)[key] =
      value[key] ?? (defaultValue(schema[key]) as T[keyof T]);
  }

  return value as TRequireProps<T, keyof T>;
}

/**
 * @summary Converts a promise into a tuple-based outcome while capturing explicitly recognized rejection values.
 *
 * @description
 * Awaits the supplied promise and transforms its fulfillment or recognized
 * rejection into an immutable tuple-based outcome.
 *
 * The function provides an alternative to conventional promise rejection
 * handling by allowing callers to inspect successful results and recognized
 * errors through a common resolved-value structure.
 *
 * **Resolution behavior:**
 *
 * 1. If the supplied promise fulfills, its resolved value is returned in a
 *    two-element success tuple:
 *    `readonly [undefined, TResult]`.
 *
 * 2. If the promise rejects, the rejection value is compared against the
 *    supplied `errorsToHandle` references.
 *
 * 3. If a matching error is found, the rejection value is returned in a
 *    single-element error tuple:
 *    `readonly [TResolveInstance<TItemOf<TErrors>>]`.
 *
 * 4. If no matching error is found, the original rejection value is rethrown,
 *    preserving the promise's rejection behavior.
 *
 * Both successful and handled-error tuples are frozen using `Object.freeze`,
 * preventing their elements from being reassigned or their structure from
 * being modified at runtime.
 *
 * **Error matching:**
 *
 * The implementation first compares the JavaScript `typeof` results of the
 * rejection value and each supplied error reference.
 *
 * If their types match, it then attempts one of two matching strategies:
 *
 * - Constructor-based matching: checks whether the supplied reference is a
 *   function and whether the rejection value is an `instanceof` it. This
 *   includes the built-in errors (`Error`, `TypeError`), which are not class
 *   syntax.
 * - Value-based matching: compares the rejection value and supplied
 *   reference using `defaultSorter`, accepting the match when the comparator
 *   returns `0`.
 *
 * The value-based strategy delegates equality semantics to `defaultSorter`.
 *
 * **Important implementation detail:**
 *
 * The initial `typeof` comparison also applies before constructor-based
 * matching. Consequently, a conventional class-based error constructor
 * (whose `typeof` is `"function"`) will not pass that comparison against
 * its thrown instance (whose `typeof` is generally `"object"`).
 *
 * Therefore, although the type-level declaration supports constructor-based
 * error references, the current runtime implementation does not successfully
 * match ordinary class-based error instances against their constructors.
 *
 * To support that behavior, the `instanceof` check must be performed before
 * the `typeof` equality condition.
 *
 * Unrecognized errors are deliberately rethrown rather than converted into
 * error tuples. As a result, callers should still account for promise
 * rejection when an error falls outside the supplied handling references.
 *
 * @template T
 * The type of the value produced when the supplied promise fulfills.
 *
 * @template TErrors
 * A tuple of error references or values used to identify rejection values
 * that should be converted into handled-error outcomes. Constructor types
 * are represented as their corresponding instance types in the returned
 * outcome. Defaults to an empty tuple (`[]`).
 *
 * @param {Promise<T>} promise
 * The promise whose fulfillment or rejection is to be processed.
 *
 * @param {...TErrors} errorsToHandle
 * A variable number of error references or values to recognize when the
 * supplied promise rejects.
 *
 * Each rejection value is tested against these references using the
 * implementation's constructor-detection and value-comparison logic.
 * Rejections that do not match any supplied reference are rethrown.
 *
 * @returns {TPromiseOutcome<T, TErrors>}
 * A promise resolving to one of the following immutable tuple variants:
 *
 * - `readonly [undefined, T]` when the supplied promise fulfills.
 * - `readonly [TResolveInstance<TItemOf<TErrors>>]` when a rejection
 *   matches one of the supplied error references or values.
 *
 * The returned promise may still reject if the original promise rejects
 * with an unrecognized value or if the error-handling logic itself throws.
 *
 * @example
 * // Basic usage: handling expected domain errors.
 *
 * async function findUser(id: string): Promise<User> {
 *   if (id.length === 0) {
 *     throw "INVALID_USER_ID";
 *   }
 *
 *   return database.users.findById(id);
 * }
 *
 * const [error, user] = await toPromiseOutcome(
 *   findUser("usr_001"),
 *   "INVALID_USER_ID"
 * );
 *
 * if (error !== undefined) {
 *   // Handle the recognized rejection.
 * } else {
 *   // Work with the successfully resolved user.
 * }
 *
 * @example
 * // Functional programming: composing asynchronous operations.
 *
 * async function loadProfile(id: string) {
 *   const [error, user] = await toPromiseOutcome(
 *     findUser(id),
 *     "USER_NOT_FOUND"
 *   );
 *
 *   if (error !== undefined) {
 *     return {
 *       success: false as const,
 *       error
 *     };
 *   }
 *
 *   return {
 *     success: true as const,
 *     data: await getProfile(user.id)
 *   };
 * }
 *
 * @example
 * // Service layer: handling multiple expected rejection values.
 *
 * type RegistrationError =
 *   | "EMAIL_ALREADY_EXISTS"
 *   | "USERNAME_ALREADY_EXISTS"
 *   | "INVALID_REGISTRATION";
 *
 * async function registerUser(input: RegistrationInput) {
 *   return toPromiseOutcome(
 *     registrationService.register(input),
 *     "EMAIL_ALREADY_EXISTS",
 *     "USERNAME_ALREADY_EXISTS",
 *     "INVALID_REGISTRATION"
 *   );
 * }
 *
 * @example
 * // Repository pattern: distinguishing handled and unhandled failures.
 *
 * async function getOrder(id: string) {
 *   return toPromiseOutcome(
 *     orderRepository.findById(id),
 *     "ORDER_NOT_FOUND",
 *     "ORDER_CANCELLED"
 *   );
 * }
 *
 * // Expected rejection values become outcome tuples.
 * // Unexpected rejection values continue to propagate.
 *
 * @example
 * // Immutable outcomes: preventing accidental tuple mutation.
 *
 * const outcome = await toPromiseOutcome(
 *   Promise.resolve({ id: "usr_001" })
 * );
 *
 * Object.isFrozen(outcome); // true
 *
 * @see {@link TPromiseOutcome | TPromiseOutcome}
 * @see {@link TResolveInstance | TResolveInstance}
 * @see {@link TConstructor | TConstructor}
 * @see {@link isConstructible | isConstructible}
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise | JavaScript Promise}
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze | Object.freeze()}
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/catch | Promise.prototype.catch()}
 */
export async function toPromiseOutcome<T, TErrors extends unknown[] = []>(
  promise: Promise<T>,
  ...errorsToHandle: TErrors
): TPromiseOutcome<T, TErrors> {
  function thisError(error: unknown): readonly [TResolveInstance<TItemOf<TErrors>>] {
    if (isNil(errorsToHandle)) {
      return Object.freeze([error as TResolveInstance<TItemOf<TErrors>>] as const);
    }

    for (let i = 0; i < errorsToHandle.length; i++) {
      const errorType = errorsToHandle[i];

      // `instanceof`, not isConstructible: built-in errors (Error, TypeError) are not class syntax.
      if (typeof errorType === 'function' && error instanceof errorType) {
        return Object.freeze([error as TResolveInstance<TItemOf<TErrors>>] as const);
      } else if (typeof error === typeof errorType) {
        if (defaultSorter(typeof error)(error as never, errorType as never) === 0) {
          return Object.freeze([error as TResolveInstance<TItemOf<TErrors>>] as const);
        }
      }
    }
    throw error;
  }
  return await promise.then((data) => Object.freeze([undefined, data] as const)).catch(thisError);
}

/**
 * @summary Freezes a value and every object or array nested in it.
 *
 * @description
 * Walks own properties (including symbol keys) and calls `Object.freeze` on
 * every object it reaches. Already-frozen objects are skipped, which also stops
 * cycles. Primitives are returned unchanged.
 *
 * Used for every snapshot the kernel publishes, so a consumer cannot mutate
 * state it does not own.
 *
 * @example
 * Example 1: Freezing a nested snapshot
 * ```ts
 * const snapshot = deepFreeze({ user: { name: 'ada' } });
 * Object.isFrozen(snapshot.user); // true
 * ```
 *
 * @example
 * Example 2: Primitives pass through
 * ```ts
 * deepFreeze(42); // 42
 * ```
 *
 * @template T The value's type.
 * @param {T} value The value to freeze.
 * @returns {Readonly<T>} The same value, frozen.
 *
 * @public
 */
export function deepFreeze<T>(value: T): Readonly<T> {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Reflect.ownKeys(value))
      deepFreeze((value as Record<PropertyKey, unknown>)[key]);
  }
  return value;
}

/**
 * @summary A cryptographically strong random number in [0, 1).
 * @returns {number} The number.
 * @internal
 */
function secureRandom(): number {
  const value = new Uint32Array(1);
  crypto.getRandomValues(value);
  // Dividing by 2^32 keeps the result strictly below 1.
  return value[0] / 0x1_0000_0000;
}

/**
 * @summary Computes the wait before the next retry.
 *
 * @description
 * Applies the chosen strategy's formula (see the file overview) and caps the
 * result at `maxCapMs`. It never waits: callers schedule the retry.
 *
 * @example
 * Example 1: Exponential growth
 * ```ts
 * computeBackoff({ base: 100, attempts: 1 }); // 200
 * computeBackoff({ base: 100, attempts: 3 }); // 800
 * ```
 *
 * @example
 * Example 2: Linear growth with a cap
 * ```ts
 * computeBackoff({ base: 100, attempts: 50, strategy: 'linear', multiplier: 500, maxCapMs: 5_000 }); // 5000
 * ```
 *
 * @param {IBackoffOptions} options The base wait, the attempt count, the strategy and its parameters.
 * @returns {number} The wait in milliseconds, between 0 and the cap.
 *
 * @public
 */
export function computeBackoff(options: IBackoffOptions): number {
  const { base, attempts, strategy = 'exponential', multiplier = 1.5 } = options;
  const random = options.random ?? secureRandom;
  const maxCapMs = options.maxCapMs ?? Math.max(30_000, base * 100);

  let wait: number;
  switch (strategy) {
    case 'multiplicative-exponential':
      wait = base * Math.pow(multiplier, attempts);
      break;
    case 'linear':
      wait = base + attempts * multiplier;
      break;
    case 'exponential-jitter':
      wait = random() * base * Math.pow(2, attempts);
      break;
    case 'decorrelated-jitter': {
      const previous = options.previousWait || base;
      const upper = Math.max(base, Math.min(maxCapMs, previous * 3));
      wait = base + random() * (upper - base);
      break;
    }
    case 'exponential':
    default:
      wait = base * Math.pow(2, attempts);
  }
  return Math.min(maxCapMs, wait);
}
