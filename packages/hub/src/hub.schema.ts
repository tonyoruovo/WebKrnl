/**
 * @fileoverview
 * @summary The validators of `@webkrnl/hub`.
 * @author MathAid
 */

import type { IPacketEnvelope } from '@webkrnl/core';

import { HUB_TAG } from './hub.const';
import type { THubMessage } from './hub.types';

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
