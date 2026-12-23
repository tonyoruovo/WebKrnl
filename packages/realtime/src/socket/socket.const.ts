/**
 * @fileoverview
 * @summary The constants of the socket processor: the names of its operations.
 * @author MathAid
 */

import { namedValues } from '@webkrnl/core';

/**
 * @summary The operations of the socket processor, by name (C-06): the `op` of a `TSocketRequest`.
 * @constant
 * @internal
 */
export const SOCKET_OP = namedValues([
  'connect',
  'disconnect',
  'subscribe',
  'unsubscribe',
  'publish',
  'online',
  'status',
  'reset',
] as const);
