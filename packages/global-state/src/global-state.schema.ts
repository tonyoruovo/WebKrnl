/**
 * @fileoverview
 * @summary The validators of `@webkrnl/global-state`.
 * @author MathAid
 */

import type { TImportance } from '@webkrnl/core';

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
  if (importance === 'CRITICAL') return true;
  if (status === 'BUSY') return false;
  if (status === 'DEGRADED' && importance === 'LOW') return false;
  return true;
}
