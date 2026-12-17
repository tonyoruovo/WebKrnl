import type { IFingerprintTrail, ITrailLimits } from './packet.types';
import { makeTrailLimits } from './packet.utils';

/**
 * @summary Every packet importance, highest first.
 * @description The values of {@linkcode TImportance}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use the validator in the schema file to test a value.
 * @constant
 * @internal
 */
export const IMPORTANCES = Object.freeze(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const);

/**
 * @summary Every log level, lowest first.
 * @description The values of {@linkcode TLogLevel}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use the validator in the schema file to test a value.
 * @constant
 * @internal
 */
export const LOG_LEVELS = Object.freeze(['DEBUG', 'INFO', 'WARN', 'ERROR', 'FATAL'] as const);

/**
 * @summary The default trail limits: the first 16 and the last 48 fingerprints.
 * @constant
 * @public
 */
export const DEFAULT_TRAIL_LIMITS: Readonly<ITrailLimits> = Object.freeze(makeTrailLimits(16, 48));

/**
 * @summary An empty, frozen trail: the starting trail of every envelope.
 * @constant
 * @public
 */
export const EMPTY_TRAIL: IFingerprintTrail = Object.freeze({
  entries: Object.freeze([]),
  dropped: 0,
});
