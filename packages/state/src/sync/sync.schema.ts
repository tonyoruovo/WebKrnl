/**
 * @fileoverview
 * @summary The validators of `@webkrnl/state`.
 * @author MathAid
 */
import { isOneOf, ValidationError, isPOJO } from '@webkrnl/core';

import {
  CHANGE_OPS,
  CHANGE_STATES,
  CONFLICT_STRATEGIES,
  SYNC_STATUSES,
  REMOTE_CHANGE_OPS,
  CONFLICT_CHOICES,
} from './sync.const';
import type {
  TChangeOp,
  TChangeState,
  TConflictStrategy,
  TSyncStatus,
  TRemoteChangeOp,
  TConflictChoice,
  IChange,
  IRemoteChange,
} from './sync.types';

/**
 * @summary Tells if a push error is permanent: a `status` of 4xx, except 408, 425 and 429.
 * @example
 * Example 1: A validation error
 * ```ts
 * isPermanent({ status: 422 }); // true
 * ```
 * @example
 * Example 2: Offline
 * ```ts
 * isPermanent(new OfflineError('offline', 'r1')); // false
 * ```
 * @param {unknown} error The error.
 * @returns {boolean} `true` when sending the change again cannot work.
 * @public
 */
export function isPermanent(error: unknown): boolean {
  const status = (error as { status?: unknown } | null)?.status;
  return (
    typeof status === 'number' && status >= 400 && status < 500 && ![408, 425, 429].includes(status)
  );
}

/**
 * @summary Tells whether a value is a change op ({@linkcode TChangeOp}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isChangeOp('create'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isChangeOp('CREATE'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TChangeOp}.
 * @public
 */
export function isChangeOp(value: unknown): value is TChangeOp {
  return isOneOf(CHANGE_OPS, value);
}

/**
 * @summary Tells whether a value is a change state ({@linkcode TChangeState}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isChangeState('waiting'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isChangeState('WAITING'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TChangeState}.
 * @public
 */
export function isChangeState(value: unknown): value is TChangeState {
  return isOneOf(CHANGE_STATES, value);
}

/**
 * @summary Tells whether a value is a conflict strategy ({@linkcode TConflictStrategy}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isConflictStrategy('server-wins'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isConflictStrategy('SERVER-WINS'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TConflictStrategy}.
 * @public
 */
export function isConflictStrategy(value: unknown): value is TConflictStrategy {
  return isOneOf(CONFLICT_STRATEGIES, value);
}

/**
 * @summary Tells whether a value is a sync status ({@linkcode TSyncStatus}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isSyncStatus('IDLE'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isSyncStatus('idle'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TSyncStatus}.
 * @public
 */
export function isSyncStatus(value: unknown): value is TSyncStatus {
  return isOneOf(SYNC_STATUSES, value);
}

/**
 * @summary Tells whether a value is a remote change op ({@linkcode TRemoteChangeOp}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isRemoteChangeOp('upsert'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isRemoteChangeOp('UPSERT'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TRemoteChangeOp}.
 * @public
 */
export function isRemoteChangeOp(value: unknown): value is TRemoteChangeOp {
  return isOneOf(REMOTE_CHANGE_OPS, value);
}

/**
 * @summary Tells whether a value is a conflict choice ({@linkcode TConflictChoice}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isConflictChoice('local'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isConflictChoice('LOCAL'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TConflictChoice}.
 * @public
 */
export function isConflictChoice(value: unknown): value is TConflictChoice {
  return isOneOf(CONFLICT_CHOICES, value);
}

/**
 * @summary Tells whether a value is an {@linkcode IChange}.
 * @description Sync keeps each change in its outbox in Storage until the server accepts it. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isChange(createChange({ id: 'c1', entity: 'notes', entityId: 'n1', op: 'update', data: { text: 'hi' }, createdAt: 1, seq: 1 })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isChange({ id: 'c1', entity: 'notes', entityId: 'n1', op: 'patch', data: null, createdAt: 1, seq: 1, attempts: 0, state: 'waiting', force: false, error: null }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IChange}.
 * @public
 */
export function isChange(value: unknown): value is IChange {
  return (
    isPOJO(value) &&
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.entity === 'string' &&
    value.entity.length > 0 &&
    typeof value.entityId === 'string' &&
    value.entityId.length > 0 &&
    isChangeOp(value.op) &&
    'data' in value &&
    typeof value.createdAt === 'number' &&
    Number.isFinite(value.createdAt) &&
    value.createdAt >= 0 &&
    Number.isInteger(value.seq) &&
    (value.seq as number) >= 0 &&
    Number.isInteger(value.attempts) &&
    (value.attempts as number) >= 0 &&
    isChangeState(value.state) &&
    typeof value.force === 'boolean' &&
    (value.error === null || typeof value.error === 'string') &&
    (value.remote === undefined || true)
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IChange}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertChange(value); // value is now typed as IChange
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertChange({ id: 'c1', entity: 'notes', entityId: 'n1', op: 'patch', data: null, createdAt: 1, seq: 1, attempts: 0, state: 'waiting', force: false, error: null }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IChange}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IChange}.
 * @public
 */
export function assertChange(value: unknown): asserts value is IChange {
  if (!isChange(value)) throw new ValidationError('IChange');
}

/**
 * @summary Tells whether a value is an {@linkcode IRemoteChange}.
 * @description The server sends the remote changes to Sync when it pulls. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isRemoteChange(createRemoteChange({ entityId: 'n1', op: 'upsert', data: { text: 'hi' } })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isRemoteChange({ entityId: 'n1', op: 'create' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IRemoteChange}.
 * @public
 */
export function isRemoteChange(value: unknown): value is IRemoteChange {
  return (
    isPOJO(value) &&
    typeof value.entityId === 'string' &&
    value.entityId.length > 0 &&
    isRemoteChangeOp(value.op) &&
    (value.data === undefined || true)
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IRemoteChange}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertRemoteChange(value); // value is now typed as IRemoteChange
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertRemoteChange({ entityId: 'n1', op: 'create' }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IRemoteChange}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IRemoteChange}.
 * @public
 */
export function assertRemoteChange(value: unknown): asserts value is IRemoteChange {
  if (!isRemoteChange(value)) throw new ValidationError('IRemoteChange');
}
