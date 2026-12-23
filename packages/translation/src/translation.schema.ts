/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/translation`.
 * @author MathAid
 */
import { isOneOf, ValidationError, isPOJO, isTextDirection } from '@webkrnl/core';

import { DATE_NODE_TYPES, CURRENCY_DISPLAYS } from './translation.const';
import type {
  TDateNodeType,
  TCurrencyDisplay,
  ICompileRequest,
  ILocaleChange,
  IMessageCatalog,
  IMissingKey,
} from './translation.types';

/**
 * @summary Tells whether a value is a date node type ({@linkcode TDateNodeType}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isDateNodeType('date'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isDateNodeType('DATE'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TDateNodeType}.
 * @public
 */
export function isDateNodeType(value: unknown): value is TDateNodeType {
  return isOneOf(DATE_NODE_TYPES, value);
}

/**
 * @summary Tells whether a value is a currency display ({@linkcode TCurrencyDisplay}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isCurrencyDisplay('symbol'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isCurrencyDisplay('SYMBOL'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TCurrencyDisplay}.
 * @public
 */
export function isCurrencyDisplay(value: unknown): value is TCurrencyDisplay {
  return isOneOf(CURRENCY_DISPLAYS, value);
}

/**
 * @summary Tells whether a value is an {@linkcode IMessageCatalog}.
 * @description A catalog comes from the network or from Storage. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isMessageCatalog(createMessageCatalog({ locale: 'fr', messages: { hello: 'Bonjour' } })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isMessageCatalog({ locale: 'fr', namespace: 'common', messages: { hello: 1 } }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IMessageCatalog}.
 * @public
 */
export function isMessageCatalog(value: unknown): value is IMessageCatalog {
  return (
    isPOJO(value) &&
    typeof value.locale === 'string' &&
    value.locale.length > 0 &&
    typeof value.namespace === 'string' &&
    value.namespace.length > 0 &&
    isPOJO(value.messages) &&
    Object.values(value.messages).every((item) => typeof item === 'string') &&
    (value.version === undefined ||
      typeof value.version === 'string' ||
      (typeof value.version === 'number' && Number.isFinite(value.version)))
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IMessageCatalog}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertMessageCatalog(value); // value is now typed as IMessageCatalog
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertMessageCatalog({ locale: 'fr', namespace: 'common', messages: { hello: 1 } }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IMessageCatalog}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IMessageCatalog}.
 * @public
 */
export function assertMessageCatalog(value: unknown): asserts value is IMessageCatalog {
  if (!isMessageCatalog(value)) throw new ValidationError('IMessageCatalog');
}

/**
 * @summary Tells whether a value is an {@linkcode ICompileRequest}.
 * @description Translation sends it to the compile worker. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isCompileRequest(createCompileRequest({ messages: { hello: 'Hello, {name}!' } })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isCompileRequest({ messages: [] }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode ICompileRequest}.
 * @public
 */
export function isCompileRequest(value: unknown): value is ICompileRequest {
  return (
    isPOJO(value) &&
    isPOJO(value.messages) &&
    Object.values(value.messages).every((item) => typeof item === 'string')
  );
}

/**
 * @summary Throws when a value is not an {@linkcode ICompileRequest}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertCompileRequest(value); // value is now typed as ICompileRequest
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertCompileRequest({ messages: [] }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode ICompileRequest}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode ICompileRequest}.
 * @public
 */
export function assertCompileRequest(value: unknown): asserts value is ICompileRequest {
  if (!isCompileRequest(value)) throw new ValidationError('ICompileRequest');
}

/**
 * @summary Tells whether a value is an {@linkcode ILocaleChange}.
 * @description It is the payload of the `translation:locale-changed` broadcast. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isLocaleChange(createLocaleChange({ oldLocale: 'en', newLocale: 'ar', direction: 'rtl' })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isLocaleChange({ oldLocale: 'en', newLocale: 'ar', direction: 'right' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode ILocaleChange}.
 * @public
 */
export function isLocaleChange(value: unknown): value is ILocaleChange {
  return (
    isPOJO(value) &&
    typeof value.oldLocale === 'string' &&
    value.oldLocale.length > 0 &&
    typeof value.newLocale === 'string' &&
    value.newLocale.length > 0 &&
    isTextDirection(value.direction)
  );
}

/**
 * @summary Throws when a value is not an {@linkcode ILocaleChange}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertLocaleChange(value); // value is now typed as ILocaleChange
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertLocaleChange({ oldLocale: 'en', newLocale: 'ar', direction: 'right' }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode ILocaleChange}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode ILocaleChange}.
 * @public
 */
export function assertLocaleChange(value: unknown): asserts value is ILocaleChange {
  if (!isLocaleChange(value)) throw new ValidationError('ILocaleChange');
}

/**
 * @summary Tells whether a value is an {@linkcode IMissingKey}.
 * @description It is the payload of the `translation:missing-key` broadcast. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isMissingKey(createMissingKey({ key: 'cart.title', locale: 'fr' })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isMissingKey({ key: 'cart.title' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IMissingKey}.
 * @public
 */
export function isMissingKey(value: unknown): value is IMissingKey {
  return (
    isPOJO(value) &&
    typeof value.key === 'string' &&
    value.key.length > 0 &&
    typeof value.locale === 'string' &&
    value.locale.length > 0
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IMissingKey}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertMissingKey(value); // value is now typed as IMissingKey
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertMissingKey({ key: 'cart.title' }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IMissingKey}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IMissingKey}.
 * @public
 */
export function assertMissingKey(value: unknown): asserts value is IMissingKey {
  if (!isMissingKey(value)) throw new ValidationError('IMissingKey');
}
