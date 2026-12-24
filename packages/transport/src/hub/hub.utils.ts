/**
 * @fileoverview
 * @summary The constructors of `@webkrnl/transport`.
 * @author MathAid
 */

import { assertWindowCookie } from './hub.schema';
import type { IWindowCookie } from './hub.types';

/**
 * @summary Creates an {@linkcode IWindowCookie} and checks it.
 * @description The Window client keeps it in a cookie of the site, so the tabs of every subdomain read the same window id. The keys that are not given get their defaults (`hub` 'unknown'). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createWindowCookie({ windowId: 'w1', partitionId: 'p1', origin: 'https://shop.example' });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createWindowCookie({ windowId: 'w1', partitionId: 'p1', origin: 'https://shop.example', hub: 'open' } as never); // throws ValidationError
 * ```
 * @param {Omit<IWindowCookie, 'hub'> & Partial<Pick<IWindowCookie, 'hub'>>} fields The keys of the value.
 * @returns {IWindowCookie} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createWindowCookie(
  fields: Omit<IWindowCookie, 'hub'> & Partial<Pick<IWindowCookie, 'hub'>>,
): IWindowCookie {
  const value = { hub: 'unknown', ...fields };
  assertWindowCookie(value);
  return value as IWindowCookie;
}
