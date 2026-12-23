/**
 * @fileoverview
 * @summary The constructors of `@webkrnl/translation`.
 * @author MathAid
 */

import {
  assertCompileRequest,
  assertLocaleChange,
  assertMessageCatalog,
  assertMissingKey,
} from './translation.schema';
import type {
  ICompileRequest,
  ILocaleChange,
  IMessageCatalog,
  IMissingKey,
} from './translation.types';

/**
 * @summary Creates an {@linkcode IMessageCatalog} and checks it.
 * @description A catalog comes from the network or from Storage. The keys that are not given get their defaults (`namespace` 'common'). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createMessageCatalog({ locale: 'fr', messages: { hello: 'Bonjour' } });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createMessageCatalog({ locale: 'fr', namespace: 'common', messages: { hello: 1 } } as never); // throws ValidationError
 * ```
 * @param {Omit<IMessageCatalog, 'namespace'> & Partial<Pick<IMessageCatalog, 'namespace'>>} fields The keys of the value.
 * @returns {IMessageCatalog} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createMessageCatalog(
  fields: Omit<IMessageCatalog, 'namespace'> & Partial<Pick<IMessageCatalog, 'namespace'>>,
): IMessageCatalog {
  const value = { namespace: 'common', ...fields };
  assertMessageCatalog(value);
  return value as IMessageCatalog;
}

/**
 * @summary Creates an {@linkcode ICompileRequest} and checks it.
 * @description Translation sends it to the compile worker. The keys that are not given get their defaults (none). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createCompileRequest({ messages: { hello: 'Hello, {name}!' } });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createCompileRequest({ messages: [] } as never); // throws ValidationError
 * ```
 * @param {ICompileRequest} fields The keys of the value.
 * @returns {ICompileRequest} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createCompileRequest(fields: ICompileRequest): ICompileRequest {
  const value = { ...fields };
  assertCompileRequest(value);
  return value as ICompileRequest;
}

/**
 * @summary Creates an {@linkcode ILocaleChange} and checks it.
 * @description It is the payload of the `translation:locale-changed` broadcast. The keys that are not given get their defaults (none). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createLocaleChange({ oldLocale: 'en', newLocale: 'ar', direction: 'rtl' });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createLocaleChange({ oldLocale: 'en', newLocale: 'ar', direction: 'right' } as never); // throws ValidationError
 * ```
 * @param {ILocaleChange} fields The keys of the value.
 * @returns {ILocaleChange} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createLocaleChange(fields: ILocaleChange): ILocaleChange {
  const value = { ...fields };
  assertLocaleChange(value);
  return value as ILocaleChange;
}

/**
 * @summary Creates an {@linkcode IMissingKey} and checks it.
 * @description It is the payload of the `translation:missing-key` broadcast. The keys that are not given get their defaults (none). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createMissingKey({ key: 'cart.title', locale: 'fr' });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createMissingKey({ key: 'cart.title' } as never); // throws ValidationError
 * ```
 * @param {IMissingKey} fields The keys of the value.
 * @returns {IMissingKey} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createMissingKey(fields: IMissingKey): IMissingKey {
  const value = { ...fields };
  assertMissingKey(value);
  return value as IMissingKey;
}
