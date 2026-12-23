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

import type {
  IRealtimeProtocol,
  IFrame,
  TSocketFactory,
  ISocketLike,
  TRealtimeStatus,
} from '../realtime.types';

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
  let status: TRealtimeStatus = 'closed';
  const topics = new Set<string>();
  const buffer: IFrame[] = [];
  let cancelReconnect: (() => void) | undefined;
  let stopPing: (() => void) | undefined;
  let cancelPong: (() => void) | undefined;

  const setStatus = (next: TRealtimeStatus) => {
    status = next;
    scope?.post({ note: 'status', status, attempts, lastError, dropped } satisfies TSocketNote);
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
        if (!send({ type: 'ping' }) || cancelPong) return;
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
    setStatus(attempts === 0 ? 'connecting' : 'reconnecting');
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
      if (c.auth === 'message' && token) send({ type: 'auth', data: token });
      for (const topic of topics) send({ type: 'subscribe', topic });
      while (buffer.length > 0 && send(buffer[0]!)) buffer.shift();
      setStatus('open');
      startHeartbeat();
    };
    current.onmessage = (event) => {
      if (socket !== current) return;
      const frame = protocol.decode(event.data as string | ArrayBuffer);
      if (!frame) return;
      cancelPong?.();
      cancelPong = undefined;
      if (frame.type === 'ping') send({ type: 'pong' });
      else if (frame.type === 'message' && frame.topic !== undefined) {
        scope?.post({
          note: 'message',
          topic: frame.topic,
          data: frame.data,
        } satisfies TSocketNote);
      } else if (frame.type === 'presence') {
        scope?.post({ note: 'presence', data: frame.data } satisfies TSocketNote);
      } else if (frame.type === 'ack') {
        scope?.post({ note: 'ack', data: frame.data } satisfies TSocketNote);
      }
    };
    current.onerror = () => {
      if (socket === current) lastError = 'The socket reported an error.';
    };
    current.onclose = (event) => {
      if (socket !== current) return;
      socket = null;
      stopHeartbeat();
      if (!lastError && event.code !== 1000)
        lastError = `The socket closed (${event.code ?? 'no code'}).`;
      retry();
    };
  }

  function retry() {
    const c = config!;
    cancelReconnect?.();
    if (!wanted || !online) return setStatus('closed');
    if (c.maxAttempts !== null && attempts >= c.maxAttempts) {
      lastError = `Gave up after ${attempts} attempts.`;
      wanted = false;
      return setStatus('closed');
    }
    attempts++;
    setStatus('reconnecting');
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
      setStatus('closing');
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
        case 'connect':
          wanted = true;
          if (request.token !== token || status === 'closed') {
            token = request.token;
            attempts = 0;
            close(1000, 'reconnect');
            open();
          }
          return status;
        case 'disconnect':
          wanted = false;
          close(1000, 'disconnect');
          setStatus('closed');
          return status;
        case 'subscribe':
          if (!topics.has(request.topic)) {
            topics.add(request.topic);
            send({ type: 'subscribe', topic: request.topic });
          }
          return status;
        case 'unsubscribe':
          if (topics.delete(request.topic)) send({ type: 'unsubscribe', topic: request.topic });
          return status;
        case 'publish': {
          const frame: IFrame = { type: 'publish', topic: request.topic, data: request.data };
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
        case 'online':
          online = request.online;
          if (online) {
            attempts = 0;
            cancelReconnect?.();
            open();
          } else {
            close(1001, 'offline');
            setStatus('closed');
          }
          return status;
        case 'reset':
          buffer.length = 0;
          dropped = 0;
          return status;
        case 'status':
          return { status, attempts, lastError, dropped };
        default:
          throw new SocketOperationError((request as { op: string }).op);
      }
    },

    teardown() {
      wanted = false;
      close(1000, 'teardown');
      scope = null;
    },
  });
}
