import { namedValues } from '../shared/shared.utils';

import type { IFingerprintTrail, ITrailLimits } from './packet.types';

/**
 * @summary Every packet importance, highest first.
 * @description The values of {@linkcode TImportance}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use the validator in the schema file to test a value.
 * @constant
 * @internal
 */
export const IMPORTANCES = Object.freeze(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const);

/**
 * @summary The values of `IMPORTANCES`, by name (C-06).
 * @description Code reads a value by its name, for example `IMPORTANCE.CRITICAL`,
 * in place of the string. The object is frozen.
 * @example
 * Reading a value by name
 * ```ts
 * port.send({ eventId, payload, importance: IMPORTANCE.HIGH });
 * ```
 * @constant
 * @public
 */
export const IMPORTANCE = namedValues(IMPORTANCES);

/**
 * @summary Every log level, lowest first.
 * @description The values of {@linkcode TLogLevel}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use the validator in the schema file to test a value.
 * @constant
 * @internal
 */
export const LOG_LEVELS = Object.freeze(['DEBUG', 'INFO', 'WARN', 'ERROR', 'FATAL'] as const);

/**
 * @summary The values of `LOG_LEVELS`, by name (C-06).
 * @description Code reads a value by its name, for example `LOG_LEVEL.DEBUG`,
 * in place of the string. The object is frozen.
 * @example
 * Reading a value by name
 * ```ts
 * stamp(item, 'retry-scheduled', { level: LOG_LEVEL.WARN });
 * ```
 * @constant
 * @public
 */
export const LOG_LEVEL = namedValues(LOG_LEVELS);

/**
 * @summary The default trail limits: the first 16 and the last 48 fingerprints.
 * @constant
 * @public
 */
export const DEFAULT_TRAIL_LIMITS: Readonly<ITrailLimits> = Object.freeze({
  head: 16,
  tail: 48,
});

/**
 * @summary An empty, frozen trail: the starting trail of every envelope.
 * @constant
 * @public
 */
export const EMPTY_TRAIL: IFingerprintTrail = Object.freeze({
  entries: Object.freeze([]),
  dropped: 0,
});
