/**
 * @fileoverview
 * @summary The types of `@webkrnl/transport`.
 * @author MathAid
 */

import type {
  IControlInterface,
  IPacketEnvelope,
  IRetryOptions,
  IScopeRelay,
  IUnitDefinition,
  IView,
  THostKind,
} from '@webkrnl/core';

import type {
  REALTIME_STATUSES,
  REALTIME_TRANSPORTS,
  FRAME_TYPES,
  PRESENCE_STATUSES,
  SOCKET_AUTHS,
} from './realtime.const';

/**
 * @summary What the feature needs from the Realtime socket. Realtime gives it.
 * @public
 */
export interface ISocketBridge {
  /**
   * @summary The status of the socket.
   */
  readonly status: IView<TRealtimeStatus>;
  /**
   * @summary Sends a frame on a topic, without the publish buffer.
   * @example
   * Sending
   * ```ts
   * const sent = await bridge.send('platform:global', envelope);
   * ```
   * @param {string} topic The topic.
   * @param {unknown} data The data.
   * @returns {Promise<boolean>} `true` when the frame went out.
   */
  send(topic: string, data: unknown): Promise<boolean>;
  /**
   * @summary Listens to a topic. Realtime subscribes on the server, also after each reconnect.
   * @example
   * Listening
   * ```ts
   * const stop = bridge.subscribe('platform:global', (data) => receive(data));
   * ```
   * @param {string} topic The topic.
   * @param {Function} listener Gets the data of each message.
   * @returns {() => void} Stops listening.
   */
  subscribe(topic: string, listener: (data: unknown) => void): () => void;
  /**
   * @summary Listens to the acknowledgements of the server.
   * @example
   * Listening
   * ```ts
   * bridge.onAck((messageId) => outbox.delete(messageId));
   * ```
   * @param {Function} listener Gets the `messageId` of each acknowledged envelope.
   * @returns {() => void} Stops listening.
   */
  onAck(listener: (messageId: string) => void): () => void;
}

/**
 * @summary The Window relay that the feature gives to the hub (docs/ARCHITECTURE.md §20.2).
 * @description It has the shape of `WindowRelay` of `@webkrnl/transport`.
 * @public
 */
export interface IGlobalWindowRelay {
  /**
   * @summary Sends a Window envelope to the other connections of the same window id.
   * @example
   * Sending
   * ```ts
   * relay.publish(windowId, envelope);
   * ```
   * @param {string} windowId The window id.
   * @param {IPacketEnvelope} envelope The envelope.
   * @returns {void}
   */
  publish(windowId: string, envelope: IPacketEnvelope): void;
  /**
   * @summary Receives the Window envelopes of a window id.
   * @example
   * Receiving
   * ```ts
   * const stop = relay.subscribe(windowId, (envelope) => deliver(envelope));
   * ```
   * @param {string} windowId The window id.
   * @param {Function} listener Gets each envelope.
   * @returns {() => void} Stops receiving.
   */
  subscribe(windowId: string, listener: (envelope: IPacketEnvelope) => void): () => void;
  /**
   * @summary `true` while the socket is open or HTTP polling runs.
   */
  readonly connected: IView<boolean>;
}

/**
 * @summary Options of the Global transport (`createRealtime({ global })`).
 * @example
 * Example 1: The socket only
 * ```ts
 * const global: IGlobalOptions = {};
 * ```
 * @example
 * Example 2: With the HTTP fallback
 * ```ts
 * const global: IGlobalOptions = { http: 'https://rt.shop.example/global', ackTimeoutMs: 5000 };
 * ```
 * @public
 */
export interface IGlobalOptions {
  /**
   * @summary The base URL of the HTTP fallback (`<http>/publish`, `<http>/poll`). Without it, there is no fallback.
   */
  readonly http?: string;
  /**
   * @summary How long to wait for an acknowledgement before sending again, in milliseconds. The default is 10 000.
   */
  readonly ackTimeoutMs?: number;
  /**
   * @summary The largest number of envelopes in the outbox. The default is 500.
   */
  readonly maxOutbox?: number;
  /**
   * @summary How long the server may hold a poll, in milliseconds. The default is 25 000.
   */
  readonly pollTimeoutMs?: number;
}

/**
 * @summary The transport that Realtime uses now.
 * @public
 */
export type TRealtimeTransport = (typeof REALTIME_TRANSPORTS)[number];

