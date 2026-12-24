/**
 * @fileoverview
 * @summary The types of `@webkrnl/server-core`.
 * @author MathAid
 */

import type { RESERVED_PREFIX, SERVER_FRAME_TYPES } from './server-core.const';

/**
 * @summary The reserved topics of the protocol.
 * @description They start with `platform:`. The protocol defines `platform:global`
 * and `platform:window:<id>` with a non-empty id. The others are refused.
 * @example
 * Example 1: A reserved topic
 * ```ts
 * const topic: TReservedTopic = 'platform:global';
 * ```
 * @example
 * Example 2: An application topic
 * ```ts
 * const topic: string = 'chat:room-1';
 * ```
 * @public
 */
export type TReservedTopic<S extends string = string> = `${typeof RESERVED_PREFIX}${S}`;
/**
 * @summary The reserved topics that the protocol defines.
 * @description `platform:global` and `platform:window:<id>` with a non-empty id.
 * @example
 * Example 1: A Global broadcast
 * ```ts
 * const topic: TGlobalTopic = 'platform:global';
 * ```
 * @example
 * Example 2: A Window relay
 * ```ts
 * const topic: TWindowTopic = 'platform:window:w-1';
 * ```
 * @public
 */
export type TGlobalTopic = TReservedTopic<'global'>;
/**
 * @summary The reserved topics of the Window relay.
 * @description They start with `platform:window:` and have a non-empty id.
 * @example
 * Example 1: A Window relay
 * ```ts
 * const topic: TWindowTopic = 'platform:window:w-1';
 * ```
 * @example
 * Example 2: An unknown reserved topic
 * ```ts
 * const topic: string = 'platform:other';
 * ```
 * @public
 */
export type TWindowTopic = TReservedTopic<`window:${string}`>;

/**
 * @summary The user that a connection or an HTTP request belongs to.
 * @description The application returns it from `authenticate`. The handler
 * uses `userId` as the audience of the reserved topics.
 * @example
 * Example 1: A signed-in user
 * ```ts
 * const identity: IServerIdentity = { userId: 'u-42' };
 * ```
 * @example
 * Example 2: An anonymous session from a cookie
 * ```ts
 * const identity: IServerIdentity = { userId: `anonymous:${sessionId}` };
 * ```
 * @public
 */
export interface IServerIdentity {
  /**
   * @summary The id of the user.
   * @description Connections with the same id share Global broadcasts and window ids.
   */
  readonly userId: string;
}

/**
 * @summary The input of `authenticate`.
 * @description
 * `token` comes from the `Authorization: Bearer` header, the `access_token`
 * query parameter or the `auth` frame, in this order. It is `null` when the
 * client gave none. `request` is the upgrade request of a socket, or the HTTP
 * request, so the application can read a cookie.
 * @example
 * Example 1: A token
 * ```ts
 * authenticate: async ({ token }) => (token ? await verify(token) : null),
 * ```
 * @example
 * Example 2: A session cookie
 * ```ts
 * authenticate: ({ request }) => sessionOf(request.headers.get('cookie')),
 * ```
 * @public
 */
export interface IAuthenticateInput {
  /**
   * @summary The access token, or `null`.
   */
  readonly token: string | null;
  /**
   * @summary The upgrade request of the socket, or the HTTP request.
   */
  readonly request: Request;
}

/**
 * @summary The input of the `audience` option.
 * @example
 * Example 1: The default, the same user
 * ```ts
 * audience: ({ identity }) => identity.userId,
 * ```
 * @example
 * Example 2: A chat room that every member shares
 * ```ts
 * audience: ({ topic, identity }) => (canJoin(identity, topic) ? topic : null),
 * ```
 * @public
 */
export interface IAudienceInput {
  /**
   * @summary The application topic.
   */
  readonly topic: string;
  /**
   * @summary The user of the connection.
   */
  readonly identity: IServerIdentity;
}

