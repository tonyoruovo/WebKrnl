/**
 * @fileoverview
 * @summary The validators of `@webkrnl/global-state`.
 * @author MathAid
 */

import type { TImportance } from '@webkrnl/core';
import { isOneOf, IMPORTANCE } from '@webkrnl/core';

import { PLATFORM_STATUSES } from './global-state.const';
import type { TPlatformStatus } from './global-state.types';

/**
 * @summary Tells whether work of an importance is admitted in a platform status.
 *
 * @example
 * Example 1: Critical work always passes (until shutdown)
 * ```ts
 * canAccept('BUSY', 'CRITICAL'); // true
 * canAccept('STOPPED', 'CRITICAL'); // false
 * ```
 *
 * @example
 * Example 2: Low-priority work waits out a degraded platform
 * ```ts
 * canAccept('DEGRADED', 'LOW'); // false
 * canAccept('DEGRADED', 'MEDIUM'); // true
 * ```
 *
 * @param {TPlatformStatus} status The platform status.
 * @param {TImportance} importance The work's importance.
 * @returns {boolean} `true` when the work is admitted.
 *
 * @public
 */
export function canAccept(status: TPlatformStatus, importance: TImportance): boolean {
  if (status === 'STOPPED') return false;
  if (importance === IMPORTANCE.CRITICAL) return true;
  if (status === 'BUSY') return false;
  if (status === 'DEGRADED' && importance === IMPORTANCE.LOW) return false;
  return true;
}

/**
 * @summary Tells whether a value is a platform status ({@linkcode TPlatformStatus}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isPlatformStatus('INITIALIZING'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isPlatformStatus('initializing'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TPlatformStatus}.
 * @public
 */
export function isPlatformStatus(value: unknown): value is TPlatformStatus {
  return isOneOf(PLATFORM_STATUSES, value);
}
