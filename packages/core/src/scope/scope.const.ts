import { namedValues } from '../shared/shared.utils';

import type { TRelation } from './scope.types';

/**
 * @summary Every scope, narrowest first: `page`, `tab`, `window`, `global`.
 * @description The order is meaningful: a scope's index is how far its
 * broadcasts reach. {@linkcode TScope} is derived from this tuple.
 *
 * @example
 * Validating a configured scope
 * ```ts
 * if (!SCOPES.includes(config.scope)) throw new Error('Unknown scope');
 * ```
 *
 * @constant
 * @public
 */
export const SCOPES = Object.freeze(['page', 'tab', 'window', 'global'] as const);

/**
 * @summary The values of `SCOPES`, by name (C-06).
 * @description Code reads a value by its name, for example `SCOPE.PAGE`,
 * in place of the string. The object is frozen.
 * @example
 * Reading a value by name
 * ```ts
 * defineSubsystem({ id: 'prefs', scope: SCOPE.TAB, kind: SUBSYSTEM_KIND.FEATURIZED, ... });
 * ```
 * @constant
 * @public
 */
export const SCOPE = namedValues(SCOPES);

/**
 * @summary Every relation between a sender and a receiver, nearest first.
 * @description The values of {@linkcode TRelation}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use the validator in the schema file to test a value.
 * @constant
 * @internal
 */
export const RELATIONS = Object.freeze(['same-page', 'same-tab', 'same-site', 'remote'] as const);

/**
 * @summary How far away each relation is, comparable with a scope's index in {@linkcode SCOPES}.
 * @internal
 */
export const RELATION_RANK: Readonly<Record<TRelation, number>> = Object.freeze({
  'same-page': 0,
  'same-tab': 1,
  'same-site': 2,
  remote: 3,
});

/**
 * @summary The current wire protocol version: `1`.
 * @description Sent as the `v` field of every wire envelope. A receiver
 * rejects any other version.
 * @constant {1}
 * @public
 */
export const WIRE_PROTOCOL_VERSION = 1;
