/**
 * @fileoverview
 * @summary The constants of `@webkrnl/network`.
 * @author MathAid
 */

import type { TImportance } from '@webkrnl/core';

/**
 * @summary The id of the Network subsystem.
 * @public
 */
export const NETWORK_ID = 'network';

/** @internal */
export const RANK: Readonly<Record<TImportance, number>> = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};
