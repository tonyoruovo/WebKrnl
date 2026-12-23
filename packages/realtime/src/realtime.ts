/**
 * @fileoverview
 * @summary The Realtime subsystem: one socket for many topics, with reconnects, heartbeats and presence.
 *
 * @description
 * `createRealtime` gives the subsystem `realtime` (featurized, Tab scope, no
 * required dependency). Its processor `socket` owns the WebSocket in a
 * dedicated worker, or on the main thread (docs/ARCHITECTURE.md §19.4).
 *
 * ```text
 *   subscribe(topic, listener) --> first listener --> processor 'subscribe' (again after each reconnect)
 *   processor note 'message'   --> listeners of the topic --> 'realtime:message' (broadcast topics)
 *   processor note 'status'    --> state --> 'realtime:connection-changed'
 *   Global State online        --> processor 'online' (offline closes; online reconnects at once)
 *   Auth token changes         --> processor 'connect' with the new token
 *   ```
 *
 * @example
 * A chat room
 * ```ts
 * const kernel = new Kernel([createRealtime({ url: 'wss://rt.shop.example' })]);
 * await kernel.start();
 * const realtime = kernel.unit<IRealtimeControl>(REALTIME_ID).control!;
 * realtime.commands.subscribe('chat:42', (data) => render(data));
 * ```
 *
 * @author MathAid
 */

import {
  toPortable,
  createStore,
  defineSubsystem,
  watchSignOut,
  type ISubsystemDefinition,
  type IProcessorDef,
  type IUnitContext,
  every,
  withFeatures,
} from '@webkrnl/core';
import { DEPENDENCY_KIND, IMPORTANCE, SCOPE, HOST_KIND, SUBSYSTEM_KIND } from '@webkrnl/core';

import { createGlobalFeature } from './global/global';
import {
  REALTIME_ID,
  REALTIME_CONNECTION_CHANGED,
  REALTIME_MESSAGE,
  GLOBAL_STATE_ID,
  AUTH_ID,
  SOCKET_PROCESSOR_ID,
  DEFAULT_RECONNECT_BASE_MS,
  DEFAULT_RECONNECT_STRATEGY,
  REALTIME_STATUS,
  FRAME_TYPE,
  PRESENCE_STATUS,
} from './realtime.const';
import { startSocketWorker } from './realtime.io';
import type {
  IRealtimeOptions,
  IRealtimeData,
  IRealtimeControl,
  ISocketBridge,
  IAuthLike,
  IConnectionChanged,
  IRealtimeMessage,
  IGlobalStateLike,
  IPresence,
} from './realtime.types';
import {
  createSocketProcessor,
  type ISocketConfig,
  type TSocketRequest,
  type TSocketNote,
} from './socket';
import { SOCKET_OP } from './socket/socket.const';

/**
 * @summary Makes the Realtime subsystem.
 *
 * @example
 * Example 1: An app with Auth
 * ```ts
 * createRealtime({ url: 'wss://rt.shop.example/socket', auth: 'message' });
 * ```
 *
 * @example
 * Example 2: A test with a fake socket on the main thread
 * ```ts
 * createRealtime({ url: 'ws://test', hosts: ['virtual'], socket: (url) => server.connect(url) });
 * ```
 *
 * @param {IRealtimeOptions} options The URL, hosts, socket factory, protocol, auth and timings.
 * @returns {ISubsystemDefinition<IRealtimeData, IRealtimeControl>} The definition, for the kernel.
 * @public
 */
