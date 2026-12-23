/**
 * @fileoverview
 * @summary Validators of the Packet module: they test a value at run time.
 * @author MathAid
 */

import {
  fingerprintCheck,
  fingerprintTrailCheck,
  packetEnvelopeCheck,
} from '../scope/scope.schema';
import { ValidationError } from '../shared/shared.error';
import { isOneOf } from '../shared/shared.schema';

import { IMPORTANCES, LOG_LEVELS } from './packet.const';
import type {
  IFingerprint,
  IFingerprintTrail,
  IPacketEnvelope,
  TImportance,
  TLogLevel,
} from './packet.types';

/**
 * @summary Tells whether a value is a packet importance ({@linkcode TImportance}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isImportance('HIGH'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isImportance('URGENT'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TImportance}.
 * @public
 */
export function isImportance(value: unknown): value is TImportance {
  return isOneOf(IMPORTANCES, value);
}

/**
 * @summary Tells whether a value is a log level ({@linkcode TLogLevel}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isLogLevel('WARN'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isLogLevel('VERBOSE'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TLogLevel}.
 * @public
 */
export function isLogLevel(value: unknown): value is TLogLevel {
  return isOneOf(LOG_LEVELS, value);
}

/**
 * @summary Tells whether a value is an {@linkcode IFingerprint}.
 * @description Each fingerprint of a trail that crosses a port or the wire is checked with it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isFingerprint(makeFingerprint('auth', 'sent')); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isFingerprint({ actionName: '' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IFingerprint}.
 * @public
 */
export function isFingerprint(value: unknown): value is IFingerprint {
  return fingerprintCheck(value, []).length === 0;
}

/**
 * @summary Throws when a value is not an {@linkcode IFingerprint}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertFingerprint(value); // value is now typed as IFingerprint
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertFingerprint({}); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IFingerprint}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IFingerprint}.
 * @public
 */
export function assertFingerprint(value: unknown): asserts value is IFingerprint {
  const issues = fingerprintCheck(value, []);
  if (issues.length > 0) {
    const [first] = issues;
    throw new ValidationError(
      'IFingerprint',
      `${first!.path.join('.') || 'value'}: ${first!.message}`,
    );
  }
}

/**
 * @summary Tells whether a value is an {@linkcode IFingerprintTrail}.
 * @description A trail is the list of fingerprints of a packet. It crosses every port with its envelope.
 * @example
 * Example 1: A valid value
 * ```ts
 * isFingerprintTrail(EMPTY_TRAIL); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isFingerprintTrail({ entries: 'none', dropped: 0 }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IFingerprintTrail}.
 * @public
 */
export function isFingerprintTrail(value: unknown): value is IFingerprintTrail {
  return fingerprintTrailCheck(value, []).length === 0;
}

/**
 * @summary Throws when a value is not an {@linkcode IFingerprintTrail}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertFingerprintTrail(value); // value is now typed as IFingerprintTrail
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertFingerprintTrail({}); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IFingerprintTrail}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IFingerprintTrail}.
 * @public
 */
export function assertFingerprintTrail(value: unknown): asserts value is IFingerprintTrail {
  const issues = fingerprintTrailCheck(value, []);
  if (issues.length > 0) {
    const [first] = issues;
    throw new ValidationError(
      'IFingerprintTrail',
      `${first!.path.join('.') || 'value'}: ${first!.message}`,
    );
  }
}

/**
 * @summary Tells whether a value is an {@linkcode IPacketEnvelope}.
 * @description It checks every field of the envelope except the payload, which belongs to the schema of its event. `WireEnvelopeSchema` checks the same fields and the wire version `v`.
 * @example
 * Example 1: A valid value
 * ```ts
 * isPacketEnvelope(createEnvelope(packet, { source: 'auth', scope: 'tab' })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isPacketEnvelope({ eventId: 'auth:changed' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IPacketEnvelope}.
 * @public
 */
export function isPacketEnvelope(value: unknown): value is IPacketEnvelope {
  return packetEnvelopeCheck(value, []).length === 0;
}

/**
 * @summary Throws when a value is not an {@linkcode IPacketEnvelope}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertPacketEnvelope(value); // value is now typed as IPacketEnvelope
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertPacketEnvelope({}); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IPacketEnvelope}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IPacketEnvelope}.
 * @public
 */
export function assertPacketEnvelope(value: unknown): asserts value is IPacketEnvelope {
  const issues = packetEnvelopeCheck(value, []);
  if (issues.length > 0) {
    const [first] = issues;
    throw new ValidationError(
      'IPacketEnvelope',
      `${first!.path.join('.') || 'value'}: ${first!.message}`,
    );
  }
}
