import { CIRCUIT_STATUSES, TEXT_DIRECTIONS } from './shared.const';
import type {
  TArray,
  TCircuitStatus,
  TTextDirection,
  TConstructor,
  TItemOf,
  TNumberRecord,
  TOmitWithDependency,
  TReducer,
  TRequireWithDependency,
  TStringRecord,
  TSymbolRecord,
} from './shared.types';
import { defaultSorter } from './shared.utils';

/**
 * @summary Checks if a value is a plain (old) JavaScript object (POJO).
 * @param {unknown} value The input value to be checked.
 * @returns {boolean} `true` if the value is a plain JavaScript object, `false` otherwise.
 */
export function isPOJO(value: unknown): value is Record<PropertyKey, unknown> {
  if (value === null || typeof value !== 'object') {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);

  return prototype === Object.prototype || prototype === null;
}
/** Checks if a value is a record with string keys. */
function isStringKeys(value: Record<PropertyKey, unknown>): value is TStringRecord {
  return Reflect.ownKeys(value).every((key) => typeof key === 'string');
}
/** Checks if a value is a record with symbol keys. */
function isSymbolKeys(value: Record<PropertyKey, unknown>): value is TSymbolRecord {
  return Reflect.ownKeys(value).every((key) => typeof key === 'symbol');
}
/** Checks if a value is a record with string keys. */
function isNumberKeys(value: Record<PropertyKey, unknown>): value is TNumberRecord {
  return Reflect.ownKeys(value).every((key) => {
    if (typeof key !== 'string') return false;
    if (key.trim() === '') return false;
    const numericKey = Number(key);
    return Number.isFinite(numericKey) && String(numericKey) === key;
  });
}
/**
 * @summary Checks if a value is an indexable record (object with string, number, or symbol keys).
 * @description
 * This utility function checks if a given value is an indexable record, which means it is
 * an object that can be indexed using string, number, or symbol keys. It returns `true`
 * if the value is a non-null object and either a plain JavaScript object (POJO) or has a
 * null prototype. Otherwise, it returns `false`.
 * @param {unknown} value The input value to be checked.
 * @returns {value is Record<PropertyKey, unknown>} `true` if the value is an indexable record,
 * `false` otherwise.
 */
export function isIndexableRecord(value: unknown): value is Record<PropertyKey, unknown> {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    (isPOJO(value) || Object.getPrototypeOf(value) === null)
  );
}
/**
 * @summary Tells if a value is `null` or `undefined`.
 * @description Other falsy values (`0`, `false`, `''`, `NaN`) are not nil.
 * This is the one `isNil` of the project: other packages import it from
 * `@webkrnl/core`.
 *
 * @example
 * Example 1: A missing segment
 * ```ts
 * isNil(segments.domain); // true when the domain is not set
 * ```
 *
 * @example
 * Example 2: A zero is not nil
 * ```ts
 * isNil(0); // false
 * ```
 *
 * @param {unknown} value Any value.
 * @returns {value is null | undefined} `true` for `null` and `undefined`.
 *
 * @public
 */
export function isNil(value: unknown): value is null | undefined {
  return value === undefined || value === null;
}
/**
 * @summary Checks if a value is `undefined`.
 * @description
 * This utility function checks if a given value is strictly equal to `undefined`. It returns
 * `true` if the value is `undefined`, and `false` otherwise. Note that this function will
 * return `false` for other falsy values like `null`, `0`, `false`, or `''`.
 * @param {*} value The input value to be checked.
 * @returns {value is undefined} `true` if the value is `undefined`, `false` otherwise.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function isUndefined(value: any): value is undefined {
  return value === undefined;
}
/**
 * @summary Checks if a value is a record with number keys.
 * @param {unknown} value The input value to be checked.
 * @returns {value is TNumberRecord} `true` if the value is a record with number keys, `false` otherwise.
 */
export function isNumberRecord(value: unknown): value is TNumberRecord {
  return isIndexableRecord(value) && isNumberKeys(value);
}
/**
 * @summary Checks if a value is a record with symbol keys.
 * @param {unknown} value The input value to be checked.
 * @returns {value is TNumberRecord} `true` if the value is a record with symbol keys, `false` otherwise.
 */
