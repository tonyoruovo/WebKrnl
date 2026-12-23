/**
 * @fileoverview
 * @summary The socket processor of Realtime: the WebSocket, reconnects, heartbeats, topics and the publish buffer.
 *
 * @description
 * The processor runs in a dedicated worker, or on the main thread
 * (docs/ARCHITECTURE.md §19.4). It gets requests from the unit and posts
 * notes back with `scope.post`.
 *
 * ```text
 *   requests  connect(token) | disconnect | subscribe | unsubscribe | publish | online | status
 *   socket    open  --> auth frame? --> subscribe every topic --> flush the buffer --> heartbeat
 *             close --> online and attempts left? --> backoff --> open again
 *             ping every heartbeatMs; no pong within heartbeatTimeoutMs --> close --> reconnect
 *   posts     { note: 'status', ... } | { note: 'message', topic, data } | { note: 'presence', data }
 *   ```
 *
 * @example
 * The worker entry
 * ```ts
 * serveProcessor(createSocketProcessor());
 * ```
 *
 * @author MathAid
 */

import {
  computeBackoff,
  defineProcessor,
  fromPortable,
  type IProcessorModule,
  type IProcessorScope,
  after,
  every,
} from '@webkrnl/core';

import { REALTIME_STATUS, FRAME_TYPE, CLOSE_CODE } from '../realtime.const';
import type {
  IRealtimeProtocol,
  IFrame,
  TSocketFactory,
  ISocketLike,
  TRealtimeStatus,
} from '../realtime.types';

import { SOCKET_OP } from './socket.const';
import { SocketOperationError } from './socket.error';
import { openWebSocket } from './socket.io';
import type {
  ISocketProcessorOptions,
  TSocketRequest,
  ISocketConfig,
  TSocketNote,
} from './socket.types';

/**
 * @summary The default protocol: one JSON object for each frame.
 * @public
 */
export const JSON_PROTOCOL: Readonly<IRealtimeProtocol> = Object.freeze<IRealtimeProtocol>({
  encode: (frame) => JSON.stringify(frame),
  decode: (raw) => {
    try {
      const value = JSON.parse(
        typeof raw === 'string' ? raw : new TextDecoder().decode(raw),
      ) as IFrame;
      return value && typeof value.type === 'string' ? value : null;
    } catch {
      return null;
    }
  },
});

/**
 * @summary Makes the socket processor of Realtime.
 * @description The worker entry and the virtual host both use it.
 * @example
 * On the main thread with a fake socket
 * ```ts
 * createSocketProcessor({ socket: (url) => new FakeSocket(url) });
 * ```
 * @param {ISocketProcessorOptions} [options] The socket factory.
 * @returns {IProcessorModule<TSocketRequest, unknown>} The processor.
 * @public
 */
