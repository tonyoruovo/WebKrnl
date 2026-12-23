/**
 * @fileoverview
 * @summary The Global transport: the feature `global` of Realtime, which carries Global and Window envelopes through the server.
 *
 * @description
 * The feature attaches to the Notification Center as the relay of Global
 * scope, keeps each outgoing envelope in an outbox until the server
 * acknowledges it, and gives envelopes from the server to the Queue
 * (docs/ARCHITECTURE.md §20.1). It also gives the hub a Window relay (§20.2).
 *
 * ```text
 *   send     Global broadcast --> encodeWire --> outbox (memory + 'realtime.global-outbox')
 *            socket open:   publish on 'platform:global' --> server 'ack' --> out of the outbox
 *            socket closed: POST <http>/publish (Network) --> { ack } --> out of the outbox
 *            no ack within ackTimeoutMs, or a reconnect --> send again (receivers drop repeats)
 *   receive  'platform:global' (socket) or GET <http>/poll --> decodeWire --> Queue.ingest
 *   window   publish(windowId) --> 'platform:window:<windowId>' through the same outbox
 *   ```
 *
 * @example
 * Turning the transport on
 * ```ts
 * createRealtime({ url: 'wss://rt.shop.example/socket', auth: 'message', global: { http: 'https://rt.shop.example/global' } });
 * ```
 *
 * @author MathAid
 */

import {
  createStore,
  createDeduplicator,
  decodeWire,
  encodeWire,
  defineUnit,
  watchSignOut,
  type IUnitDefinition,
  type IPacketEnvelope,
  type IUnitContext,
  every,
  sleep,
} from '@webkrnl/core';
import { DEPENDENCY_KIND, SCOPE } from '@webkrnl/core';

import {
  GLOBAL_TOPIC,
  GLOBAL_OUTBOX,
  NOTIFICATION_ID,
  QUEUE_ID,
  STORAGE_ID,
  NETWORK_ID,
  AUTH_ID,
  GLOBAL_PROCESSOR_ID,
  REALTIME_STATUS,
  REALTIME_TRANSPORT,
} from '../realtime.const';
import type {
  ISocketBridge,
  IGlobalOptions,
  IGlobalData,
  IGlobalControl,
  IGlobalWindowRelay,
  IOutboxEntry,
  IStoredOutbox,
  INetworkLike,
  IQueueLike,
  INotificationLike,
  IStorageLike,
} from '../realtime.types';

/**
 * @summary Returns the reserved topic of the Window relay for one window id.
 * @example
 * A topic
 * ```ts
 * windowTopic('w-42'); // 'platform:window:w-42'
 * ```
 * @param {string} windowId The window id (from the session cookie on the apex domain).
 * @returns {string} The topic.
 * @public
 */
export function windowTopic(windowId: string): string {
  return `platform:window:${windowId}`;
}

/**
 * @summary Makes the Global transport: the feature unit and its Window relay.
 * @description Realtime calls it when `createRealtime` gets the option `global`.
 * @example
 * In Realtime
 * ```ts
 * const global = createGlobalFeature(bridge, options.global);
 * defineSubsystem({ ..., features: [global.unit] });
 * ```
 * @param {ISocketBridge} bridge The socket of Realtime.
 * @param {IGlobalOptions} [options] The fallback, the timeouts and the outbox size.
 * @returns The feature unit, and the Window relay for the hub.
 * @public
 */