export function isSymbolRecord(value: unknown): value is TSymbolRecord {
  return isIndexableRecord(value) && isSymbolKeys(value);
}
/**
 * @summary Checks if a value is a record with string keys.
 * @param {unknown} value The input value to be checked.
 * @returns {value is TNumberRecord} `true` if the value is a record with string keys, `false` otherwise.
 */
export function isStringRecord(value: unknown): value is TStringRecord {
  return isIndexableRecord(value) && isStringKeys(value);
}
/**
 * Compares the properties specified at `keys` for both values and returns true if their
 * values all match
 * @param lhs The left-hand-side of the comparison
 * @param rhs The right-hand-side of the comparison
 * @param keys An optional list of property names pointing to specific properties to compare.
 * The default is the keys of `lhs`
 * @returns Returns `true` if all the properties specified in `keys` are also present and have the same values
 */
export function equalsAllProps<const T extends object, TKeys extends TArray<keyof T>>(
  lhs: T,
  rhs: object,
  ...keys: TKeys
): rhs is Record<TItemOf<TKeys>, unknown> & typeof rhs {
  if (keys.length === 0) {
    keys = Object.keys(lhs) as TKeys;
  }
  return keys.every((k) => {
    if (!(k in rhs)) return false;
    const l = lhs[k];
    const r = (rhs as T)[k];
    try {
      const compare = defaultSorter(typeof l);
      return compare(l as never, r as never) === 0;
    } catch {
      return false;
    }
  });
}
/**
 * @summary Checks if all the specified keys are the only defined values in the given object
 * @description A check that returns whether or not the only defined values in the input
 * object are the **exact** field names specified in `keys`
 *
 * @example
 * ```ts
 * type User = { name: string; age?: number; admin?: boolean; email?: string; };
 *
 * let user: User = { name: 'David', age: 10 };
 * console.log(onlyIncludes(user, 'name', 'age')); // true
 * console.log(onlyIncludes(user, 'name')); // false
 * console.log(onlyIncludes(user)); // false
 *
 * user = { name: 'David', age: 10, admin: false };
 * console.log(onlyIncludes(user, 'name', 'age')); // false
 * console.log(onlyIncludes(user, 'name', 'age', 'admin')); // true
 * console.log(onlyIncludes(user, 'name', 'email')); // false
 * ```
 * @template T the type of input object
 *
 * @param obj the object to be checked
 * @param keys the names of the field to be checked
 * @returns a boolean representing the check
 */
export function onlyIncludes<T extends object, TKeys extends TArray<keyof T>>(
  obj: T,
  ...keys: TKeys
): boolean {
  if (keys.length === 0) return false;
  const excludedKeys = (Reflect.ownKeys(obj) as (keyof T)[]).filter((k) => !keys.includes(k));
  const keysDefined = keys.every((k) => !isUndefined(obj[k]));
  const anyExcludedKeyDefined = excludedKeys.some((k) => !isUndefined(obj[k]));
  return keysDefined && !anyExcludedKeyDefined;
}

/**
 * Validates that a `targetValue` is defined only if at least one specified dependency
 * property is also defined.
 *
 * This utility enforces an OR condition where a `targetValue`'s presence requires
 * the presence of at least one dependency field. It is commonly used for form
 * validation logic where providing one field necessitates providing at least one
 * complementary field from a set of options.
 *
 * **Logic Flow:**
 * 1. If the `targetValue` is undefined, validation passes immediately (returns `true`).
 * 2. If the `targetValue` is defined, the function checks if **at least one** property
 *    in `dependencies` is also defined.
 *
 * **OR Condition:** `dependency1 OR dependency2 OR ... dependencyN`
 *
 * @template T An object type extending the base `object`.
 * @template TKeys the dependencies which are property names of `T`
 *
 * @param {T} object The source object containing the data to be validated.
 * @param {T[TItemOf<TKeys>]} targetValue The target property whose definition triggers
 * dependency validation.
 * @param {TKeys} dependencies Variable length arguments of property keys
 * where at least **one** must be defined when the `targetValue` is defined.
 *
 * @returns {boolean} `true` if the `targetValue` is undefined OR if at least
 * one dependency property is defined; `false` if the `targetValue` is defined but
 * all dependency properties are missing.
 *
 * @template T The type of input value. Expected to be an object
 * @template TKeys An array of property names to be checked for dependencies
 */