/**
 * @summary A socket, as a binding gives it to the handler.
 * @description The binding wraps the WebSocket of its runtime.
 * @example
 * Example 1: A socket of the `ws` package
 * ```ts
 * const socket: IServerSocket = { send: (text) => ws.send(text), close: (code, reason) => ws.close(code, reason) };
 * ```
 * @example
 * Example 2: A socket of Deno
 * ```ts
 * const socket: IServerSocket = { send: (text) => ws.send(text), close: (code, reason) => ws.close(code, reason) };
 * ```
 * @public
 */
export interface IServerSocket {
  /**
   * @summary Sends one text frame.
   * @example
   * A pong
   * ```ts
   * socket.send('{"type":"pong"}');
   * ```
   * @param {string} text The frame.
   */
  send(text: string): void;
  /**
   * @summary Closes the socket.
   * @example
   * A refused token
   * ```ts
   * socket.close(4401, 'The token was refused.');
   * ```
   * @param {number} code The close code.
   * @param {string} reason The reason.
   */
  close(code: number, reason: string): void;
}

/**
 * @summary One open socket, as the handler sees it.
 * @description The binding calls `receive` for each text frame, and
 * `closed` once, when the socket closes.
 * @example
 * Example 1: In a binding
 * ```ts
 * const connection = core.connect(socket, request);
 * ws.on('message', (data) => connection.receive(String(data)));
 * ws.on('close', () => connection.closed());
 * ```
 * @example
 * Example 2: The id
 * ```ts
 * console.log(connection.id); // a UUID
 * ```
 * @public
 */
export interface IServerConnection {
  /**
   * @summary The id of the connection, unique across the processes.
   */
  readonly id: string;
  /**
   * @summary Gives the handler one text frame of the socket.
   * @example
   * A frame
   * ```ts
   * connection.receive('{"type":"ping"}');
   * ```
   * @param {string} text The frame.
   */
  receive(text: string): void;
  /**
   * @summary Tells the handler that the socket closed.
   * @example
   * In the close event
   * ```ts
   * ws.on('close', () => connection.closed());
   * ```
   */
  closed(): void;
}

/**
 * @summary A message on the bus: one accepted publish.
 * @description
 * `audience` is the key that a subscriber must have (the user id for a
 * reserved topic). `origin` is the id of the sending connection, or `null`
 * for an HTTP publish. `reserved` is `true` for `platform:global` and the
 * window topics, which also go to the poll log.
 * @example
 * Example 1: A Global broadcast
 * ```ts
 * // { topic: 'platform:global', audience: 'u-42', data: { v: 1, ... }, origin: '3f2c...', reserved: true }
 * ```
 * @example
 * Example 2: Through Redis
 * ```ts
 * publish: (message) => redis.publish('webkrnl', JSON.stringify(message)),
 * ```
 * @public
 */
export interface IBusMessage {
  /**
   * @summary The topic.
   */
  readonly topic: string;
  /**
   * @summary The audience key that a subscriber must have.
   */
  readonly audience: string;
  /**
   * @summary The data, exactly as the client sent it.
   */
  readonly data: unknown;
  /**
   * @summary The id of the sending connection, or `null` for an HTTP publish.
   */
  readonly origin: string | null;
  /**
   * @summary `true` for a reserved topic.
   */
  readonly reserved: boolean;
}

/**
 * @summary The port that carries accepted messages between processes.
 * @description
 * Each core sends each accepted message with `publish`, and delivers to its
 * own connections only what `subscribe` gives back, so one process and many
 * processes take the same path. `createMemoryBus` is the implementation in
 * memory. An adapter for Redis, NATS or Durable Objects implements the same
 * two methods.
 * @example
 * Example 1: Two cores in one process
 * ```ts
 * const bus = createMemoryBus();
 * const a = createServerCore({ authenticate, bus });
 * const b = createServerCore({ authenticate, bus });
 * ```
 * @example
 * Example 2: Redis
 * ```ts
 * const bus: IServerBus = {
 *   publish: (message) => void redis.publish('webkrnl', JSON.stringify(message)),
 *   subscribe: (listener) => subscriber.on('message', (_channel, text) => listener(JSON.parse(text))),
 * };
 * ```
 * @public
 */
