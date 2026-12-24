/**
 * @fileoverview
 * @summary The Window client: one tab's connection to Window scope, through the hub and, where needed, the relay.
 * @description
 * Implements the client of docs/ARCHITECTURE.md §11.3.
 *
 * ```text
 *   mode          when                                   link
 *   iframe        hubUrl on another origin (a subdomain)  iframeLink (the hub page in a hidden iframe)
 *   direct        hubUrl on this tab's origin (the apex)  channelLink (the hub's BroadcastChannel)
 *   single-origin no hubUrl                               channelLink (this origin's BroadcastChannel)
 *
 *   connect --> link.open --> partition id --> window cookie --> hub: unknown | shared | partitioned
 *           --> relay.subscribe(windowId)          (when a relay is configured)
 *
 *   publish(envelope) --> link              (buffered while connecting)
 *                     --> relay            (while the hub is not known to be shared)
 *   link or relay --> deduplicate by messageId --> listeners
 *
 *   heartbeat: ping every heartbeatMs; no pong --> reconnect with backoff
 *   reach: site (hub shared, relay connected, or single-origin) | origin (partitioned, no relay) | unknown
 *   ```
 *
 * @example
 * A tab on a subdomain
 * ```ts
 * const client = createWindowClient({ hubUrl: 'https://example.com/__platform/hub.html', relay });
 * await client.connect();
 * client.onEnvelope((envelope) => queue.commands.ingest(envelope));
 * ```
 *
 * @example
 * Showing the reach
 * ```ts
 * client.status.subscribe(() => (badge.textContent = client.status.getSnapshot().reach));
 * ```
 *
 * @author MathAid
 */

import {
  createDeduplicator,
  createStore,
  computeBackoff,
  type IPacketEnvelope,
  after,
  every,
} from '@webkrnl/core';

import {
  DEFAULT_CHANNEL,
  DEFAULT_RECONNECT_BASE_MS,
  DEFAULT_RECONNECT_STRATEGY,
  WINDOW_MODE,
  HUB_PARTITION,
  WINDOW_CONNECTION,
  RELAY_STATUS,
} from '../hub.const';
import { HubClientClosedError, HubScopeError } from '../hub.error';
import {
  channelLink,
  documentCookies,
  iframeLink,
  pageOrigin,
  readWindowCookie,
  recordConnection,
  defaultIndexedDB,
} from '../hub.io';
import { isWindowBroadcast } from '../hub.schema';
import type {
  IWindowClientOptions,
  IWindowClient,
  TWindowMode,
  IHubLink,
  IWindowStatus,
  TWindowReach,
  THubPartition,
} from '../hub.types';
import { readPartitionId } from '../shared/shared';

/**
 * @summary Creates a {@linkcode IWindowClient}.
 *
 * @example
 * Example 1: On a subdomain
 * ```ts
 * const client = createWindowClient({ hubUrl: 'https://example.com/__platform/hub.html' });
 * ```
 *
 * @example
 * Example 2: In a test, with a fake link
 * ```ts
 * createWindowClient({ hubUrl, origin: 'https://a.site.test', link: fakeLink, cookies: jar });
 * ```
 *
 * @param {IWindowClientOptions} [options] Hub URL, relay, timings and test stand-ins.
 * @returns {IWindowClient} The client.
 *
 * @public
 */