export function requireAny<T extends object, TKeys extends TArray<keyof T>>(
  object: T,
  targetValue: unknown,
  ...dependencies: TKeys
): boolean {
  if (targetValue === undefined) return true;

  // Check if at least one property is defined (OR condition)
  return dependencies.some((prop) => !isUndefined(object[prop]));
}
/**
 * Validates that a `targetValue` is defined only if exactly one specified dependency
 * property is also defined.
 *
 * This utility enforces an XOR condition where a `targetValue`'s presence requires
 * the presence of exactly one dependency field. It is commonly used for form
 * validation logic where providing one field necessitates providing exactly one
 * mutually exclusive complementary field.
 *
 * **Logic Flow:**
 * 1. If the `targetValue` is undefined, validation passes immediately (returns `true`).
 * 2. If the `targetValue` is defined, the function checks if **exactly one** property
 *    in `dependencies` is also defined.
 *
 * **XOR Condition:** `dependency1 XOR dependency2 XOR ... dependencyN`
 *
 * @template T An object type extending the base `object`.
 * @template TKeys the dependencies which are property names of `T`
 *
 * @param {T} object The source object containing the data to be validated.
 * @param {T[TItemOf<TKeys>]} targetValue The target property whose definition triggers
 * dependency validation.
 * @param {TKeys} dependencies An array of property keys where exactly
 * **one** must be defined when the `targetValue` is defined.
 *
 * @returns {boolean} `true` if the `targetValue` is undefined OR if exactly
 * one dependency property is defined; `false` if the `targetValue` is defined but
 * zero or multiple dependency properties are defined.
 *
 * @template T The type of input value. Expected to be an object
 * @template TKeys An array of property names to be checked for dependencies
 */
export function requireExactlyOne<T extends object, TKeys extends TArray<keyof T>>(
  object: T,
  targetValue: unknown,
  ...dependencies: TKeys
): boolean {
  if (targetValue === undefined) return true;

  const countDefined: TReducer<keyof T, number> = (count, prop, _i, _a) =>
    count + (!isUndefined(object[prop]) ? 1 : 0);

  // Count how many properties are defined (XOR condition)
  const definedCount = (dependencies as (keyof T)[]).reduce(countDefined, 0);

  return definedCount === 1;
}
/**
 * Validates that a `targetValue` is defined only if it is NOT the case that all
 * specified dependency properties are also defined.
 *
 * This utility enforces a NAND condition where a `targetValue`'s presence prevents
 * the simultaneous presence of all dependency fields. It is commonly used for form
 * validation logic where providing one field restricts providing a complete set
 * of complementary fields.
 *
 * **Logic Flow:**
 * 1. If the `targetValue` is undefined, validation passes immediately (returns `true`).
 * 2. If the `targetValue` is defined, the function checks that NOT all properties
 *    in `dependencies` are also defined.
 *
 * **NAND Condition:** `NOT (dependency1 AND dependency2 AND ... dependencyN)`
 *
 * @template T An object type extending the base `object`.
 * @template TKeys the dependencies which are property names of `T`
 *
 * @param {T} object The source object containing the data to be validated.
 * @param {T[TItemOf<TKeys>]} targetValue The target property whose definition triggers
 * dependency validation.
 * @param {TKeys} dependencies An array of property keys that must NOT
 * **all** be defined when the `targetValue` is defined.
 *
 * @returns {boolean} `true` if the `targetValue` is undefined OR if not all
 * dependency properties are defined; `false` if the `targetValue` is defined and
 * all dependency properties are also defined.
 *
 * @template T The type of input value. Expected to be an object
 * @template TKeys An array of property names to be checked for dependencies
 */