/**
 * @summary The state of the Global transport.
 * @example
 * Example 1: Online
 * ```ts
 * // { transport: 'socket', outbox: 0, sent: 12, received: 30, dropped: 0 }
 * ```
 * @example
 * Example 2: Offline with work
 * ```ts
 * // { transport: 'none', outbox: 3, ... }
 * ```
 * @public
 */
export interface IGlobalData {
  /**
   * @summary How envelopes travel now.
   */
  transport: TRealtimeTransport;
  /**
   * @summary The envelopes that wait for an acknowledgement.
   */
  outbox: number;
  /**
   * @summary The envelopes sent, repeats included.
   */
  sent: number;
  /**
   * @summary The envelopes received and given to the Queue.
   */
  received: number;
  /**
   * @summary The envelopes dropped: invalid, expired, or out of a full outbox.
   */
  dropped: number;
}

/**
 * @summary The control interface of the Global transport.
 * @public
 */
export interface IGlobalControl {
  /**
   * @summary The commands.
   */
  readonly commands: {
    /**
     * @summary Sends the outbox now, if a transport is available.
     * @example
     * After a long pause
     * ```ts
     * await commands.flush();
     * ```
     * @returns {Promise<void>} Resolves when the run ends.
     */
    flush(): Promise<void>;
  };
  /**
   * @summary The views.
   */
  readonly views: {
    /**
     * @summary The state of the transport.
     */
    readonly state: IView<IGlobalData>;
  };
}

/**
 * @summary One envelope in the outbox.
 * @internal
 */
export interface IOutboxEntry {
  readonly id: string;
  readonly channel: string;
  readonly wire: string;
  readonly queuedAt: number;
}

/** @internal */
export interface INotificationLike extends IControlInterface {
  readonly commands: { attachRelay(relay: IScopeRelay): () => void };
}

/** @internal */
export interface IQueueLike extends IControlInterface {
  readonly commands: { ingest(envelope: IPacketEnvelope): Promise<boolean> };
}

/** @internal */
export interface IStoredOutbox {
  set(key: string, value: Omit<IOutboxEntry, 'id'>): Promise<void>;
  delete(key: string): Promise<void>;
  entries(): Promise<Array<{ key: string; value: Omit<IOutboxEntry, 'id'> }>>;
  clear(): Promise<void>;
}

/** @internal */
export interface IStorageLike extends IControlInterface {
  readonly commands: {
    collection(definition: { name: string; maxEntries?: number }): IStoredOutbox;
  };
}

/** @internal */
export interface INetworkLike extends IControlInterface {
  readonly commands: {
    request<T = unknown>(config: {
      url: string;
      method?: 'GET' | 'POST';
      body?: unknown;
      query?: Record<string, string>;
      timeoutMs?: number;
      background?: boolean;
      retry?: { readonly retries?: number };
      signal?: AbortSignal;
    }): Promise<{ readonly data: T }>;
  };
  readonly views: { readonly state: IView<{ readonly online?: boolean }> };
}

/**
 * @summary The part of Global State that Realtime uses.
 * @internal
 */
export interface IDeviceLike extends IControlInterface {
  readonly views: { readonly state: IView<{ readonly online?: boolean }> };
}

/**
 * @summary The part of Auth that Realtime uses.
 * @internal
 */
export interface IAuthLike extends IControlInterface {
  readonly commands: { accessToken(): string | null };
  readonly views: {
    readonly state: IView<{ readonly status?: string; readonly expiresAt?: number | null }>;
  };
}

/**
 * @summary The type of a frame of the wire protocol.
 * @public
 */
export type TFrameType = (typeof FRAME_TYPES)[number];

/**
 * @summary One message of the Realtime protocol.
 * @example
 * Example 1: A subscription
 * ```ts
 * const frame: IFrame = { type: 'subscribe', topic: 'chat' };
 * ```
 * @example
 * Example 2: Presence
 * ```ts
 * const frame: IFrame = { type: 'presence', data: { peer: 'u2', status: 'away' } };
 * ```
 * @public
 */
export interface IFrame {
  /**
   * @summary The kind of frame.
   */
  readonly type: TFrameType;
  /**
   * @summary The topic, for subscribe, unsubscribe, publish and message.
   */
  readonly topic?: string;
  /**
   * @summary The data: the message, the presence of a peer, or the token for `auth`.
   */
  readonly data?: unknown;
}

