/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/transport`.
 * @author MathAid
 */
import { isOneOf, ValidationError, isPOJO, isPacketEnvelope } from '@webkrnl/core';

import { REJECTION_REASONS, DEAD_LETTER_REASONS, SETTLE_OUTCOMES } from './queue.const';
import type {
  TRejectionReason,
  TDeadLetterReason,
  TSettleOutcome,
  IDeadLetter,
} from './queue.types';

/**
 * @summary Tells whether a value is a rejection reason ({@linkcode TRejectionReason}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isRejectionReason('scope'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isRejectionReason('SCOPE'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TRejectionReason}.
 * @public
 */
export function isRejectionReason(value: unknown): value is TRejectionReason {
  return isOneOf(REJECTION_REASONS, value);
}

/**
 * @summary Tells whether a value is a dead letter reason ({@linkcode TDeadLetterReason}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isDeadLetterReason('undeliverable'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isDeadLetterReason('UNDELIVERABLE'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TDeadLetterReason}.
 * @public
 */
export function isDeadLetterReason(value: unknown): value is TDeadLetterReason {
  return isOneOf(DEAD_LETTER_REASONS, value);
}

/**
 * @summary Tells whether a value is a settle outcome ({@linkcode TSettleOutcome}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isSettleOutcome('completed'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isSettleOutcome('COMPLETED'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TSettleOutcome}.
 * @public
 */
export function isSettleOutcome(value: unknown): value is TSettleOutcome {
  return isOneOf(SETTLE_OUTCOMES, value);
}

/**
 * @summary Tells whether a value is an {@linkcode IDeadLetter}.
 * @description The Queue keeps each dead letter in Storage, so the app can show and retry it after a reload. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isDeadLetter(createDeadLetter({ envelope: createEnvelope({ eventId: 'cart:checkout', payload: {} }, { source: 'cart', scope: 'tab', ids: () => 'id-1', now: () => 1 }), reason: 'undeliverable', failedAt: 2 })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isDeadLetter({ envelope: {}, reason: 'undeliverable', attempts: 0, failedAt: 2 }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IDeadLetter}.
 * @public
 */
export function isDeadLetter(value: unknown): value is IDeadLetter {
  return (
    isPOJO(value) &&
    isPacketEnvelope(value.envelope) &&
    isDeadLetterReason(value.reason) &&
    Number.isInteger(value.attempts) &&
    (value.attempts as number) >= 0 &&
    typeof value.failedAt === 'number' &&
    Number.isFinite(value.failedAt) &&
    value.failedAt >= 0
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IDeadLetter}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertDeadLetter(value); // value is now typed as IDeadLetter
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertDeadLetter({ envelope: {}, reason: 'undeliverable', attempts: 0, failedAt: 2 }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IDeadLetter}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IDeadLetter}.
 * @public
 */
export function assertDeadLetter(value: unknown): asserts value is IDeadLetter {
  if (!isDeadLetter(value)) throw new ValidationError('IDeadLetter');
}