export function requireNotAll<T extends object, TKeys extends TArray<keyof T>>(
  object: T,
  targetValue: unknown,
  ...dependencies: TKeys
): boolean {
  if (targetValue === undefined) return true;

  // Check if NOT all properties are defined (NAND condition)
  return !dependencies.every((prop) => !isUndefined(object[prop]));
}
/**
 * Validates that a `targetValue` is defined only if none of the specified
 * dependency properties are also defined.
 *
 * This utility enforces a NOR condition where a `targetValue`'s presence excludes
 * all dependency fields. It is commonly used for form validation logic where
 * providing one field means none of the complementary fields can be provided.
 *
 * **Logic Flow:**
 * 1. If the `targetValue` is undefined, validation passes immediately (returns `true`).
 * 2. If the `targetValue` is defined, the function checks that none of the properties
 *    in `dependencies` are also defined.
 *
 * **NOR Condition:** `NOT (dependency1 OR dependency2 OR ... dependencyN)`
 *
 * @template T An object type extending the base `object`.
 * @template TKeys the dependencies which are property names of `T`
 *
 * @param {T} object The source object containing the data to be validated.
 * @param {T[TItemOf<TKeys>]} targetValue The target property whose definition triggers
 * dependency validation.
 * @param {TKeys} dependencies An array of property keys that must NOT
 * be defined when the `targetValue` is defined.
 *
 * @returns {boolean} `true` if the `targetValue` is undefined OR if none
 * of the dependency properties are defined; `false` if the `targetValue` is defined
 * and at least one dependency property is also defined.
 *
 * @template T The type of input value. Expected to be an object
 * @template TKeys An array of property names to be checked for dependencies
 */
export function requireNone<T extends object, TKeys extends TArray<keyof T>>(
  object: T,
  targetValue: unknown,
  ...dependencies: TKeys
): boolean {
  if (targetValue === undefined) return true;

  // Check if none of the properties are defined (NOR condition)
  return !dependencies.some((prop) => !isUndefined(object[prop]));
}
/**
 * @summary Validates that a `targetKey` is defined only if none of the specified dependency
 * properties are also defined.
 * @description
 * This utility enforces a NOR condition where a `targetKey`'s presence excludes
 * all dependency fields. It is commonly used for form validation logic where
 * providing one field means none of the complementary fields can be provided.
 * @param {T} object The source object containing the data to be validated.
 * @param {keyof T} targetKey The target property whose definition triggers dependency
 * validation.
 * @param {TKeys} dependencies An array of property keys that must NOT be defined
 * when the `targetKey` is defined.
 * @returns {boolean} `true` if the `targetKey` is undefined OR if none of the
 * dependency properties are defined; `false` if the `targetKey` is defined and
 * at least one dependency property is also defined.
 *
 * @template T An object type extending the base `object`.
 * @template TKeys the dependencies which are property names of `T`
 */
export function omitAllDeps<T extends object, TKeys extends TArray<keyof T>>(
  object: T | unknown,
  targetKey: keyof T,
  ...dependencies: TKeys
): object is TOmitWithDependency<T, typeof targetKey, TItemOf<TKeys>> {
  return requireNone(object as T, (object as T)[targetKey], ...(dependencies as never));
}
/**
 * Validates that a `targetValue` is defined only if all specified dependency
 * properties are also defined.
 *
 * This utility enforces an AND condition where a `targetValue`'s presence requires
 * the simultaneous presence of all dependency fields. It is commonly used for form
 * validation logic where providing one field necessitates providing a complete set
 * of complementary fields.
 *
 * **Logic Flow:**
 * 1. If the `targetValue` is undefined, validation passes immediately (returns `true`).
 * 2. If the `targetValue` is defined, the function checks if **all** properties
 *    in `dependencies` are also defined.
 *
 * **AND Condition:** `dependency1 AND dependency2 AND ... dependencyN`
 *
 * @template T An object type extending the base `object`.
 * @template TKeys the dependencies which are property names of `T`
 *
 * @param {T} object The source object containing the data to be validated.
 * @param {T[keyof T]} targetValue The target property whose definition triggers
 * dependency validation.
 * @param {TKeys} dependencies An array of property keys that must **all**
 * be defined when the `targetValue` is defined.
 *
 * @returns {boolean} `true` if the `targetValue` is undefined OR if all
 * dependency properties are defined; `false` if the `targetValue` is defined but
 * any dependency property is missing.
 *
 * @template T The type of input value. Expected to be an object
 * @template TKeys An array of property names to be checked for dependencies
 */
