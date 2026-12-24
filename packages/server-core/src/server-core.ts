/**
 * @fileoverview
 * @summary The server handler of the Global wire protocol: runtime neutral, for the runtime bindings.
 * @description
 * Implements docs/ARCHITECTURE.md §25.1 and the contract of
 * docs/WIRE-PROTOCOL.md. A binding gives each socket to `connect`, and each
 * HTTP request to `handleHttp`. The handler authenticates each connection
 * with the function of the application, keeps the subscriptions, checks each
 * envelope, forwards it to its audience through the bus, and acknowledges it.
 *
 * ```text
 *   socket frames                         handler                               bus
 *   auth  ----> authenticate({ token, request }) --> { userId } | null (close 4401)
 *   ping  ----> pong
 *   subscribe topic ----> audience key (userId, or the `audience` option)
 *   publish platform:* --> decodeWire, scope fits --> bus.publish --> ack
 *   publish other topic --> audience key ----------> bus.publish
 *                                                    bus --> every core --> subscribers with the key,
 *                                                                           not the sender
 *   POST <httpPath>/publish, GET <httpPath>/poll  (the poll log keeps the reserved envelopes)
 *   ```
 *
 * @example
 * With the binding of Node
 * ```ts
 * import { createServerCore } from '@webkrnl/server-core';
 * import { attachWebKrnl } from '@webkrnl/server-node';
 *
 * const core = createServerCore({ authenticate: async ({ token }) => (token ? { userId: await userOf(token) } : null) });
 * attachWebKrnl(httpServer, core);
 * ```
 *
 * @author MathAid
 */

import { after } from '@webkrnl/core';

import { createMemoryBus } from './bus/bus';
import {
  MAX_PENDING_FRAMES,
  SERVER_CLOSE_CODE,
  SERVER_CORE_DEFAULTS,
  SERVER_FRAME_TYPE,
} from './server-core.const';
import { ServerCoreOptionsError } from './server-core.error';
import {
  envelopeProblem,
  isKnownReservedTopic,
  isReservedTopic,
  serverCoreOptionsProblem,
} from './server-core.schema';
import type {
  IBusMessage,
  IConnectionState,
  IServerConnection,
  IServerCore,
  IServerCoreOptions,
  IServerFrame,
  IServerIdentity,
  IServerSocket,
} from './server-core.types';
import { createPollLog, isTooLarge, tokenOf } from './server-core.utils';

/** The `messageId` of an envelope that passed `envelopeProblem`. */
const messageIdOf = (envelope: unknown) =>
  (envelope as { metadata: { messageId: string } }).metadata.messageId;

/**
 * @summary Creates the handler of the Global wire protocol.
 *
 * @description
 * The handler has no fixed scheme of authentication: `authenticate` of the
 * application finds the user of each socket and each HTTP request (owner
 * decision, CC-23). A Global broadcast goes to the other connections of the
 * same user, a window envelope to the other connections of the same user on
 * the same window id, and an application topic to the subscribers with the
 * same audience key. The handler never sends a message back to its sender.
 *
 * @example
 * Example 1: A token that the application checks
 * ```ts
 * const core = createServerCore({
 *   authenticate: async ({ token }) => (token ? { userId: await userOf(token) } : null),
 * });
 * ```
 *
 * @example
 * Example 2: Two processes with Redis
 * ```ts
 * const core = createServerCore({ authenticate, bus: redisBus });
 * ```
 *
 * @param {IServerCoreOptions} options `authenticate`, and the optional audience, bus, paths, limits and clock.
 * @returns {IServerCore} The handler.
 * @throws {ServerCoreOptionsError} When an option is not valid.
 *
 * @public
 */