/**
 * @summary Turns frames into socket data and back. Both functions run in the processor, so they must be self-contained.
 * @example
 * Example 1: The default
 * ```ts
 * const protocol: IRealtimeProtocol = { encode: (frame) => JSON.stringify(frame), decode: (raw) => JSON.parse(String(raw)) };
 * ```
 * @example
 * Example 2: A server with another shape
 * ```ts
 * const protocol: IRealtimeProtocol = {
 *   encode: (f) => JSON.stringify({ op: f.type, ch: f.topic, d: f.data }),
 *   decode: (raw) => { const m = JSON.parse(String(raw)); return { type: m.op, topic: m.ch, data: m.d }; },
 * };
 * ```
 * @public
 */
export interface IRealtimeProtocol {
  /**
   * @summary Turns a frame into socket data.
   * @example
   * Encoding
   * ```ts
   * encode: (frame) => JSON.stringify(frame)
   * ```
   * @param {IFrame} frame The frame.
   * @returns {string | ArrayBuffer} The data to send.
   */
  encode(frame: IFrame): string | ArrayBuffer;
  /**
   * @summary Turns socket data into a frame, or `null` to ignore it.
   * @example
   * Decoding
   * ```ts
   * decode: (raw) => JSON.parse(String(raw))
   * ```
   * @param {string | ArrayBuffer} raw The data that arrived.
   * @returns {IFrame | null} The frame.
   */
  decode(raw: string | ArrayBuffer): IFrame | null;
}

/**
 * @summary The part of a `WebSocket` that the processor uses. Tests give a fake.
 * @public
 */
export interface ISocketLike {
  /**
   * @summary The state: 0 connecting, 1 open, 2 closing, 3 closed.
   */
  readonly readyState: number;
  /**
   * @summary Sends data.
   * @example
   * Sending
   * ```ts
   * socket.send('{"type":"ping"}');
   * ```
   * @param {string | ArrayBuffer} data The data.
   * @returns {void}
   */
  send(data: string | ArrayBuffer): void;
  /**
   * @summary Closes the socket.
   * @example
   * Closing
   * ```ts
   * socket.close(1000, 'bye');
   * ```
   * @param {number} [code] The close code.
   * @param {string} [reason] The reason.
   * @returns {void}
   */
  close(code?: number, reason?: string): void;
  /**
   * @summary Called when the socket opens.
   */
  onopen: ((event: unknown) => void) | null;
  /**
   * @summary Called with each message.
   */
  onmessage: ((event: { readonly data: unknown }) => void) | null;
  /**
   * @summary Called when the socket closes.
   */
  onclose: ((event: { readonly code?: number; readonly reason?: string }) => void) | null;
  /**
   * @summary Called on an error.
   */
  onerror: ((event: unknown) => void) | null;
}

/**
 * @summary Makes a socket. The default is `new WebSocket(url, protocols)`.
 * @public
 */
export type TSocketFactory = (url: string, protocols?: string | string[]) => ISocketLike;

/**
 * @summary The status of the socket.
 * @public
 */
export type TRealtimeStatus = (typeof REALTIME_STATUSES)[number];

/**
 * @summary The presence of a user.
 * @public
 */
export type TPresenceStatus = (typeof PRESENCE_STATUSES)[number];

/**
 * @summary The presence of one peer.
 * @public
 */
export interface IPresence {
  /**
   * @summary `online`, `away` or `offline`.
   */
  readonly status: TPresenceStatus;
  /**
   * @summary When the peer last sent news, in Unix milliseconds.
   */
  readonly lastSeen: number;
}

/**
 * @summary The state of Realtime.
 * @example
 * Example 1: Open
 * ```ts
 * // { host: 'dedicated', status: 'open', attempts: 0, lastError: null, topics: ['chat'], presence: { u2: { status: 'online', lastSeen: 1700000000000 } }, dropped: 0 }
 * ```
 * @example
 * Example 2: Reconnecting
 * ```ts
 * // { status: 'reconnecting', attempts: 3, lastError: 'The socket closed (1006).', ... }
 * ```
 * @public
 */
export interface IRealtimeData {
  /**
   * @summary The host of the socket processor, or `null` before it starts.
   */
  host: THostKind | null;
  /**
   * @summary The status of the socket.
   */
  status: TRealtimeStatus;
  /**
   * @summary The reconnect attempts since the last open.
   */
  attempts: number;
  /**
   * @summary The last error, or `null`.
   */
  lastError: string | null;
  /**
   * @summary The topics with at least one listener.
   */
  topics: string[];
  /**
   * @summary The peers, by id.
   */
  presence: Record<string, IPresence>;
  /**
   * @summary The published messages that the full buffer dropped.
   */
  dropped: number;
}