export interface IServerBus {
  /**
   * @summary Sends a message to every core, this one included.
   * @description A rejected promise means that the message did not go: the handler does not acknowledge it.
   * @example
   * In memory
   * ```ts
   * bus.publish({ topic: 'platform:global', audience: 'u-42', data, origin: null, reserved: true });
   * ```
   * @param {IBusMessage} message The message.
   * @returns {void | Promise<void>} Nothing, or a promise that settles when the message went.
   */
  publish(message: IBusMessage): void | Promise<void>;
  /**
   * @summary Calls `listener` with each message of the bus.
   * @example
   * In a core
   * ```ts
   * const stop = bus.subscribe((message) => deliver(message));
   * ```
   * @param {(message: IBusMessage) => void} listener Gets each message.
   * @returns {() => void} Stops the subscription.
   */
  subscribe(listener: (message: IBusMessage) => void): () => void;
}

/**
 * @summary Options for {@linkcode createServerCore}.
 *
 * @description
 * `authenticate` is required: the handler has no fixed scheme (owner
 * decision, CC-23). The other options have the defaults of
 * {@linkcode SERVER_CORE_DEFAULTS}.
 *
 * @example
 * Example 1: A token that the application checks
 * ```ts
 * createServerCore({ authenticate: async ({ token }) => (token ? { userId: await userOf(token) } : null) });
 * ```
 *
 * @example
 * Example 2: Rooms for an application topic, and a shorter poll
 * ```ts
 * createServerCore({ authenticate, audience: ({ topic }) => topic, pollTimeoutMs: 10_000 });
 * ```
 *
 * @public
 */
export interface IServerCoreOptions {
  /**
   * @summary Finds the user of a socket or an HTTP request.
   * @description Returns `{ userId }`, or `null` to refuse. A promise is allowed. An error counts as a refusal, and goes to `onError`.
   */
  readonly authenticate: (
    input: IAuthenticateInput,
  ) => IServerIdentity | null | Promise<IServerIdentity | null>;
  /**
   * @summary The audience key of an application topic, or `null` to refuse the topic.
   * @description The default is the id of the user, so a message of an application topic stays with the user.
   */
  readonly audience?: (input: IAudienceInput) => string | null;
  /**
   * @summary The port that carries messages between processes.
   * @description The default is a bus in memory for this core alone.
   */
  readonly bus?: IServerBus;
  /**
   * @summary The path of the socket. The default is `/socket`.
   */
  readonly socketPath?: string;
  /**
   * @summary The base path of the HTTP fallback. The default is `/global`.
   */
  readonly httpPath?: string;
  /**
   * @summary The time that a socket has to authenticate, in milliseconds. The default is 5 000.
   */
  readonly authTimeoutMs?: number;
  /**
   * @summary The longest wait of a poll, in milliseconds. The default is 25 000.
   */
  readonly pollTimeoutMs?: number;
  /**
   * @summary The largest frame, in bytes. The default is 1 MiB.
   * @description A larger frame closes the socket with code 1009.
   */
  readonly maxFrameBytes?: number;
  /**
   * @summary The number of envelopes that the poll log keeps. The default is 1 000.
   */
  readonly maxLog?: number;
  /**
   * @summary How long the poll log keeps an envelope, in milliseconds. The default is 60 000.
   */
  readonly logTtlMs?: number;
  /**
   * @summary Gets each error of the application code (`authenticate`, `audience`, the bus) and of a socket.
   */
  readonly onError?: (error: unknown) => void;
  /**
   * @summary The clock, in Unix milliseconds. The default is `Date.now`.
   */
  readonly now?: () => number;
}

