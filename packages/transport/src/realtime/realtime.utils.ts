/**
 * @fileoverview
 * @summary The constructors of `@webkrnl/transport`.
 * @author MathAid
 */

import { assertConnectionChanged, assertFrame, assertRealtimeMessage } from './realtime.schema';
import type { IConnectionChanged, IFrame, IRealtimeMessage } from './realtime.types';

/**
 * @summary Creates an {@linkcode IFrame} and checks it.
 * @description A frame crosses the socket between the client and the server. The keys that are not given get their defaults (none). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createFrame({ type: 'subscribe', topic: 'chat' });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createFrame({ type: 'join', topic: 'chat' } as never); // throws ValidationError
 * ```
 * @param {IFrame} fields The keys of the value.
 * @returns {IFrame} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createFrame(fields: IFrame): IFrame {
  const value = { ...fields };
  assertFrame(value);
  return value as IFrame;
}

/**
 * @summary Creates an {@linkcode IRealtimeMessage} and checks it.
 * @description It is a message that the server sent on a topic. Realtime gives it to the app. The keys that are not given get their defaults (none). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createRealtimeMessage({ topic: 'chat', data: 'hi', receivedAt: 1 });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createRealtimeMessage({ topic: '', data: 'hi', receivedAt: 1 } as never); // throws ValidationError
 * ```
 * @param {IRealtimeMessage} fields The keys of the value.
 * @returns {IRealtimeMessage} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createRealtimeMessage(fields: IRealtimeMessage): IRealtimeMessage {
  const value = { ...fields };
  assertRealtimeMessage(value);
  return value as IRealtimeMessage;
}

/**
 * @summary Creates an {@linkcode IConnectionChanged} and checks it.
 * @description It is the payload of the `realtime:connection-changed` broadcast. The keys that are not given get their defaults (`attempts` 0). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createConnectionChanged({ from: 'connecting', to: 'open' });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createConnectionChanged({ from: 'connecting', to: 'online', attempts: 0 } as never); // throws ValidationError
 * ```
 * @param {Omit<IConnectionChanged, 'attempts'> & Partial<Pick<IConnectionChanged, 'attempts'>>} fields The keys of the value.
 * @returns {IConnectionChanged} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createConnectionChanged(
  fields: Omit<IConnectionChanged, 'attempts'> & Partial<Pick<IConnectionChanged, 'attempts'>>,
): IConnectionChanged {
  const value = { attempts: 0, ...fields };
  assertConnectionChanged(value);
  return value as IConnectionChanged;
}
