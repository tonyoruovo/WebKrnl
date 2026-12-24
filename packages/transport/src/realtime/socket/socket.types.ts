/**
 * @fileoverview
 * @summary The types of `@webkrnl/src` (socket).
 * @author MathAid
 */

import type { TBackoffStrategy } from '@webkrnl/core';

import type { TRealtimeStatus, TSocketFactory, TSocketAuth } from '../realtime.types';

/**
 * @summary The configuration of the socket processor. The unit gives it to `setup`.
 * @public
 */
export interface ISocketConfig {
  /**
   * @summary The URL of the server.
   */
  readonly url: string;
  /**
   * @summary The WebSocket subprotocols.
   */
  readonly protocols?: string | string[];
  /**
   * @summary The protocol, as portable functions. The default is JSON frames.
   */
  readonly protocol?: unknown;
  /**
   * @summary How the token reaches the server.
   */
  readonly auth: TSocketAuth | false;
  /**
   * @summary The time between pings, in milliseconds.
   */
  readonly heartbeatMs: number;
  /**
   * @summary How long to wait for a pong, in milliseconds.
   */
  readonly heartbeatTimeoutMs: number;
  /**
   * @summary The reconnect attempts before giving up, or `null` for no limit.
   */
  readonly maxAttempts: number | null;
  /**
   * @summary The base wait of the reconnect backoff, in milliseconds.
   */
  readonly retryBaseMs: number;
  /**
   * @summary The backoff formula of the reconnections.
   */
  readonly retryStrategy: TBackoffStrategy;
  /**
   * @summary The published messages kept while disconnected.
   */
  readonly publishBuffer: number;
}

/**
 * @summary The requests that the socket processor handles.
 * @public
 */
export type TSocketRequest =
  | {
      /**
       * @summary Opens the socket, or opens it again with a new token.
       */
      readonly op: 'connect';
      /**
       * @summary The access token, or `null`.
       */
      readonly token: string | null;
    }
  | {
      /**
       * @summary Closes the socket and stops reconnecting.
       */
      readonly op: 'disconnect';
    }
  | {
      /**
       * @summary Subscribes to a topic, now and after each reconnect.
       */
      readonly op: 'subscribe';
      /**
       * @summary The topic.
       */
      readonly topic: string;
    }
  | {
      /**
       * @summary Unsubscribes from a topic.
       */
      readonly op: 'unsubscribe';
      /**
       * @summary The topic.
       */
      readonly topic: string;
    }
  | {
      /**
       * @summary Sends data to a topic, or buffers it.
       */
      readonly op: 'publish';
      /**
       * @summary The topic.
       */
      readonly topic: string;
      /**
       * @summary The data.
       */
      readonly data: unknown;
      /**
       * @summary Buffers the frame while disconnected. The default is `true`.
       * @description With `false`, the request returns `true` when the frame went out and
       * `false` when the socket is not open. The Global outbox uses it, so it alone decides
       * when to send again (docs/ARCHITECTURE.md §20.1).
       */
      readonly buffer?: boolean;
    }
  | {
      /**
       * @summary Tells the processor if the platform is online.
       */
      readonly op: 'online';
      /**
       * @summary `true` when online.
       */
      readonly online: boolean;
    }
  | {
      /**
       * @summary Returns the status.
       */
      readonly op: 'status';
    }
  | {
      /**
       * @summary Drops the publish buffer. The unit calls it on sign-out (ARCHITECTURE §5.1).
       */
      readonly op: 'reset';
    };

/**
 * @summary A note that the processor posts to the unit.
 * @public
 */
export type TSocketNote =
  | {
      /**
       * @summary A change of the status.
       */
      readonly note: 'status';
      /**
       * @summary The status.
       */
      readonly status: TRealtimeStatus;
      /**
       * @summary The reconnect attempts.
       */
      readonly attempts: number;
      /**
       * @summary The last error, or `null`.
       */
      readonly lastError: string | null;
      /**
       * @summary The messages that the full buffer dropped.
       */
      readonly dropped: number;
    }
  | {
      /**
       * @summary A message to a topic.
       */
      readonly note: 'message';
      /**
       * @summary The topic.
       */
      readonly topic: string;
      /**
       * @summary The data.
       */
      readonly data: unknown;
    }
  | {
      /**
       * @summary A presence frame.
       */
      readonly note: 'presence';
      /**
       * @summary The data of the frame.
       */
      readonly data: unknown;
    }
  | {
      /**
       * @summary The server accepted a publish on a reserved topic (docs/ARCHITECTURE.md §20.1).
       */
      readonly note: 'ack';
      /**
       * @summary The data of the frame: the `messageId` of the envelope.
       */
      readonly data: unknown;
    };

/**
 * @summary Options of {@linkcode createSocketProcessor}.
 * @public
 */
export interface ISocketProcessorOptions {
  /**
   * @summary Makes the socket. The default is `new WebSocket(url, protocols)`.
   */
  readonly socket?: TSocketFactory;
}