export function createRealtime(
  options: IRealtimeOptions,
): ISubsystemDefinition<IRealtimeData, IRealtimeControl, keyof IRealtimeData, typeof REALTIME_ID> {
  const retries = options.retry?.retries ?? options.maxAttempts ?? Infinity;
  const config: ISocketConfig = {
    url: options.url,
    ...(options.protocols ? { protocols: options.protocols } : {}),
    ...(options.protocol ? { protocol: toPortable(options.protocol) } : {}),
    auth: options.auth ?? false,
    heartbeatMs: options.heartbeatMs ?? 25_000,
    heartbeatTimeoutMs: options.heartbeatTimeoutMs ?? 10_000,
    maxAttempts: Number.isFinite(retries) ? retries : null,
    retryBaseMs: options.retry?.baseMs ?? options.retryBaseMs ?? DEFAULT_RECONNECT_BASE_MS,
    retryStrategy: options.retry?.strategy ?? DEFAULT_RECONNECT_STRATEGY,
    publishBuffer: options.publishBuffer ?? 100,
  };
  const processor: IProcessorDef<TSocketRequest, unknown> = {
    id: SOCKET_PROCESSOR_ID,
    job: 'notifier',
    hosts: options.hosts ?? [HOST_KIND.DEDICATED, HOST_KIND.VIRTUAL],
    config,
    load: async () => createSocketProcessor(options.socket ? { socket: options.socket } : {}),
    dedicated: startSocketWorker,
  };
  const listeners = new Map<string, Set<(data: unknown) => void>>();
  const broadcastTopics = new Map<string, number>();
  const presenceTimeoutMs = options.presenceTimeoutMs ?? 60_000;

  // What the unit and its feature 'global' share: the socket, topics and acks.
  let unitCtx: IUnitContext<IRealtimeData> | null = null;
  let callSocket: ((request: TSocketRequest) => Promise<unknown>) | null = null;
  const socketStatus = createStore<IRealtimeData['status']>(REALTIME_STATUS.CLOSED);
  const acks = new Set<(messageId: string) => void>();
  const reportError = (error: unknown) => unitCtx?.report(error);
  const showTopics = () => unitCtx?.state.update((s) => void (s.topics = [...listeners.keys()]));

  /** Adds a listener to a topic; the first listener subscribes on the server. */
  function addListener(topic: string, listener: (data: unknown) => void, broadcast: boolean) {
    let set = listeners.get(topic);
    if (!set) {
      listeners.set(topic, (set = new Set()));
      showTopics();
      callSocket?.({ op: FRAME_TYPE.SUBSCRIBE, topic }).catch(reportError);
    }
    set.add(listener);
    if (broadcast) broadcastTopics.set(topic, (broadcastTopics.get(topic) ?? 0) + 1);
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      set.delete(listener);
      if (broadcast) broadcastTopics.set(topic, (broadcastTopics.get(topic) ?? 1) - 1);
      if (set.size > 0) return;
      listeners.delete(topic);
      showTopics();
      callSocket?.({ op: FRAME_TYPE.UNSUBSCRIBE, topic }).catch(reportError);
    };
  }

  const bridge: ISocketBridge = {
    status: socketStatus.view,
    send: async (topic, data) =>
      callSocket
        ? (await callSocket({ op: FRAME_TYPE.PUBLISH, topic, data, buffer: false })) === true
        : false,
    subscribe: (topic, listener) => addListener(topic, listener, false),
    onAck(listener) {
      acks.add(listener);
      return () => void acks.delete(listener);
    },
  };
  const global = options.global ? createGlobalFeature(bridge, options.global) : null;

  const readable = { readable: true } as const;
  return withFeatures(
    defineSubsystem({
      id: REALTIME_ID,
      scope: SCOPE.TAB,
      kind: SUBSYSTEM_KIND.FEATURIZED,
      processors: [processor],
      features: global ? [global.unit] : [],
      requires: [
        { target: GLOBAL_STATE_ID, kind: DEPENDENCY_KIND.OPTIONAL },
        { target: AUTH_ID, kind: DEPENDENCY_KIND.OPTIONAL },
      ],
      state: {
        initial: {
          host: null,
          status: REALTIME_STATUS.CLOSED,
          attempts: 0,
          lastError: null,
          topics: [],
          presence: {},
          dropped: 0,
        } as IRealtimeData,
        policy: {
          host: readable,
          status: readable,
          attempts: readable,
          lastError: readable,
          topics: readable,
          presence: readable,
          dropped: readable,
        },
      },

      init(ctx) {
        const handle = ctx.processor<TSocketRequest, unknown>(SOCKET_PROCESSOR_ID);
        unitCtx = ctx;
        callSocket = (request) => handle.call(request);
        const call = (request: TSocketRequest) =>
          handle.call(request).catch((error: unknown) => ctx.report(error));
        const token = () =>
          config.auth === false
            ? null
            : (ctx.dependency<IAuthLike>(AUTH_ID)?.commands.accessToken() ?? null);

        const stopHost = handle.status.subscribe(() => {
          const host = handle.status.getSnapshot().host;
          ctx.state.update((s) => void (s.host = host));
          // A failover starts a new processor: give it the topics and the connection again.
          if (host) {
            for (const topic of listeners.keys()) void call({ op: FRAME_TYPE.SUBSCRIBE, topic });
            if (
              ctx.state.get().status !== REALTIME_STATUS.CLOSED ||
              options.autoConnect !== false
            ) {
              void call({ op: SOCKET_OP.CONNECT, token: token() });
            }
          }
        });
        ctx.state.update((s) => void (s.host = handle.status.getSnapshot().host));

        const stopPosts = handle.onPost((message) => {
          const note = message as TSocketNote;
          if (note.note === 'ack') {
            for (const listener of [...acks]) listener(String(note.data));
          } else if (note.note === 'status') {
            socketStatus.set(note.status);
            const from = ctx.state.get().status;
            ctx.state.update((s) => {
              s.status = note.status;
              s.attempts = note.attempts;
              s.lastError = note.lastError;
              s.dropped = note.dropped;
            });
            if (from !== note.status) {
              const payload: IConnectionChanged = {
                from,
                to: note.status,
                attempts: note.attempts,
              };
              ctx.port
                .send({
                  eventId: REALTIME_CONNECTION_CHANGED,
                  payload,
                  importance: IMPORTANCE.HIGH,
                })
                .catch((error: unknown) => ctx.report(error));
            }
          } else if (note.note === FRAME_TYPE.MESSAGE) {
            for (const listener of listeners.get(note.topic) ?? []) {
              try {
                listener(note.data);
              } catch (error) {
                ctx.report(error);
              }
            }
            if ((broadcastTopics.get(note.topic) ?? 0) > 0) {
              const payload: IRealtimeMessage = {
                topic: note.topic,
                data: note.data,
                receivedAt: Date.now(),
              };
              ctx.port
                .send({ eventId: REALTIME_MESSAGE, payload })
                .catch((error: unknown) => ctx.report(error));
            }
          } else if (note.note === FRAME_TYPE.PRESENCE) {
            const data = note.data as { peer?: unknown; status?: unknown } | null;
            if (typeof data?.peer !== 'string') return;
            const status =
              data.status === PRESENCE_STATUS.AWAY || data.status === PRESENCE_STATUS.OFFLINE
                ? data.status
                : PRESENCE_STATUS.ONLINE;
            ctx.state.update(
              (s) => void (s.presence[data.peer as string] = { status, lastSeen: Date.now() }),
            );
          }
        });

        // Peers without news become offline.
        const stopSweep = every(
          Math.min(presenceTimeoutMs, 10_000),
          () => {
            const limit = Date.now() - presenceTimeoutMs;
            const stale = Object.entries(ctx.state.get().presence).filter(
              ([, p]) => p.status !== PRESENCE_STATUS.OFFLINE && p.lastSeen < limit,
            );
            if (stale.length === 0) return;
            ctx.state.update((s) => {
              for (const [peer, p] of stale)
                s.presence[peer] = { ...p, status: PRESENCE_STATUS.OFFLINE };
            });
          },
          { unref: true },
        );

        let stopOnline: (() => void) | undefined;
        const stopGlobal = ctx.watch<IGlobalStateLike>(GLOBAL_STATE_ID, (globalState) => {
          stopOnline?.();
          stopOnline = undefined;
          if (!globalState) return;
          let last: boolean | undefined;
          const read = () => {
            const online = globalState.views.state.getSnapshot().online ?? true;
            if (online === last) return;
            last = online;
            void call({ op: SOCKET_OP.ONLINE, online });
          };
          stopOnline = globalState.views.state.subscribe(read);
          read();
        });

        // A new token (sign-in, refresh, sign-out) opens the socket again.
        let stopToken: (() => void) | undefined;
        const stopAuth =
          config.auth === false
            ? () => {}
            : ctx.watch<IAuthLike>(AUTH_ID, (auth) => {
                stopToken?.();
                stopToken = undefined;
                if (!auth) return;
                let last = auth.commands.accessToken();
                stopToken = auth.views.state.subscribe(() => {
                  const next = auth.commands.accessToken();
                  if (next === last) return;
                  last = next;
                  if (
                    ctx.state.get().status !== REALTIME_STATUS.CLOSED ||
                    options.autoConnect !== false
                  ) {
                    void call({ op: SOCKET_OP.CONNECT, token: next });
                  }
                });
              });

        if (options.autoConnect !== false) void call({ op: SOCKET_OP.CONNECT, token: token() });

        // Sign-out (ARCHITECTURE §5.1): the buffered publishes and the presence belong to the user.
        // The listeners stay: they belong to the app. The token change reconnects the socket.
        const stopSignOut = watchSignOut(ctx, async () => {
          ctx.state.update((s) => {
            s.presence = {};
            s.dropped = 0;
          });
          await handle.call({ op: SOCKET_OP.RESET });
        });

        return () => {
          unitCtx = null;
          callSocket = null;
          socketStatus.set(REALTIME_STATUS.CLOSED);
          stopSignOut();
          stopHost();
          stopPosts();
          stopSweep();
          stopGlobal();
          stopOnline?.();
          stopAuth();
          stopToken?.();
        };
      },

      control: (ctx) => {
        const handle = () => ctx.processor<TSocketRequest, unknown>(SOCKET_PROCESSOR_ID);
        const token = () =>
          config.auth === false
            ? null
            : (ctx.dependency<IAuthLike>(AUTH_ID)?.commands.accessToken() ?? null);
        return {
          commands: {
            connect: async () =>
              void (await handle().call({ op: SOCKET_OP.CONNECT, token: token() })),
            disconnect: async () => void (await handle().call({ op: SOCKET_OP.DISCONNECT })),
            subscribe: (
              topic: string,
              listener: (data: unknown) => void,
              subscribeOptions: { readonly broadcast?: boolean } = {},
            ) => addListener(topic, listener, subscribeOptions.broadcast === true),
            publish: async (topic: string, data: unknown) =>
              void (await handle().call({ op: FRAME_TYPE.PUBLISH, topic, data })),
            presence: (peer: string): IPresence | undefined => ctx.state.get().presence[peer],
            windowRelay: () => global?.relay ?? null,
          },
          views: { state: ctx.state.readable },
        };
      },
    }),
    options.features,
  );
}