/**
 * @summary The payload of `realtime:connection-changed`.
 * @public
 */
export interface IConnectionChanged {
  /**
   * @summary The status before.
   */
  readonly from: TRealtimeStatus;
  /**
   * @summary The status now.
   */
  readonly to: TRealtimeStatus;
  /**
   * @summary The reconnect attempts.
   */
  readonly attempts: number;
}

/**
 * @summary The payload of `realtime:message`, for topics subscribed with `broadcast: true`.
 * @public
 */
export interface IRealtimeMessage {
  /**
   * @summary The topic.
   */
  readonly topic: string;
  /**
   * @summary The data.
   */
  readonly data: unknown;
  /**
   * @summary When it arrived, in Unix milliseconds.
   */
  readonly receivedAt: number;
}

/**
 * @summary Where the socket sends the token: in the URL query, or in the first message.
 * @public
 */
export type TSocketAuth = (typeof SOCKET_AUTHS)[number];

/**
 * @summary Options of {@linkcode createRealtime}.
 * @example
 * Example 1: An app
 * ```ts
 * createRealtime({ url: 'wss://rt.shop.example/socket', auth: 'message' });
 * ```
 * @example
 * Example 2: A test with a fake socket, on the main thread
 * ```ts
 * createRealtime({ url: 'ws://test', hosts: ['virtual'], socket: (url) => new FakeSocket(url) });
 * ```
 * @public
 */
export interface IRealtimeOptions {
  /**
   * @summary The URL of the socket server.
   */
  readonly url: string;
  /**
   * @summary The WebSocket subprotocols.
   */
  readonly protocols?: string | string[];
  /**
   * @summary The hosts to try, in order. The default is `['dedicated', 'virtual']`.
   */
  readonly hosts?: readonly THostKind[];
  /**
   * @summary Makes the socket on the main thread. A worker always uses `WebSocket`.
   */
  readonly socket?: TSocketFactory;
  /**
   * @summary The protocol. The default is JSON frames.
   */
  readonly protocol?: IRealtimeProtocol;
  /**
   * @summary How the access token of Auth reaches the server: in the first frame, in the URL, or not at all (the default).
   * @description Prefer `message`: a URL can end up in the logs of servers and proxies, and a frame does not.
   */
  readonly auth?: TSocketAuth | false;
  /**
   * @summary Connects at start. The default is `true`.
   */
  readonly autoConnect?: boolean;
  /**
   * @summary The time between pings, in milliseconds. The default is 25 000.
   */
  readonly heartbeatMs?: number;
  /**
   * @summary How long to wait for a pong, in milliseconds. The default is 10 000.
   */
  readonly heartbeatTimeoutMs?: number;
  /**
   * @summary The reconnections after a dropped or refused socket (CC-09).
   * @description The defaults are no limit (`Infinity`), a first wait of 500
   * milliseconds and the `exponential-jitter` strategy. After the last retry,
   * Realtime gives up until `connect()`.
   */
  readonly retry?: IRetryOptions;
  /**
   * @summary The reconnect attempts before Realtime gives up. The default is no limit.
   * @deprecated Use `retry: { retries }` (CC-09). When both are set, `retry.retries` wins. A later release removes it.
   */
  readonly maxAttempts?: number;
  /**
   * @summary The base wait of the reconnect backoff, in milliseconds. The default is 500.
   * @deprecated Use `retry: { baseMs }` (CC-09). When both are set, `retry.baseMs` wins. A later release removes it.
   */
  readonly retryBaseMs?: number;
  /**
   * @summary The published messages kept while disconnected. The default is 100.
   */
  readonly publishBuffer?: number;
  /**
   * @summary How long a peer without news stays present, in milliseconds. The default is 60 000.
   */
  readonly presenceTimeoutMs?: number;
  /**
   * @summary Turns on the Global transport: Global broadcasts and the Window relay through the server (docs/ARCHITECTURE.md §20).
   */
  readonly global?: IGlobalOptions;
  /**
   * @summary Extra features of the subsystem (ARCHITECTURE §24.5).
   * @description A feature brings its own state, processors and features. It
   * cannot replace a built-in feature (`FeatureConflictError`). To switch a
   * built-in feature off, use the kernel option `disabled`.
   */
  readonly features?: readonly IUnitDefinition[];
}