export function createServerCore(options: IServerCoreOptions): IServerCore {
  const problem = serverCoreOptionsProblem(options);
  if (problem) throw new ServerCoreOptionsError(problem.option, problem.reason);
  const socketPath = options.socketPath ?? SERVER_CORE_DEFAULTS.socketPath;
  const httpPath = options.httpPath ?? SERVER_CORE_DEFAULTS.httpPath;
  const authTimeoutMs = options.authTimeoutMs ?? SERVER_CORE_DEFAULTS.authTimeoutMs;
  const pollTimeoutMs = options.pollTimeoutMs ?? SERVER_CORE_DEFAULTS.pollTimeoutMs;
  const maxFrameBytes = options.maxFrameBytes ?? SERVER_CORE_DEFAULTS.maxFrameBytes;
  const now = options.now ?? Date.now;
  const bus = options.bus ?? createMemoryBus();
  const log = createPollLog({
    maxLog: options.maxLog ?? SERVER_CORE_DEFAULTS.maxLog,
    ttlMs: options.logTtlMs ?? SERVER_CORE_DEFAULTS.logTtlMs,
    now,
  });
  const connections = new Map<string, IConnectionState>();
  const pollWaiters = new Set<() => void>();
  let stopped = false;

  const report = (error: unknown) => {
    try {
      options.onError?.(error);
    } catch {
      // The reporter of the application failed too: nothing more can report it.
    }
  };
  const send = (state: IConnectionState, frame: IServerFrame) => {
    try {
      state.socket.send(JSON.stringify(frame));
    } catch (error) {
      report(error);
    }
  };
  const cleanup = (state: IConnectionState) => {
    state.open = false;
    state.stopTimer?.();
    state.stopTimer = null;
    state.pending.length = 0;
    state.subscriptions.clear();
    connections.delete(state.id);
  };
  const closeSocket = (state: IConnectionState, code: number, reason: string) => {
    if (!state.open) return;
    cleanup(state);
    try {
      state.socket.close(code, reason);
    } catch (error) {
      report(error);
    }
  };
  /**
   * Runs the tasks of one connection one after the other, so the order of the frames holds.
   * It checks that the socket is open before each task. A task checks again after each
   * `await`, because the socket can close while it waits.
   */
  const enqueue = (state: IConnectionState, task: () => void | Promise<void>) => {
    state.chain = state.chain.then(() => (state.open ? task() : undefined)).catch(report);
  };

  const identify = async (
    token: string | null,
    request: Request,
  ): Promise<IServerIdentity | null> => {
    try {
      const identity = await options.authenticate({ token, request });
      return identity && typeof identity.userId === 'string' && identity.userId ? identity : null;
    } catch (error) {
      report(error);
      return null;
    }
  };
  const audienceOf = (topic: string, identity: IServerIdentity): string | null => {
    if (isReservedTopic(topic)) return isKnownReservedTopic(topic) ? identity.userId : null;
    if (!options.audience) return identity.userId;
    try {
      const key = options.audience({ topic, identity });
      return typeof key === 'string' && key ? key : null;
    } catch (error) {
      report(error);
      return null;
    }
  };
  const publish = async (message: IBusMessage): Promise<boolean> => {
    try {
      await bus.publish(message);
      return true;
    } catch (error) {
      report(error);
      return false;
    }
  };

  // Every accepted message comes back from the bus, also the messages of this core.
  const stopBus = bus.subscribe((message) => {
    if (message.reserved) {
      log.append({ channel: message.topic, audience: message.audience, envelope: message.data });
      for (const wake of [...pollWaiters]) wake();
    }
    for (const state of connections.values()) {
      if (state.id === message.origin || !state.open) continue;
      if (state.subscriptions.get(message.topic) !== message.audience) continue;
      send(state, { type: SERVER_FRAME_TYPE.MESSAGE, topic: message.topic, data: message.data });
    }
  });

  const handle = async (state: IConnectionState, frame: IServerFrame) => {
    const identity = state.identity!;
    const topic = typeof frame.topic === 'string' && frame.topic ? frame.topic : null;
    if (frame.type === SERVER_FRAME_TYPE.SUBSCRIBE && topic) {
      const key = audienceOf(topic, identity);
      if (key !== null) state.subscriptions.set(topic, key);
    } else if (frame.type === SERVER_FRAME_TYPE.UNSUBSCRIBE && topic) {
      state.subscriptions.delete(topic);
    } else if (frame.type === SERVER_FRAME_TYPE.PUBLISH && topic) {
      if (isReservedTopic(topic)) {
        if (envelopeProblem(topic, frame.data) !== null) return; // refused: no forward, no ack
        const sent = await publish({
          topic,
          audience: identity.userId,
          data: frame.data,
          origin: state.id,
          reserved: true,
        });
        if (sent && state.open) {
          send(state, { type: SERVER_FRAME_TYPE.ACK, data: messageIdOf(frame.data) });
        }
        return;
      }
      const key = audienceOf(topic, identity);
      if (key === null) return;
      await publish({ topic, audience: key, data: frame.data, origin: state.id, reserved: false });
    }
    // Another type is dropped.
  };
  const accept = async (state: IConnectionState, identity: IServerIdentity) => {
    if (state.identity && state.identity.userId !== identity.userId) {
      return closeSocket(
        state,
        SERVER_CLOSE_CODE.UNAUTHORIZED,
        'Another user cannot use this socket.',
      );
    }
    state.identity = identity;
    state.stopTimer?.();
    state.stopTimer = null;
    for (const frame of state.pending.splice(0)) {
      if (!state.open) return; // the socket closed while an earlier frame ran
      await handle(state, frame);
    }
  };
  const receive = (state: IConnectionState, text: string) => {
    if (!state.open || typeof text !== 'string') return;
    if (isTooLarge(text, maxFrameBytes)) {
      return closeSocket(state, SERVER_CLOSE_CODE.TOO_BIG, 'The frame is too large.');
    }
    let frame: IServerFrame;
    try {
      frame = JSON.parse(text) as IServerFrame;
    } catch {
      return; // not JSON: dropped
    }
    if (!frame || typeof frame !== 'object' || typeof frame.type !== 'string') return;
    if (frame.type === SERVER_FRAME_TYPE.PING) return send(state, { type: SERVER_FRAME_TYPE.PONG });
    if (frame.type === SERVER_FRAME_TYPE.AUTH) {
      const token = typeof frame.data === 'string' && frame.data ? frame.data : null;
      return enqueue(state, async () => {
        const identity = token === null ? null : await identify(token, state.request);
        if (!state.open) return;
        if (identity) await accept(state, identity);
        else closeSocket(state, SERVER_CLOSE_CODE.UNAUTHORIZED, 'The token was refused.');
      });
    }
    enqueue(state, async () => {
      if (state.identity) await handle(state, frame);
      // Before the identity is known, keep the frame in order (up to a limit).
      else if (state.pending.length < MAX_PENDING_FRAMES) state.pending.push(frame);
    });
  };

  /** Waits for a new envelope in the log, the abort of the request, the end of the core, or `stop`. */
  const waitForEntry = (signal: AbortSignal, onStop: (stop: () => void) => void) =>
    new Promise<void>((resolve) => {
      if (stopped || signal.aborted) return resolve();
      const done = () => {
        pollWaiters.delete(done);
        signal.removeEventListener('abort', done);
        resolve();
      };
      pollWaiters.add(done);
      signal.addEventListener('abort', done);
      onStop(done);
    });

  const answer = (body: unknown, status = 200) => Response.json(body, { status });

  const core: IServerCore = {
    socketPath,
    httpPath,
    maxFrameBytes,
    get size() {
      return connections.size;
    },
    connect(socket: IServerSocket, request: Request): IServerConnection {
      const state: IConnectionState = {
        id: crypto.randomUUID(),
        socket,
        request,
        identity: null,
        subscriptions: new Map(),
        pending: [],
        open: true,
        chain: Promise.resolve(),
        stopTimer: null,
      };
      const connection: IServerConnection = {
        id: state.id,
        receive: (text) => receive(state, text),
        closed: () => cleanup(state),
      };
      if (stopped) {
        closeSocket(state, SERVER_CLOSE_CODE.GOING_AWAY, 'The server stops.');
        return connection;
      }
      connections.set(state.id, state);
      state.stopTimer = after(
        authTimeoutMs,
        () => {
          if (!state.identity) {
            closeSocket(state, SERVER_CLOSE_CODE.AUTH_TIMEOUT, 'No identity in time.');
          }
        },
        { unref: true },
      );
      // A token in the header or the URL, or none (a cookie, or an anonymous session).
      const token = tokenOf(request);
      enqueue(state, async () => {
        const identity = await identify(token, request);
        if (!state.open) return;
        if (identity) await accept(state, identity);
        else if (token !== null) {
          closeSocket(state, SERVER_CLOSE_CODE.UNAUTHORIZED, 'The token was refused.');
        }
        // Without a token, the socket waits for an `auth` frame.
      });
      return connection;
    },
    async handleHttp(request: Request): Promise<Response | null> {
      const url = new URL(request.url);
      const route =
        url.pathname === `${httpPath}/publish`
          ? 'publish'
          : url.pathname === `${httpPath}/poll`
            ? 'poll'
            : null;
      if (!route) return null;
      if (stopped) return answer({ error: 'The server stops.' }, 503);
      const identity = await identify(tokenOf(request), request);
      if (!identity) return answer({ error: 'No identity.' }, 401);

      if (route === 'publish') {
        if (request.method !== 'POST') return answer({ error: 'Use POST.' }, 405);
        let body: { channel?: unknown; envelope?: unknown } | null;
        try {
          body = (await request.json()) as typeof body;
        } catch {
          return answer({ error: 'The body is not JSON.' }, 400);
        }
        const channel = body?.channel;
        if (typeof channel !== 'string') return answer({ error: 'Give a channel.' }, 400);
        const reason = envelopeProblem(channel, body?.envelope);
        if (reason) return answer({ error: reason }, 400);
        const sent = await publish({
          topic: channel,
          audience: identity.userId,
          data: body!.envelope,
          origin: null,
          reserved: true,
        });
        if (!sent) return answer({ error: 'The message did not go. Send it again.' }, 503);
        return answer({ ack: messageIdOf(body!.envelope) });
      }

      if (request.method !== 'GET') return answer({ error: 'Use GET.' }, 405);
      const channels = new Set(
        (url.searchParams.get('channels') ?? '')
          .split(',')
          .map((channel) => channel.trim())
          .filter(isKnownReservedTopic),
      );
      if (channels.size === 0) {
        return answer({ error: 'Give at least one channel of the protocol.' }, 400);
      }
      const cursorText = url.searchParams.get('cursor');
      const cursor = cursorText ? Number(cursorText) : null;
      if (cursor !== null && !(Number.isInteger(cursor) && cursor >= 0)) {
        return answer({ error: 'The cursor is not valid.' }, 400);
      }
      // Without a cursor, or with a cursor of an earlier run of the server: start from now.
      if (cursor === null || cursor > log.last)
        return answer({ envelopes: [], cursor: String(log.last) });
      let found = log.after(cursor, channels, identity.userId);
      if (found.length === 0) {
        // A real timer ends the wait, so a fixed clock (`now`) cannot hold the request.
        let timedOut = false;
        let wake: () => void = () => {};
        const stopDeadline = after(
          pollTimeoutMs,
          () => {
            timedOut = true;
            wake();
          },
          { unref: true },
        );
        while (found.length === 0 && !timedOut && !stopped && !request.signal.aborted) {
          await waitForEntry(request.signal, (stop) => (wake = stop));
          found = log.after(cursor, channels, identity.userId);
        }
        stopDeadline();
      }
      return answer({
        envelopes: found.map((entry) => ({ channel: entry.channel, envelope: entry.envelope })),
        cursor: String(found.length ? found[found.length - 1]!.seq : Math.max(cursor, log.last)),
      });
    },
    async close(): Promise<void> {
      if (stopped) return;
      stopped = true;
      for (const state of [...connections.values()]) {
        closeSocket(state, SERVER_CLOSE_CODE.GOING_AWAY, 'The server stops.');
      }
      for (const wake of [...pollWaiters]) wake();
      stopBus();
    },
  };
  return core;
}