export function createSocketProcessor(
  options: ISocketProcessorOptions = {},
): IProcessorModule<TSocketRequest, unknown> {
  const make: TSocketFactory = options.socket ?? openWebSocket;
  let config: ISocketConfig | null = null;
  let protocol: IRealtimeProtocol = JSON_PROTOCOL;
  let scope: IProcessorScope | null = null;
  let socket: ISocketLike | null = null;
  let token: string | null = null;
  let online = true;
  let wanted = false;
  let attempts = 0;
  let lastError: string | null = null;
  let dropped = 0;
  let status: TRealtimeStatus = REALTIME_STATUS.CLOSED;
  const topics = new Set<string>();
  const buffer: IFrame[] = [];
  let cancelReconnect: (() => void) | undefined;
  let stopPing: (() => void) | undefined;
  let cancelPong: (() => void) | undefined;

  const setStatus = (next: TRealtimeStatus) => {
    status = next;
    scope?.post({
      note: SOCKET_OP.STATUS,
      status,
      attempts,
      lastError,
      dropped,
    } satisfies TSocketNote);
  };
  const send = (frame: IFrame) => {
    if (socket?.readyState !== 1) return false;
    socket.send(protocol.encode(frame));
    return true;
  };
  const stopHeartbeat = () => {
    stopPing?.();
    cancelPong?.();
    stopPing = undefined;
    cancelPong = undefined;
  };
  const startHeartbeat = () => {
    stopHeartbeat();
    const c = config!;
    stopPing = every(
      c.heartbeatMs,
      () => {
        if (!send({ type: FRAME_TYPE.PING }) || cancelPong) return;
        cancelPong = after(c.heartbeatTimeoutMs, () => {
          lastError = `No pong within ${c.heartbeatTimeoutMs} ms.`;
          socket?.close(4000, 'heartbeat timeout');
        });
      },
      { unref: true },
    );
  };

  function open() {
    const c = config;
    if (!c || !wanted || !online || socket) return;
    setStatus(attempts === 0 ? REALTIME_STATUS.CONNECTING : REALTIME_STATUS.RECONNECTING);
    let url = c.url;
    if (c.auth === 'query' && token)
      url += `${url.includes('?') ? '&' : '?'}access_token=${encodeURIComponent(token)}`;
    let current: ISocketLike;
    try {
      current = make(url, c.protocols);
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      return retry();
    }
    socket = current;
    current.onopen = () => {
      if (socket !== current) return;
      attempts = 0;
      lastError = null;
      if (c.auth === 'message' && token) send({ type: FRAME_TYPE.AUTH, data: token });
      for (const topic of topics) send({ type: FRAME_TYPE.SUBSCRIBE, topic });
      while (buffer.length > 0 && send(buffer[0]!)) buffer.shift();
      setStatus(REALTIME_STATUS.OPEN);
      startHeartbeat();
    };
    current.onmessage = (event) => {
      if (socket !== current) return;
      const frame = protocol.decode(event.data as string | ArrayBuffer);
      if (!frame) return;
      cancelPong?.();
      cancelPong = undefined;
      if (frame.type === FRAME_TYPE.PING) send({ type: FRAME_TYPE.PONG });
      else if (frame.type === FRAME_TYPE.MESSAGE && frame.topic !== undefined) {
        scope?.post({
          note: FRAME_TYPE.MESSAGE,
          topic: frame.topic,
          data: frame.data,
        } satisfies TSocketNote);
      } else if (frame.type === FRAME_TYPE.PRESENCE) {
        scope?.post({ note: FRAME_TYPE.PRESENCE, data: frame.data } satisfies TSocketNote);
      } else if (frame.type === FRAME_TYPE.ACK) {
        scope?.post({ note: FRAME_TYPE.ACK, data: frame.data } satisfies TSocketNote);
      }
    };
    current.onerror = () => {
      if (socket === current) lastError = 'The socket reported an error.';
    };
    current.onclose = (event) => {
      if (socket !== current) return;
      socket = null;
      stopHeartbeat();
      if (!lastError && event.code !== CLOSE_CODE.NORMAL)
        lastError = `The socket closed (${event.code ?? 'no code'}).`;
      retry();
    };
  }

  function retry() {
    const c = config!;
    cancelReconnect?.();
    if (!wanted || !online) return setStatus(REALTIME_STATUS.CLOSED);
    if (c.maxAttempts !== null && attempts >= c.maxAttempts) {
      lastError = `Gave up after ${attempts} attempts.`;
      wanted = false;
      return setStatus(REALTIME_STATUS.CLOSED);
    }
    attempts++;
    setStatus(REALTIME_STATUS.RECONNECTING);
    cancelReconnect = after(
      computeBackoff({
        base: c.retryBaseMs,
        attempts: attempts - 1,
        strategy: c.retryStrategy,
      }),
      open,
    );
  }

  function close(code: number, reason: string) {
    cancelReconnect?.();
    stopHeartbeat();
    const current = socket;
    socket = null;
    if (current) {
      setStatus(REALTIME_STATUS.CLOSING);
      current.close(code, reason);
    }
  }

  return defineProcessor<TSocketRequest, unknown>({
    setup(processorScope, value) {
      scope = processorScope;
      config = value as ISocketConfig;
      protocol = config.protocol ? fromPortable<IRealtimeProtocol>(config.protocol) : JSON_PROTOCOL;
    },

    handle(request) {
      switch (request.op) {
        case SOCKET_OP.CONNECT:
          wanted = true;
          if (request.token !== token || status === REALTIME_STATUS.CLOSED) {
            token = request.token;
            attempts = 0;
            close(CLOSE_CODE.NORMAL, 'reconnect');
            open();
          }
          return status;
        case SOCKET_OP.DISCONNECT:
          wanted = false;
          close(CLOSE_CODE.NORMAL, 'disconnect');
          setStatus(REALTIME_STATUS.CLOSED);
          return status;
        case SOCKET_OP.SUBSCRIBE:
          if (!topics.has(request.topic)) {
            topics.add(request.topic);
            send({ type: FRAME_TYPE.SUBSCRIBE, topic: request.topic });
          }
          return status;
        case SOCKET_OP.UNSUBSCRIBE:
          if (topics.delete(request.topic))
            send({ type: FRAME_TYPE.UNSUBSCRIBE, topic: request.topic });
          return status;
        case SOCKET_OP.PUBLISH: {
          const frame: IFrame = {
            type: FRAME_TYPE.PUBLISH,
            topic: request.topic,
            data: request.data,
          };
          if (request.buffer === false) return send(frame);
          if (!send(frame)) {
            buffer.push(frame);
            if (buffer.length > config!.publishBuffer) {
              buffer.shift();
              dropped++;
            }
          }
          return status;
        }
        case SOCKET_OP.ONLINE:
          online = request.online;
          if (online) {
            attempts = 0;
            cancelReconnect?.();
            open();
          } else {
            close(CLOSE_CODE.GOING_AWAY, 'offline');
            setStatus(REALTIME_STATUS.CLOSED);
          }
          return status;
        case SOCKET_OP.RESET:
          buffer.length = 0;
          dropped = 0;
          return status;
        case SOCKET_OP.STATUS:
          return { status, attempts, lastError, dropped };
        default:
          throw new SocketOperationError((request as { op: string }).op);
      }
    },

    teardown() {
      wanted = false;
      close(CLOSE_CODE.NORMAL, 'teardown');
      scope = null;
    },
  });
}
