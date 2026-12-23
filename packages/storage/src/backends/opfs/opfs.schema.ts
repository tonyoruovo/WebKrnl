/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/storage`.
 * @author MathAid
 */

import { isOneOf, ValidationError, isPOJO } from '@webkrnl/core';

import { isBackendKind } from '../../storage.schema';

import { OPFS_EXECUTION_CONTEXTS } from './opfs.const';
import type { TOPFSExecutionContext, IManifestEntry } from './opfs.types';

/**
 * @summary Tells whether a value is an opfs execution context ({@linkcode TOPFSExecutionContext}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isOPFSExecutionContext('worker'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isOPFSExecutionContext('WORKER'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TOPFSExecutionContext}.
 * @public
 */
export function isOPFSExecutionContext(value: unknown): value is TOPFSExecutionContext {
  return isOneOf(OPFS_EXECUTION_CONTEXTS, value);
}

/**
 * @summary Tells whether a value is an {@linkcode IManifestEntry}.
 * @description The OPFS backend keeps one manifest entry for each file that it writes. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isManifestEntry(createManifestEntry({ written_at: 1, filePath: 'shop/cart/items', byteLength: 2 })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isManifestEntry({ written_at: 1, filePath: '', byteLength: -1, schema_version: 1, expires_at: null, weight: 1, backend: 'opfs' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IManifestEntry}.
 * @public
 */
export function isManifestEntry(value: unknown): value is IManifestEntry {
  return (
    isPOJO(value) &&
    Number.isInteger(value.schema_version) &&
    (value.schema_version as number) >= 0 &&
    typeof value.written_at === 'number' &&
    Number.isFinite(value.written_at) &&
    value.written_at >= 0 &&
    (value.expires_at === null ||
      (typeof value.expires_at === 'number' && Number.isFinite(value.expires_at))) &&
    typeof value.weight === 'number' &&
    Number.isFinite(value.weight) &&
    isBackendKind(value.backend) &&
    typeof value.filePath === 'string' &&
    value.filePath.length > 0 &&
    Number.isInteger(value.byteLength) &&
    (value.byteLength as number) >= 0 &&
    (value.integrity === undefined || typeof value.integrity === 'string')
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IManifestEntry}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertManifestEntry(value); // value is now typed as IManifestEntry
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertManifestEntry({ written_at: 1, filePath: '', byteLength: -1, schema_version: 1, expires_at: null, weight: 1, backend: 'opfs' }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IManifestEntry}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IManifestEntry}.
 * @public
 */
export function assertManifestEntry(value: unknown): asserts value is IManifestEntry {
  if (!isManifestEntry(value)) throw new ValidationError('IManifestEntry');
}
