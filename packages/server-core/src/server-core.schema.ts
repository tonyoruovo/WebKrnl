/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/server-core`: topics, envelopes and options.
 * @author MathAid
 */

import { decodeWire } from '@webkrnl/core';

import { GLOBAL_TOPIC, RESERVED_PREFIX, WINDOW_TOPIC_PREFIX } from './server-core.const';
import type {
  IServerCoreOptions,
  TGlobalTopic,
  TReservedTopic,
  TWindowTopic,
} from './server-core.types';

/**
 * @summary Tells whether a topic is reserved by the protocol (`platform:...`).
 * @example
 * Example 1: A reserved topic
 * ```ts
 * isReservedTopic('platform:global'); // true
 * ```
 * @example
 * Example 2: An application topic
 * ```ts
 * isReservedTopic('chat:room-1'); // false
 * ```
 * @param {string} topic The topic.
 * @returns {boolean} `true` when the topic starts with `platform:`.
 * @public
 */
export function isReservedTopic(topic: string): topic is TReservedTopic {
  return topic.startsWith(RESERVED_PREFIX);
}

/**
 * @summary Tells whether a reserved topic is one that the protocol defines.
 * @description `platform:global`, or `platform:window:<id>` with an id that is not empty.
 * @example
 * Example 1: A window topic
 * ```ts
 * isKnownReservedTopic('platform:window:w-1'); // true
 * ```
 * @example
 * Example 2: An unknown reserved topic
 * ```ts
 * isKnownReservedTopic('platform:other'); // false
 * ```
 * @param {string} topic The topic.
 * @returns {boolean} `true` for a topic of the protocol.
 * @public
 */
export function isKnownReservedTopic(topic: string): topic is TGlobalTopic | TWindowTopic {
  return (
    topic === GLOBAL_TOPIC ||
    (topic.startsWith(WINDOW_TOPIC_PREFIX) && topic.length > WINDOW_TOPIC_PREFIX.length)
  );
}

/**
 * @summary Finds what is wrong with an envelope on a reserved topic.
 * @description The envelope must pass `decodeWire`, and its `metadata.scope`
 * must fit the topic: `global` on `platform:global`, `window` on a window topic.
 * @param {string} topic The reserved topic.
 * @param {unknown} data The envelope.
 * @returns {string | null} The reason, or `null` when the envelope is valid.
 * @internal
 */
export function envelopeProblem(topic: string, data: unknown): string | null {
  if (!isKnownReservedTopic(topic)) return `"${topic}" is not a topic of the protocol.`;
  let scope: string;
  try {
    scope = decodeWire(data).metadata.scope;
  } catch (error) {
    return (error as Error).message;
  }
  const expected = topic === GLOBAL_TOPIC ? 'global' : 'window';
  return scope === expected ? null : `The scope "${scope}" does not fit the topic "${topic}".`;
}

/**
 * @summary Finds the first option of the server core that is not valid.
 * @param {IServerCoreOptions} options The options.
 * @returns {{ option: string; reason: string } | null} The option and the reason, or `null`.
 * @internal
 */
export function serverCoreOptionsProblem(
  options: IServerCoreOptions,
): { option: string; reason: string } | null {
  if (typeof options?.authenticate !== 'function') {
    return { option: 'authenticate', reason: 'give a function.' };
  }
  for (const name of ['audience', 'onError', 'now'] as const) {
    const value = options[name];
    if (value !== undefined && typeof value !== 'function') {
      return { option: name, reason: 'give a function.' };
    }
  }
  const bus = options.bus;
  if (
    bus !== undefined &&
    (typeof bus.publish !== 'function' || typeof bus.subscribe !== 'function')
  ) {
    return { option: 'bus', reason: 'give an object with publish and subscribe.' };
  }
  for (const name of [
    'authTimeoutMs',
    'pollTimeoutMs',
    'maxFrameBytes',
    'maxLog',
    'logTtlMs',
  ] as const) {
    const value = options[name];
    if (
      value !== undefined &&
      !(typeof value === 'number' && value > 0 && Number.isFinite(value))
    ) {
      return { option: name, reason: 'give a positive number.' };
    }
  }
  for (const name of ['socketPath', 'httpPath'] as const) {
    const value = options[name];
    if (value !== undefined && !(typeof value === 'string' && /^\/[^?#]*$/.test(value))) {
      return { option: name, reason: 'give a path that starts with "/", without "?" or "#".' };
    }
  }
  if (options.socketPath !== undefined && options.socketPath === options.httpPath) {
    return { option: 'httpPath', reason: 'use a path that is not the socket path.' };
  }
  return null;
}