export function requireAll<T extends object, TKeys extends TArray<keyof T>>(
  object: T,
  targetValue: unknown,
  ...dependencies: TKeys
): boolean {
  if (targetValue === undefined) return true;

  // Check if all "trigger" properties are defined
  return dependencies.every((prop) => !isUndefined(object[prop]));
}
/**
 * @summary Validates that a `targetKey` is defined only if all specified dependency
 * properties are also defined.
 * @description
 * This utility enforces an AND condition where a `targetKey`'s presence requires
 * the simultaneous presence of all dependency fields. It is commonly used for form
 * validation logic where providing one field necessitates providing a complete set
 * @param {T} object The source object containing the data to be validated.
 * @param {keyof T} targetKey A property key whose definition triggers dependency validation.
 * @param {TKeys} dependencies Variable length arguments of property keys that must
 * **all** be defined when the `targetKey` is defined.
 * @returns {object is TRequireWithDependency<T, typeof targetKey, TItemOf<TKeys>>} `true`
 * if the `targetKey` is undefined OR if all dependency properties are defined; `false` if
 * the `targetKey` is defined but
 *
 * @template T An object type extending the base `object`.
 * @template TKeys the dependencies which are property names of `T`
 */
export function requireAllDeps<T extends object, TKeys extends TArray<keyof T>>(
  object: T | unknown,
  targetKey: keyof T,
  ...dependencies: TKeys
): object is TRequireWithDependency<T, typeof targetKey, TItemOf<TKeys>> {
  return requireAll(object as T, (object as T)[targetKey], ...(dependencies as never));
}

/**
 * Returns true if for each pair of keys, either both keys are defined in the
 * object or neither is defined.
 *
 * @template T The type of the object's keys
 * @param object the object to check
 * @param pairs the pairs of keys to check
 * @returns `true` if all key pairs are consistently defined, `false` otherwise
 */
export function validateDependency<T extends TStringRecord>(
  object: object,
  ...pairs: TArray<[keyof T, keyof T]>
): object is T {
  for (let i = 0; i < pairs.length; i++) {
    const [keyA, keyB] = pairs[i];
    const isKeyADefined = !isNil((object as T)[keyA]);
    const isKeyBDefined = !isNil((object as T)[keyB]);
    if (isKeyADefined !== isKeyBDefined) {
      return false;
    }
  }
  return true;
}
/**
 * Checks if an object has any extraneous fields not included in the allowed fields.
 * @param object The object to check
 * @param allowedFields The fields that are allowed in the object
 * @returns `true` if there are extraneous fields, `false` otherwise
 */
export function hasExtraneousFields<T extends TStringRecord>(
  object: object,
  ...allowedFields: TArray<keyof T>
): object is T {
  for (const key in object) {
    if (!allowedFields.includes(key as keyof T)) {
      return true;
    }
  }
  return false;
}

