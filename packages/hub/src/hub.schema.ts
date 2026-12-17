/**
 * @fileoverview
 * @summary The validators of `@webkrnl/hub`.
 * @author MathAid
 */

import type { IPacketEnvelope } from '@webkrnl/core';
import { isOneOf } from '@webkrnl/core';

import {
  HUB_TAG,
  WINDOW_MODES,
  WINDOW_REACHES,
  HUB_PARTITIONS,
  WINDOW_CONNECTIONS,
  RELAY_STATUSES,
} from './hub.const';
import type {
  THubMessage,
  TWindowMode,
  TWindowReach,
  THubPartition,
  TWindowConnection,
  TRelayStatus,
} from './hub.types';

/**
 * @summary Whether a value is a hub message.
 *
 * @example
 * Example 1: Filtering `message` events
 * ```ts
 * addEventListener('message', (e) => { if (isHubMessage(e.data)) handle(e.data); });
 * ```
 *
 * @example
 * Example 2: Foreign traffic
 * ```ts
 * isHubMessage({ type: 'hello' }); // false: no tag
 * ```
 *
 * @param {unknown} value Anything.
 * @returns {boolean} Whether it is a {@linkcode THubMessage}.
 *
 * @public
 */
export function isHubMessage(value: unknown): value is THubMessage {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as Record<string, unknown>)[HUB_TAG] === 1 &&
    typeof (value as { type?: unknown }).type === 'string'
  );
}

/**
 * @summary Whether a value looks like a Window-scope broadcast envelope.
 *
 * @description
 * The hub and the client only carry these: an object with an `eventId`, and
 * metadata with a `messageId`, `scope: 'window'` and `target: null`. Anything
 * else is dropped. Self-contained: the hub page inlines it.
 *
 * @example
 * Example 1: A valid envelope
 * ```ts
 * isWindowBroadcast(createEnvelope({ eventId: 'x', payload: 1 }, { source: 's', scope: 'window' })); // true
 * ```
 *
 * @example
 * Example 2: A request is not carried
 * ```ts
 * isWindowBroadcast({ eventId: 'x', metadata: { messageId: 'm', scope: 'window', target: 'auth' } }); // false
 * ```
 *
 * @param {unknown} value Anything.
 * @returns {boolean} Whether it may cross the hub.
 *
 * @public
 */
export function isWindowBroadcast(value: unknown): value is IPacketEnvelope {
  if (typeof value !== 'object' || value === null) return false;
  const envelope = value as { eventId?: unknown; metadata?: Record<string, unknown> };
  const metadata = envelope.metadata;
  return (
    typeof envelope.eventId === 'string' &&
    typeof metadata === 'object' &&
    metadata !== null &&
    typeof metadata.messageId === 'string' &&
    metadata.scope === 'window' &&
    metadata.target === null
  );
}

/**
 * @summary Tells whether a value is a window mode ({@linkcode TWindowMode}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isWindowMode('iframe'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isWindowMode('IFRAME'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TWindowMode}.
 * @public
 */
export function isWindowMode(value: unknown): value is TWindowMode {
  return isOneOf(WINDOW_MODES, value);
}

/**
 * @summary Tells whether a value is a window reach ({@linkcode TWindowReach}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isWindowReach('site'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isWindowReach('SITE'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TWindowReach}.
 * @public
 */
export function isWindowReach(value: unknown): value is TWindowReach {
  return isOneOf(WINDOW_REACHES, value);
}

/**
 * @summary Tells whether a value is a hub partition ({@linkcode THubPartition}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isHubPartition('unknown'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isHubPartition('UNKNOWN'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode THubPartition}.
 * @public
 */
export function isHubPartition(value: unknown): value is THubPartition {
  return isOneOf(HUB_PARTITIONS, value);
}

/**
 * @summary Tells whether a value is a window connection ({@linkcode TWindowConnection}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isWindowConnection('idle'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isWindowConnection('IDLE'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TWindowConnection}.
 * @public
 */
export function isWindowConnection(value: unknown): value is TWindowConnection {
  return isOneOf(WINDOW_CONNECTIONS, value);
}

/**
 * @summary Tells whether a value is a relay status ({@linkcode TRelayStatus}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isRelayStatus('none'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isRelayStatus('NONE'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TRelayStatus}.
 * @public
 */
export function isRelayStatus(value: unknown): value is TRelayStatus {
  return isOneOf(RELAY_STATUSES, value);
}