export function createGlobalFeature(
  bridge: ISocketBridge,
  options: IGlobalOptions = {},
): { unit: IUnitDefinition<IGlobalData, IGlobalControl>; relay: IGlobalWindowRelay } {
  const ackTimeoutMs = options.ackTimeoutMs ?? 10_000;
  const maxOutbox = options.maxOutbox ?? 500;
  const outbox = new Map<string, IOutboxEntry>();
  const sentAt = new Map<string, number>();
  const connected = createStore(false);
  const windowListeners = new Map<string, Set<(envelope: IPacketEnvelope) => void>>();
  const topicStops = new Map<string, () => void>();
  // The envelopes that this tab sent. A poll, or a server, can send them back: they are dropped.
  const own = createDeduplicator(1000);
  const isOwn = (envelope: IPacketEnvelope) => own.seen(envelope.metadata.messageId);
  let context: IUnitContext<IGlobalData> | null = null;
  let flush: () => Promise<void> = async () => {};

  const relay: IGlobalWindowRelay = {
    publish: (windowId, envelope) => enqueue(windowTopic(windowId), envelope),
    subscribe(windowId, listener) {
      let set = windowListeners.get(windowId);
      let stopTopic: (() => void) | undefined;
      if (!set) {
        windowListeners.set(windowId, (set = new Set()));
        stopTopic = bridge.subscribe(windowTopic(windowId), (data) => {
          const envelope = decode(data);
          if (envelope && !isOwn(envelope)) {
            for (const l of [...(windowListeners.get(windowId) ?? [])]) l(envelope);
          }
        });
        topicStops.set(windowId, stopTopic);
      }
      set.add(listener);
      return () => {
        set.delete(listener);
        if (set.size > 0) return;
        windowListeners.delete(windowId);
        topicStops.get(windowId)?.();
        topicStops.delete(windowId);
      };
    },
    connected: connected.view,
  };

  function decode(data: unknown): IPacketEnvelope | null {
    try {
      return decodeWire(data);
    } catch (error) {
      context?.report(error);
      context?.state.update((s) => void s.dropped++);
      return null;
    }
  }

  function enqueue(channel: string, envelope: IPacketEnvelope) {
    const ctx = context;
    let wire: string;
    try {
      wire = encodeWire(envelope);
    } catch (error) {
      ctx?.report(error);
      ctx?.state.update((s) => void s.dropped++);
      return;
    }
    own.seen(envelope.metadata.messageId);
    const entry: IOutboxEntry = {
      id: envelope.metadata.messageId,
      channel,
      wire,
      queuedAt: Date.now(),
    };
    outbox.set(entry.id, entry);
    while (outbox.size > maxOutbox) {
      const oldest = outbox.keys().next().value!;
      remove(oldest);
      ctx?.state.update((s) => void s.dropped++);
    }
    store
      ?.set(entry.id, { channel, wire, queuedAt: entry.queuedAt })
      .catch((e: unknown) => ctx?.report(e));
    count();
    void flush();
  }

  let store: IStoredOutbox | null = null;
  const count = () => context?.state.update((s) => void (s.outbox = outbox.size));
  function remove(id: string) {
    if (!outbox.delete(id)) return;
    sentAt.delete(id);
    store?.delete(id).catch((e: unknown) => context?.report(e));
    count();
  }

  const readable = { readable: true } as const;
  const unit = defineUnit<IGlobalData, IGlobalControl>({
    id: GLOBAL_PROCESSOR_ID,
    requires: [
      { target: NOTIFICATION_ID, kind: DEPENDENCY_KIND.OPTIONAL },
      { target: QUEUE_ID, kind: DEPENDENCY_KIND.OPTIONAL },
      { target: STORAGE_ID, kind: DEPENDENCY_KIND.OPTIONAL },
      { target: NETWORK_ID, kind: DEPENDENCY_KIND.OPTIONAL },
      { target: AUTH_ID, kind: DEPENDENCY_KIND.OPTIONAL },
    ],
    state: {
      initial: {
        transport: REALTIME_TRANSPORT.NONE,
        outbox: 0,
        sent: 0,
        received: 0,
        dropped: 0,
      } as IGlobalData,
      policy: {
        transport: readable,
        outbox: readable,
        sent: readable,
        received: readable,
        dropped: readable,
      },
    },

    init(ctx) {
      context = ctx;
      let running = true;
      let flushing: Promise<void> | null = null;
      let again = false;
      let poller: AbortController | null = null;

      const network = () => ctx.dependency<INetworkLike>(NETWORK_ID);
      const online = () => network()?.views.state.getSnapshot().online ?? true;
      const transport = (): IGlobalData['transport'] => {
        if (bridge.status.getSnapshot() === REALTIME_STATUS.OPEN) return REALTIME_TRANSPORT.SOCKET;
        if (options.http && network() && online()) return REALTIME_TRANSPORT.HTTP;
        return REALTIME_TRANSPORT.NONE;
      };
      const ingest = (envelope: IPacketEnvelope) => {
        ctx.state.update((s) => void s.received++);
        const queue = ctx.dependency<IQueueLike>(QUEUE_ID);
        if (!queue) return;
        // The Queue drops repeats by messageId, our own envelope included.
        queue.commands.ingest(envelope).catch((error: unknown) => ctx.report(error));
      };
      const deliver = (channel: string, data: unknown) => {
        const envelope = decode(data);
        if (!envelope || isOwn(envelope)) return;
        if (channel === GLOBAL_TOPIC) return ingest(envelope);
        const windowId = channel.slice('platform:window:'.length);
        for (const listener of [...(windowListeners.get(windowId) ?? [])]) listener(envelope);
      };

      async function sendOne(entry: IOutboxEntry, via: IGlobalData['transport']): Promise<boolean> {
        const envelope = JSON.parse(entry.wire) as unknown;
        if (via === REALTIME_TRANSPORT.SOCKET) {
          const sent = await bridge.send(entry.channel, envelope);
          if (sent) sentAt.set(entry.id, Date.now());
          return sent;
        }
        const response = await network()!.commands.request<{ ack?: string }>({
          url: `${options.http}/publish`,
          method: 'POST',
          body: { channel: entry.channel, envelope },
          background: true,
          retry: { retries: 0 },
        });
        if (response.data?.ack === entry.id) remove(entry.id);
        return true;
      }

      flush = () => {
        if (flushing) {
          again = true;
          return flushing;
        }
        flushing = (async () => {
          do {
            again = false;
            const via = transport();
            if (via === REALTIME_TRANSPORT.NONE) break;
            for (const entry of [...outbox.values()]) {
              if (!running) return;
              const { ttl, timestamp } = (JSON.parse(entry.wire) as IPacketEnvelope).metadata;
              if (ttl !== undefined && timestamp + ttl < Date.now()) {
                remove(entry.id);
                ctx.state.update((s) => void s.dropped++);
                continue;
              }
              const last = sentAt.get(entry.id);
              if (
                via === REALTIME_TRANSPORT.SOCKET &&
                last !== undefined &&
                Date.now() - last < ackTimeoutMs
              )
                continue;
              try {
                if (!(await sendOne(entry, via))) break;
                ctx.state.update((s) => void s.sent++);
              } catch (error) {
                ctx.report(error);
                break;
              }
            }
          } while (again && running);
        })().finally(() => {
          flushing = null;
        });
        return flushing;
      };

      // HTTP long polling while the socket is not open.
      let cursor: string | null = null;
      async function poll(signal: AbortSignal) {
        while (!signal.aborted) {
          try {
            const channels = [GLOBAL_TOPIC, ...[...windowListeners.keys()].map(windowTopic)];
            const response = await network()!.commands.request<{
              envelopes?: Array<{ channel: string; envelope: unknown }>;
              cursor?: string;
            }>({
              url: `${options.http}/poll`,
              query: { channels: channels.join(','), ...(cursor ? { cursor } : {}) },
              timeoutMs: (options.pollTimeoutMs ?? 25_000) + 5_000,
              background: true,
              retry: { retries: 0 },
              signal,
            });
            cursor = response.data?.cursor ?? cursor;
            for (const item of response.data?.envelopes ?? []) deliver(item.channel, item.envelope);
          } catch {
            if (signal.aborted) return;
            await sleep(1_000);
          }
        }
      }

      const sync = () => {
        const via = transport();
        const before = ctx.state.get().transport;
        if (via !== before) ctx.state.update((s) => void (s.transport = via));
        connected.set(via !== REALTIME_TRANSPORT.NONE);
        if (via === REALTIME_TRANSPORT.HTTP && !poller) {
          poller = new AbortController();
          void poll(poller.signal);
        } else if (via !== REALTIME_TRANSPORT.HTTP && poller) {
          poller.abort();
          poller = null;
        }
        // A new connection: everything that waits for an ack goes out again.
        if (via !== before && via !== REALTIME_TRANSPORT.NONE) {
          sentAt.clear();
          void flush();
        }
      };

      const stopStatus = bridge.status.subscribe(sync);
      const stopAcks = bridge.onAck((id) => remove(id));
      const stopGlobal = bridge.subscribe(GLOBAL_TOPIC, (data) => deliver(GLOBAL_TOPIC, data));
      let stopNetworkView: (() => void) | undefined;
      const stopNetwork = ctx.watch<INetworkLike>(NETWORK_ID, (control) => {
        stopNetworkView?.();
        stopNetworkView = control?.views.state.subscribe(sync);
        sync();
      });
      let detach: (() => void) | undefined;
      const stopNotification = ctx.watch<INotificationLike>(NOTIFICATION_ID, (notification) => {
        detach?.();
        detach = notification?.commands.attachRelay({
          scope: SCOPE.GLOBAL,
          publish: (envelope) => enqueue(GLOBAL_TOPIC, envelope),
        });
      });
      const stopStorage = ctx.watch<IStorageLike>(STORAGE_ID, (storage) => {
        store = storage
          ? storage.commands.collection({ name: GLOBAL_OUTBOX, maxEntries: maxOutbox })
          : null;
        const bound = store;
        if (!bound) return;
        // Envelopes of a session before a reload come back, and the ones of this session are stored.
        // Storage can answer before its coordinator is ready: try again a few times.
        const load = async (attempt: number): Promise<void> => {
          let rows: Array<{ key: string; value: Omit<IOutboxEntry, 'id'> }>;
          try {
            rows = await bound.entries();
          } catch (error) {
            if (store !== bound) return;
            if (attempt >= 20) return ctx.report(error);
            await sleep(50 * (attempt + 1));
            return load(attempt + 1);
          }
          if (store !== bound) return;
          for (const { key, value } of rows) {
            if (!outbox.has(key)) outbox.set(key, { id: key, ...value });
          }
          const stored = new Set(rows.map((row) => row.key));
          for (const entry of outbox.values()) {
            if (!stored.has(entry.id)) {
              await bound.set(entry.id, {
                channel: entry.channel,
                wire: entry.wire,
                queuedAt: entry.queuedAt,
              });
            }
          }
          count();
          await flush();
        };
        void load(0).catch((error: unknown) => ctx.report(error));
      });
      // Resend what waits too long for an acknowledgement.
      const stopResend = every(Math.max(50, ackTimeoutMs / 2), () => void flush(), { unref: true });
      // Sign-out (ARCHITECTURE §5.1): the outbox holds the envelopes of the user.
      const stopSignOut = watchSignOut(ctx, async () => {
        outbox.clear();
        sentAt.clear();
        count();
        await store?.clear();
      });
      sync();

      return () => {
        running = false;
        stopSignOut();
        stopResend();
        poller?.abort();
        poller = null;
        detach?.();
        stopNotification();
        stopStorage();
        stopNetwork();
        stopNetworkView?.();
        stopGlobal();
        stopAcks();
        stopStatus();
        store = null;
        connected.set(false);
        flush = async () => {};
        context = null;
      };
    },

    control: (ctx) => ({
      commands: { flush: () => flush() },
      views: { state: ctx.state.readable },
    }),
  });
  return { unit, relay };
}