/**
 * @summary The handler of the Global wire protocol.
 *
 * @description
 * A binding calls `connect` for each socket and `handleHttp` for each HTTP
 * request. `socketPath` and `httpPath` tell the binding which paths belong to
 * WebKrnl.
 *
 * @example
 * Example 1: In a binding
 * ```ts
 * if (new URL(request.url).pathname === core.socketPath) upgrade(request);
 * else return (await core.handleHttp(request)) ?? next(request);
 * ```
 *
 * @example
 * Example 2: Stopping
 * ```ts
 * await core.close();
 * ```
 *
 * @public
 */
export interface IServerCore {
  /**
   * @summary The path of the socket.
   */
  readonly socketPath: string;
  /**
   * @summary The base path of the HTTP fallback.
   */
  readonly httpPath: string;
  /**
   * @summary The largest frame, in bytes. A binding gives it to its WebSocket server.
   */
  readonly maxFrameBytes: number;
  /**
   * @summary The number of open connections.
   */
  readonly size: number;
  /**
   * @summary Starts a connection for a socket that opened.
   * @example
   * In a binding
   * ```ts
   * const connection = core.connect({ send, close }, request);
   * ```
   * @param {IServerSocket} socket The socket.
   * @param {Request} request The upgrade request (its URL and its headers).
   * @returns {IServerConnection} The connection, which the binding feeds.
   */
  connect(socket: IServerSocket, request: Request): IServerConnection;
  /**
   * @summary Answers a request of the HTTP fallback.
   * @description `POST <httpPath>/publish` and `GET <httpPath>/poll`. Another path gives `null`.
   * @example
   * With a fallback of the application
   * ```ts
   * return (await core.handleHttp(request)) ?? app(request);
   * ```
   * @param {Request} request The request.
   * @returns {Promise<Response | null>} The response, or `null` for a path that is not of WebKrnl.
   */
  handleHttp(request: Request): Promise<Response | null>;
  /**
   * @summary Closes every connection and answers every waiting poll.
   * @description After it, a new socket closes at once and a request gets `503`.
   * @example
   * At shutdown
   * ```ts
   * process.on('SIGTERM', () => void core.close());
   * ```
   * @returns {Promise<void>} Resolves when everything is closed.
   */
  close(): Promise<void>;
}

/**
 * @summary A frame type of the protocol.
 * @internal
 */
export type TServerFrameType = (typeof SERVER_FRAME_TYPES)[number];

/**
 * @summary One frame of the protocol, after `JSON.parse`.
 * @internal
 */
export interface IServerFrame {
  readonly type: string;
  readonly topic?: string;
  readonly data?: unknown;
}

/**
 * @summary One envelope of the poll log.
 * @internal
 */
export interface IPollEntry {
  readonly seq: number;
  readonly at: number;
  readonly channel: string;
  readonly audience: string;
  readonly envelope: unknown;
}

/**
 * @summary The poll log: the last envelopes of the reserved topics, for the HTTP fallback.
 * @internal
 */
export interface IPollLog {
  /** @summary The sequence number of the last envelope (0 before the first). */
  readonly last: number;
  /** @summary Adds an envelope, and removes the old ones. */
  append(entry: Omit<IPollEntry, 'seq' | 'at'>): void;
  /** @summary The envelopes after a cursor, on the channels, for an audience. */
  after(cursor: number, channels: ReadonlySet<string>, audience: string): IPollEntry[];
}

/**
 * @summary The state of one connection inside the handler.
 * @internal
 */
export interface IConnectionState {
  /** @summary The id of the connection. */
  readonly id: string;
  /** @summary The socket of the binding. */
  readonly socket: IServerSocket;
  /** @summary The upgrade request. */
  readonly request: Request;
  /** @summary The user, or `null` before the authentication. */
  identity: IServerIdentity | null;
  /** @summary The subscribed topics, each with its audience key. */
  readonly subscriptions: Map<string, string>;
  /** @summary The frames that wait for the identity. */
  readonly pending: IServerFrame[];
  /** @summary `false` after the socket closed. */
  open: boolean;
  /** @summary The frames of the connection run one after the other. */
  chain: Promise<void>;
  /** @summary Stops the timer of the authentication. */
  stopTimer: (() => void) | null;
}