/**
 * @summary The control interface of Realtime.
 * @public
 */
export interface IRealtimeControl {
  /**
   * @summary The commands.
   */
  readonly commands: {
    /**
     * @summary Opens the socket, or opens it again with the current token.
     * @example
     * After a sign-in
     * ```ts
     * await commands.connect();
     * ```
     * @returns {Promise<void>} Resolves when the processor started to connect.
     */
    connect(): Promise<void>;
    /**
     * @summary Closes the socket. It does not reconnect until `connect`.
     * @example
     * At sign-out
     * ```ts
     * await commands.disconnect();
     * ```
     * @returns {Promise<void>} Resolves when the processor closed the socket.
     */
    disconnect(): Promise<void>;
    /**
     * @summary Listens to a topic. The first listener subscribes on the server.
     * @example
     * A chat room
     * ```ts
     * const stop = commands.subscribe('chat:42', (data) => render(data));
     * ```
     * @param {string} topic The topic.
     * @param {Function} listener Gets the data of each message.
     * @param {object} [options] `broadcast: true` also sends each message as `realtime:message`.
     * @returns {() => void} Stops listening. The last one unsubscribes on the server.
     */
    subscribe(
      topic: string,
      listener: (data: unknown) => void,
      options?: { readonly broadcast?: boolean },
    ): () => void;
    /**
     * @summary Sends data to a topic. While disconnected, it waits in a bounded buffer.
     * @example
     * Sending a chat message
     * ```ts
     * await commands.publish('chat:42', { text: 'hi' });
     * ```
     * @param {string} topic The topic.
     * @param {unknown} data The data. It must be structured-cloneable.
     * @returns {Promise<void>} Resolves when the processor sent or buffered it.
     */
    publish(topic: string, data: unknown): Promise<void>;
    /**
     * @summary Returns the presence of one peer, or `undefined`.
     * @example
     * A status dot
     * ```ts
     * commands.presence('u2')?.status; // 'online'
     * ```
     * @param {string} peer The id of the peer.
     * @returns {IPresence | undefined} The presence.
     */
    presence(peer: string): IPresence | undefined;
    /**
     * @summary Returns the Window relay of the Global transport, or `null` without the option `global`.
     * @description The window transport of `@webkrnl/transport` uses it (docs/ARCHITECTURE.md §20.2).
     * @example
     * In the hub
     * ```ts
     * client.setRelay(realtime.commands.windowRelay());
     * ```
     * @returns {IGlobalWindowRelay | null} The relay.
     */
    windowRelay(): IGlobalWindowRelay | null;
  };
  /**
   * @summary The views.
   */
  readonly views: {
    /**
     * @summary The state of Realtime.
     */
    readonly state: IView<IRealtimeData>;
  };
}

/**
 * @summary Options of {@linkcode runConformance}.
 * @public
 */
export interface IConformanceOptions {
  /**
   * @summary The socket URL of the server.
   */
  readonly url: string;
  /**
   * @summary The base URL of the HTTP endpoints. Without it, the HTTP rules are skipped.
   */
  readonly http?: string;
  /**
   * @summary An access token. Each socket sends it in an \`auth\` frame first.
   */
  readonly token?: string;
  /**
   * @summary Makes a socket. The default is \`new WebSocket(url)\`.
   */
  readonly socket?: (url: string) => ISocketLike;
  /**
   * @summary The \`fetch\` function for the HTTP rules. The default is the global \`fetch\`.
   */
  readonly fetch?: typeof fetch;
  /**
   * @summary How long to wait for each expected frame, in milliseconds. The default is 2 000.
   */
  readonly timeoutMs?: number;
}

/**
 * @summary The result of one rule.
 * @example
 * Example 1: A pass
 * ```ts
 * // { rule: 'ack', passed: true, detail: 'The server acknowledged the envelope.' }
 * ```
 * @example
 * Example 2: A failure
 * ```ts
 * // { rule: 'refuse', passed: false, detail: 'The server forwarded an invalid envelope.' }
 * ```
 * @public
 */
export interface IConformanceResult {
  /**
   * @summary The rule: \`ping\`, \`ack\`, \`forward\`, \`window\`, \`refuse\`, \`http-publish\` or \`http-poll\`.
   */
  readonly rule: string;
  /**
   * @summary Tells if the server follows the rule.
   */
  readonly passed: boolean;
  /**
   * @summary What happened.
   */
  readonly detail: string;
}