/**
 * @summary Determines whether a value is an ES class constructor.
 *
 * @description
 * Performs a runtime check to determine whether the supplied value is a
 * function whose source representation identifies it as an ES class
 * declaration or expression.
 *
 * The check consists of three conditions:
 *
 * 1. The supplied value must have the JavaScript `function` type.
 * 2. The value must expose a truthy `prototype` property.
 * 3. Its source representation, obtained through
 *    `Function.prototype.toString`, must begin with the `class` keyword
 *    followed by whitespace.
 *
 * The function is intended for distinguishing ES class references from
 * ordinary functions and other values when working with constructor-oriented
 * abstractions.
 *
 * The use of `Function.prototype.toString.call` avoids relying on a potentially
 * overridden `toString` property on the supplied value.
 *
 * **Important limitations:**
 *
 * - This identifies class syntax rather than proving that a constructor can
 *   be successfully instantiated.
 * - It does not verify constructor accessibility, argument requirements,
 *   initialization behavior, or whether construction will throw.
 * - It does not recognize traditional constructor functions, even when they
 *   can be invoked with `new`.
 * - It does not recognize bound class constructors because their string
 *   representation does not retain the original class declaration.
 * - The generic `TInstance` is a compile-time assertion and cannot be
 *   inferred or verified from the runtime value.
 *
 * @template TInstance
 * The expected instance type associated with the constructor. Defaults to
 * `unknown`. This parameter affects the returned type guard only and does
 * not participate in runtime validation.
 *
 * @param {unknown} value
 * The value to inspect. Accepts any input because the function performs
 * its own runtime type checks.
 *
 * @returns {value is TConstructor<TInstance>}
 * `true` if the value satisfies the function's ES class detection criteria;
 * otherwise, `false`.
 *
 * @example
 * // Runtime type narrowing.
 *
 * class User {}
 *
 * function inspect(value: unknown): void {
 *   if (isConstructible<User>(value)) {
 *     // value is narrowed to TConstructor<User>.
 *     console.log(value.name);
 *   }
 * }
 *
 * inspect(User);
 *
 * @example
 * // Factory registration: rejecting non-class references.
 *
 * class Database {}
 *
 * function registerFactory(value: unknown): void {
 *   if (!isConstructible<Database>(value)) {
 *     throw new TypeError("Expected an ES class constructor.");
 *   }
 *
 *   // The value is now recognized as a class reference.
 *   // Additional validation may be necessary before instantiation.
 * }
 *
 * registerFactory(Database);
 *
 * @example
 * // Plugin architecture: validating class-based extensions.
 *
 * abstract class Plugin {
 *   abstract initialize(): void;
 * }
 *
 * class AuthenticationPlugin extends Plugin {
 *   initialize(): void {}
 * }
 *
 * function discoverPlugin(candidate: unknown): boolean {
 *   return isConstructible<Plugin>(candidate);
 * }
 *
 * discoverPlugin(AuthenticationPlugin);
 *
 * @example
 * // Demonstrating the distinction between class syntax
 * // and traditional constructor functions.
 *
 * class ModernUser {}
 *
 * function LegacyUser() {}
 *
 * isConstructible(ModernUser); // true
 * isConstructible(LegacyUser); // false
 *
 * @see {@link TConstructor | TConstructor}
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/toString | Function.prototype.toString()}
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/typeof | typeof operator}
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes | JavaScript Classes}
 */
export function isConstructible<TInstance = unknown>(
  value: unknown,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): value is TConstructor<TInstance, any[]> {
  return (
    typeof value === 'function' &&
    !!value.prototype &&
    /^class\s/.test(Function.prototype.toString.call(value))
  );
}

/**
 * @summary Tells whether a value is one of the values of a tuple.
 * @description The test uses `Array.prototype.includes`, so it compares with
 * `SameValueZero`. The type of the value narrows to the union of the tuple.
 * @example
 * Example 1: A known value
 * ```ts
 * isOneOf(['a', 'b'] as const, 'a'); // true
 * ```
 * @example
 * Example 2: An unknown value
 * ```ts
 * isOneOf(['a', 'b'] as const, 'c'); // false
 * ```
 * @param {readonly unknown[]} values The allowed values.
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is in `values`.
 * @public
 */
export function isOneOf<const T extends readonly unknown[]>(
  values: T,
  value: unknown,
): value is T[number] {
  return values.includes(value);
}

/**
 * @summary Tells whether a value is a circuit status ({@linkcode TCircuitStatus}).
 * @example
 * Example 1: A status
 * ```ts
 * isCircuitStatus('half-open'); // true
 * ```
 * @example
 * Example 2: The upper-case spelling is not a status
 * ```ts
 * isCircuitStatus('OPEN'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TCircuitStatus}.
 * @public
 */
export function isCircuitStatus(value: unknown): value is TCircuitStatus {
  return isOneOf(CIRCUIT_STATUSES, value);
}

/**
 * @summary Tells whether a value is a text direction ({@linkcode TTextDirection}).
 * @example
 * Example 1: A direction
 * ```ts
 * isTextDirection('rtl'); // true
 * ```
 * @example
 * Example 2: The upper-case spelling is not a direction
 * ```ts
 * isTextDirection('LTR'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TTextDirection}.
 * @public
 */
export function isTextDirection(value: unknown): value is TTextDirection {
  return isOneOf(TEXT_DIRECTIONS, value);
}