export function createWindowClient(options: IWindowClientOptions = {}): IWindowClient {
  const origin = options.origin ?? pageOrigin();
  const hubUrl = options.hubUrl ? new URL(options.hubUrl) : null;
  const mode: TWindowMode = !hubUrl
    ? WINDOW_MODE.SINGLE_ORIGIN
    : hubUrl.origin === origin
      ? WINDOW_MODE.DIRECT
      : WINDOW_MODE.IFRAME;
  const channel = options.channel ?? DEFAULT_CHANNEL;
  const heartbeatMs = options.heartbeatMs ?? 10_000;
  const retryBaseMs = options.retry?.baseMs ?? options.retryBaseMs ?? DEFAULT_RECONNECT_BASE_MS;
  const retryStrategy = options.retry?.strategy ?? DEFAULT_RECONNECT_STRATEGY;
  const retries = options.retry?.retries ?? Infinity;
  const bufferSize = options.bufferSize ?? 100;
  let relay = options.relay ?? null;
  const cookies =
    mode === WINDOW_MODE.SINGLE_ORIGIN ? null : (options.cookies ?? documentCookies());
  const link: IHubLink =
    options.link ??
    (mode === WINDOW_MODE.IFRAME
      ? iframeLink({ hubUrl: hubUrl!.href, timeoutMs: options.timeoutMs })
      : channelLink({
          channel,
          partition:
            mode === WINDOW_MODE.DIRECT ? () => readPartitionId(defaultIndexedDB()) : undefined,
        }));

  const dedupe = createDeduplicator(1000);
  const listeners = new Set<(envelope: IPacketEnvelope) => void>();
  const buffer: IPacketEnvelope[] = [];
  const store = createStore<IWindowStatus>({
    mode,
    connection: WINDOW_CONNECTION.IDLE,
    hub: mode === WINDOW_MODE.SINGLE_ORIGIN ? HUB_PARTITION.SHARED : HUB_PARTITION.UNKNOWN,
    relay: relay ? RELAY_STATUS.DISCONNECTED : RELAY_STATUS.NONE,
    reach: mode === WINDOW_MODE.SINGLE_ORIGIN ? 'site' : 'unknown',
    windowId: null,
  });
  let stopHeartbeat: (() => void) | undefined;
  let cancelRetry: (() => void) | undefined;
  let attempts = 0;
  let stopRelay: (() => void) | undefined;
  let stopRelayStatus: (() => void) | undefined;
  let closed = false;

  const update = (patch: Partial<IWindowStatus>) => {
    const next = { ...store.view.getSnapshot(), ...patch };
    const reach: TWindowReach =
      next.mode === WINDOW_MODE.SINGLE_ORIGIN ||
      next.hub === HUB_PARTITION.SHARED ||
      next.relay === RELAY_STATUS.CONNECTED
        ? 'site'
        : next.hub === HUB_PARTITION.PARTITIONED
          ? 'origin'
          : 'unknown';
    store.set({ ...next, reach });
  };

  const receive = (envelope: unknown) => {
    if (!isWindowBroadcast(envelope) || dedupe.seen(envelope.metadata.messageId)) return;
    for (const listener of [...listeners]) listener(envelope);
  };

  /** The hub state, refreshed from the cookie (another tab may have learned more). */
  const hubState = (): THubPartition => {
    const current = store.view.getSnapshot();
    if (
      !cookies ||
      current.hub === HUB_PARTITION.PARTITIONED ||
      current.hub === HUB_PARTITION.SHARED
    )
      return current.hub;
    const fresh = readWindowCookie(cookies)?.hub ?? current.hub;
    if (fresh !== current.hub) update({ hub: fresh });
    return fresh;
  };

  const scheduleReconnect = () => {
    if (closed) return;
    cancelRetry?.();
    if (attempts >= retries) return; // gave up: the connection stays `disconnected`
    attempts += 1;
    const wait = computeBackoff({
      base: retryBaseMs,
      attempts,
      strategy: retryStrategy,
      maxCapMs: 30_000,
      random: options.random,
    });
    cancelRetry = after(wait, () => void connect().catch(() => undefined));
  };

  const startHeartbeat = () => {
    stopHeartbeat?.();
    if (!link.ping) return;
    stopHeartbeat = every(heartbeatMs, () => {
      link.ping!().catch(() => {
        stopHeartbeat?.();
        link.close();
        update({ connection: WINDOW_CONNECTION.DISCONNECTED });
        scheduleReconnect();
      });
    });
  };

  const attachRelay = (windowId: string) => {
    const current = relay;
    if (!current || stopRelay) return;
    stopRelay = current.subscribe(windowId, receive);
    const sync = () =>
      update({
        relay: current.connected.getSnapshot() ? RELAY_STATUS.CONNECTED : RELAY_STATUS.DISCONNECTED,
      });
    stopRelayStatus = current.connected.subscribe(sync);
    sync();
  };

  /**
   * @throws {HubClientClosedError} When the app uses a Window client after `close`.
   * @throws {unknown} The error of a call in this function, passed on.
   */
  async function connect(): Promise<void> {
    if (closed) throw new HubClientClosedError();
    update({ connection: WINDOW_CONNECTION.CONNECTING });
    try {
      const { partitionId } = await link.open(receive);
      if (closed) return link.close();
      attempts = 0;
      if (cookies && partitionId !== null) {
        const cookie = recordConnection(cookies, {
          partitionId,
          origin,
          domain: hubUrl!.hostname,
          secure: hubUrl!.protocol === 'https:',
        });
        update({ hub: cookie.hub, windowId: cookie.windowId });
        attachRelay(cookie.windowId);
      }
      update({ connection: WINDOW_CONNECTION.CONNECTED });
      startHeartbeat();
      for (const envelope of buffer.splice(0)) link.publish(envelope);
    } catch (error) {
      update({ connection: WINDOW_CONNECTION.DISCONNECTED });
      scheduleReconnect();
      throw error;
    }
  }

  return {
    status: store.view,
    connect,
    publish(envelope) {
      if (!isWindowBroadcast(envelope)) {
        throw new HubScopeError();
      }
      dedupe.seen(envelope.metadata.messageId); // our own, if it comes back through the relay
      if (store.view.getSnapshot().connection === WINDOW_CONNECTION.CONNECTED) {
        link.publish(envelope);
      } else if (!closed) {
        buffer.push(envelope);
        if (buffer.length > bufferSize) buffer.shift();
      }
      const { windowId } = store.view.getSnapshot();
      if (relay && windowId && hubState() !== HUB_PARTITION.SHARED)
        relay.publish(windowId, envelope);
    },
    onEnvelope(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    setRelay(next) {
      if (next === relay) return;
      stopRelay?.();
      stopRelayStatus?.();
      stopRelay = undefined;
      stopRelayStatus = undefined;
      relay = next;
      update({ relay: next ? RELAY_STATUS.DISCONNECTED : RELAY_STATUS.NONE });
      const { windowId } = store.view.getSnapshot();
      if (windowId) attachRelay(windowId);
    },
    close() {
      closed = true;
      stopHeartbeat?.();
      cancelRetry?.();
      stopRelay?.();
      stopRelayStatus?.();
      link.close();
      buffer.length = 0;
      update({ connection: WINDOW_CONNECTION.CLOSED });
    },
  };
}
