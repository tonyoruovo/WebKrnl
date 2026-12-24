/**
 * @fileoverview
 * @summary The types of `@webkrnl/transport`.
 * @author MathAid
 */

import type {
  IPacketEnvelope,
  IView,
  IControlInterface,
  IRetryOptions,
  IScopeRelay,
  IUnitDefinition,
} from '@webkrnl/core';

import type {
  HUB_TAG,
  WINDOW_MODES,
  WINDOW_REACHES,
  HUB_PARTITIONS,
  WINDOW_CONNECTIONS,
  RELAY_STATUSES,
} from './hub.const';

/**
 * @summary Carries Window broadcasts between tabs that the hub cannot join (ARCHITECTURE §11.3).
 *
 * @description
 * The Global transport implements it from M8: the server forwards a Window
 * envelope to every connection that subscribed with the same window id.
 * `publish` must not throw for transport failures. `connected` says whether
 * the relay is reachable now.
 *
 * @example
 * Example 1: What the client calls
 * ```ts
 * const stop = relay.subscribe(windowId, onEnvelope);
 * relay.publish(windowId, envelope);
 * ```
 *
 * @example
 * Example 2: An in-memory relay for tests
 * ```ts
 * const listeners = new Map<string, Set<(e: IPacketEnvelope) => void>>();
 * const relay: IWindowRelay = {
 *   publish: (w, e) => listeners.get(w)?.forEach((l) => l(e)),
 *   subscribe: (w, l) => { ... },
 *   connected: createStore(true).view,
 * };
 * ```
 *
 * @public
 */
export interface IWindowRelay {
  /**
   * @summary Sends a Window broadcast to the other connections of the same window.
   * @description It must not throw for a transport failure.
   * @example
   * What the client calls
   * ```ts
   * relay.publish(windowId, envelope);
   * ```
   * @param {string} windowId The window id of this browser session.
   * @param {IPacketEnvelope} envelope The broadcast.
   */
  publish(windowId: string, envelope: IPacketEnvelope): void;
  /**
   * @summary Receives the Window broadcasts that other connections of the same window send.
   * @example
   * What the client calls
   * ```ts
   * const stop = relay.subscribe(windowId, onEnvelope);
   * ```
   * @param {string} windowId The window id of this browser session.
   * @param {(envelope: IPacketEnvelope) => void} listener Called with each broadcast.
   * @returns {() => void} Stops the listener.
   */
  subscribe(windowId: string, listener: (envelope: IPacketEnvelope) => void): () => void;
  /**
   * @summary Tells if the relay can reach the server now, as a view.
   * @description The client counts a connected relay as `site` reach.
   */
  readonly connected: IView<boolean>;
}

/**
 * @summary How the client reaches the other tabs.
 * @public
 */
export type TWindowMode = (typeof WINDOW_MODES)[number];

/**
 * @summary Which tabs a Window broadcast reaches: the whole site, this origin only, or not known yet.
 * @public
 */
export type TWindowReach = (typeof WINDOW_REACHES)[number];

/**
 * @summary The state of the connection to the hub.
 * @public
 */
export type TWindowConnection = (typeof WINDOW_CONNECTIONS)[number];

/**
 * @summary The state of the Window relay. `none` means that no relay is set.
 * @public
 */
export type TRelayStatus = (typeof RELAY_STATUSES)[number];

/**
 * @summary The client's status.
 *
 * @description
 * `connection` is the link's state; `hub` whether the hub shares one
 * partition; `relay` the relay's state (`none` without one); `reach` what
 * that adds up to; `windowId` the browser session's window id, once known.
 *
 * @example
 * Example 1: Chrome, on a subdomain
 * ```ts
 * // { mode: 'iframe', connection: 'connected', hub: 'shared', relay: 'none', reach: 'site', windowId: 'w1' }
 * ```
 *
 * @example
 * Example 2: Safari without a relay
 * ```ts
 * // { mode: 'iframe', connection: 'connected', hub: 'partitioned', relay: 'none', reach: 'origin', windowId: 'w1' }
 * ```
 *
 * @public
 */
export interface IWindowStatus {
  /**
   * @summary How the client reaches the other tabs: `iframe`, `direct` or `single-origin`.
   */
  readonly mode: TWindowMode;
  /**
   * @summary The state of the link to the hub.
   * @description `idle` before `connect`, and `closed` after `close`.
   */
  readonly connection: TWindowConnection;
  /**
   * @summary Tells if all framed copies of the hub share one partition.
   * @description It stays `unknown` until a tab on another origin connects.
   */
  readonly hub: THubPartition;
  /**
   * @summary The state of the relay, or `none` without a relay.
   */
  readonly relay: TRelayStatus;
  /**
   * @summary The tabs that a Window broadcast reaches.
   * @description `site` means all tabs of the site. `origin` means the tabs of this origin only.
   */
  readonly reach: TWindowReach;
  /**
   * @summary The window id of this browser session, or `null` before the first connection.
   * @description A single-origin app has no window id.
   */
  readonly windowId: string | null;
}

/**
 * @summary Options for {@linkcode createWindowClient}.
 *
 * @description
 * - `hubUrl`: the hub page on the apex; leave it out for a single-origin app.
 * - `channel`: the `BroadcastChannel` name (default `__platform_window`; must match the hub page).
 * - `relay`: the relay for browsers that partition the hub (the Global transport, M8).
 * - `heartbeatMs` (default 10000), `timeoutMs` (default 5000), `retryBaseMs` (default 500): heartbeat and reconnection.
 * - `bufferSize` (default 100): envelopes held while connecting.
 * - `origin`, `cookies`, `link`, `random`: replace `location.origin`, `document.cookie`, the link and the jitter source (tests).
 *
 * @example
 * Example 1: A subdomain tab with a relay
 * ```ts
 * createWindowClient({ hubUrl: 'https://example.com/__platform/hub.html', relay: globalTransport.windowRelay });
 * ```
 *
 * @example
 * Example 2: A single-origin app
 * ```ts
 * createWindowClient({});
 * ```
 *
 * @public
 */
export interface IWindowClientOptions {
  /**
   * @summary The URL of the hub page on the apex.
   * @description Leave it out for a single-origin app.
   */
  readonly hubUrl?: string;
  /**
   * @summary The name of the `BroadcastChannel`.
   * @description The default is `__platform_window`. It must match the name in `renderHubPage`.
   */
  readonly channel?: string;
  /**
   * @summary The relay for browsers that partition the hub.
   * @description The Global transport gives one from M8.
   */
  readonly relay?: IWindowRelay;
  /**
   * @summary The time between two pings of the hub, in milliseconds.
   * @description The default is 10000.
   */
  readonly heartbeatMs?: number;
  /**
   * @summary The longest time to wait for `welcome` and for each `pong`, in milliseconds.
   * @description The default is 5000.
   */
  readonly timeoutMs?: number;
  /**
   * @summary The reconnections after a lost link (CC-09).
   * @description The defaults are no limit (`Infinity`), a first wait of 500
   * milliseconds and the `exponential-jitter` strategy. The wait grows with
   * each failure, up to 30 seconds. After the last retry, the connection stays
   * `disconnected`.
   */
  readonly retry?: IRetryOptions;
  /**
   * @summary The first wait before a reconnection, in milliseconds.
   * @description The default is 500. The wait grows with each failure, up to 30 seconds.
   * @deprecated Use `retry: { baseMs }` (CC-09). When both are set, `retry.baseMs` wins. A later release removes it.
   */
  readonly retryBaseMs?: number;
  /**
   * @summary The number of broadcasts that the client holds while it connects.
   * @description The default is 100. When the buffer is full, the oldest broadcast is dropped.
   */
  readonly bufferSize?: number;
  /**
   * @summary The origin of this tab.
   * @description The default is `location.origin`. Tests give a value.
   */
  readonly origin?: string;
  /**
   * @summary The cookie jar.
   * @description The default uses `document.cookie`. Tests give an in-memory jar.
   */
  readonly cookies?: ICookieJar;
  /**
   * @summary The link to the hub.
   * @description The default follows the mode. Tests give a fake link.
   */
  readonly link?: IHubLink;
  /**
   * @summary The source of random numbers for the backoff jitter.
   */
  readonly random?: () => number;
}

/**
 * @summary Options for `createWindowTransport`: the options of the client, and extra features.
 *
 * @example
 * Example 1: The client options only
 * ```ts
 * createWindowTransport({ hubUrl: 'https://example.com/hub.html' });
 * ```
 *
 * @example
 * Example 2: An extra feature
 * ```ts
 * createWindowTransport({ features: [relayMonitor] });
 * ```
 *
 * @public
 */
export interface IWindowTransportOptions extends IWindowClientOptions {
  /**
   * @summary Extra features of the subsystem (ARCHITECTURE §24.5).
   * @description A feature brings its own state, processors and features. It
   * cannot replace a built-in feature (`FeatureConflictError`). To switch a
   * built-in feature off, use the kernel option `disabled`.
   */
  readonly features?: readonly IUnitDefinition[];
}

/**
 * @summary One tab's connection to Window scope.
 *
 * @description
 * `connect` resolves once the link is open (and keeps reconnecting after a
 * failure, which it also rejects with). `publish` sends a Window broadcast
 * from this tab. `onEnvelope` receives broadcasts from other tabs, once each.
 * `status` is observable. `close` disconnects for good.
 *
 * @example
 * Example 1: Wiring it by hand
 * ```ts
 * const client = createWindowClient({ hubUrl });
 * client.onEnvelope((envelope) => console.log('from another tab', envelope.eventId));
 * await client.connect();
 * client.publish(envelope);
 * ```
 *
 * @example
 * Example 2: In a subsystem
 * ```ts
 * createWindowTransport({ hubUrl }); // builds its own client (transport.ts)
 * ```
 *
 * @public
 */
export interface IWindowClient {
  /**
   * @summary The status of the client, as a view.
   */
  readonly status: IView<IWindowStatus>;
  /**
   * @summary Opens the link to the hub.
   * @description After a failure, the client also reconnects with backoff.
   * Broadcasts in the buffer go out after the connection.
   * @example
   * Connecting at startup
   * ```ts
   * await client.connect();
   * ```
   * @returns {Promise<void>} Resolves when the link is open.
   * @throws {HubUnavailableError} When the hub does not answer in time.
   * @throws {HubClientClosedError} When the client is closed.
   */
  connect(): Promise<void>;
  /**
   * @summary Sends a Window broadcast from this tab to the other tabs.
   * @description The client sends through the hub, and also through the relay
   * while the hub is not known to be shared. While it connects, it buffers the broadcast.
   * @example
   * Sending a broadcast by hand
   * ```ts
   * client.publish(envelope);
   * ```
   * @param {IPacketEnvelope} envelope A Window-scope broadcast.
   * @throws {HubScopeError} When the envelope is not a Window-scope broadcast. It extends `TypeError`.
   */
  publish(envelope: IPacketEnvelope): void;
  /**
   * @summary Receives the broadcasts of the other tabs, one time each.
   * @example
   * Handing them to the Queue
   * ```ts
   * client.onEnvelope((envelope) => void queue.commands.ingest(envelope));
   * ```
   * @param {(envelope: IPacketEnvelope) => void} listener Called with each broadcast.
   * @returns {() => void} Stops the listener.
   */
  onEnvelope(listener: (envelope: IPacketEnvelope) => void): () => void;
  /**
   * @summary Disconnects for good.
   * @description The client stops its timers, removes the link and drops the buffer. `connect` then throws.
   * @example
   * Closing at teardown
   * ```ts
   * return () => client.close();
   * ```
   */
  close(): void;
  /**
   * @summary Sets the relay after the start, or removes it with `null`.
   * @description The window transport calls it when the Global transport of
   * Realtime starts or stops (docs/ARCHITECTURE.md §20.2).
   * @example
   * Binding the relay of Realtime
   * ```ts
   * client.setRelay(realtime.commands.windowRelay());
   * ```
   * @param {IWindowRelay | null} relay The relay.
   * @returns {void}
   */
  setRelay(relay: IWindowRelay | null): void;
}

/**
 * @summary Whether every framed copy of the hub shares one partition.
 * @public
 */
export type THubPartition = (typeof HUB_PARTITIONS)[number];

/**
 * @summary Reads and writes `document.cookie`, or a stand-in for tests.
 *
 * @example
 * Example 1: The default
 * ```ts
 * const jar: ICookieJar = { read: () => document.cookie, write: (c) => (document.cookie = c) };
 * ```
 *
 * @example
 * Example 2: A jar for tests
 * ```ts
 * let cookie = '';
 * const jar: ICookieJar = { read: () => cookie, write: (c) => (cookie = c.split(';')[0]) };
 * ```
 *
 * @public
 */
export interface ICookieJar {
  /**
   * @summary Returns all cookies, as `document.cookie` returns them.
   * @returns {string} The cookies, in the form `a=1; b=2`.
   */
  read(): string;
  /**
   * @summary Sets one cookie, as an assignment to `document.cookie` does.
   * @param {string} cookie The cookie with its attributes, for example `a=1; Path=/`.
   */
  write(cookie: string): void;
}

/**
 * @summary The window cookie's content.
 *
 * @example
 * Example 1: After the first tab
 * ```ts
 * // { windowId: 'w1', partitionId: 'p1', origin: 'https://a.example.com', hub: 'unknown' }
 * ```
 *
 * @example
 * Example 2: Using the window id
 * ```ts
 * relay.subscribe(state.windowId, onEnvelope);
 * ```
 *
 * @public
 */
export interface IWindowCookie {
  /**
   * @summary The random id of this browser session.
   * @description The relay groups connections by this id.
   */
  readonly windowId: string;
  /**
   * @summary The partition id of the first hub that connected.
   */
  readonly partitionId: string;
  /**
   * @summary The origin of the tab that connected first.
   */
  readonly origin: string;
  /**
   * @summary What the tabs learned about the hub: `unknown`, `shared` or `partitioned`.
   */
  readonly hub: THubPartition;
}

/**
 * @summary One tab's connection to the Window channel.
 *
 * @description
 * `open` connects (replacing an earlier connection) and resolves with the hub
 * partition's id, or `null` where it does not matter (a single-origin app).
 * `publish` sends an envelope to the other tabs.
 * `ping`, when present, checks that the hub still answers. `close`
 * disconnects.
 *
 * @example
 * Example 1: A link for tests
 * ```ts
 * const link: IHubLink = {
 *   open: async () => ({ partitionId: 'p1' }),
 *   publish: (envelope) => sent.push(envelope),
 *   close: () => {},
 * };
 * ```
 *
 * @example
 * Example 2: Heartbeat
 * ```ts
 * await link.ping?.(); // rejects when the hub stopped answering
 * ```
 *
 * @public
 */
export interface IHubLink {
  /**
   * @summary Connects, and replaces an earlier connection.
   * @example
   * Opening a link
   * ```ts
   * const { partitionId } = await link.open((envelope) => deliver(envelope));
   * ```
   * @param {(envelope: unknown) => void} onEnvelope Called with each message from the other tabs.
   * @returns {Promise<{ readonly partitionId: string | null }>} The partition id of the hub, or `null` where it does not matter.
   * @throws {HubUnavailableError} When the hub does not answer in time.
   */
  open(onEnvelope: (envelope: unknown) => void): Promise<{ readonly partitionId: string | null }>;
  /**
   * @summary Sends a broadcast to the other tabs.
   * @param {IPacketEnvelope} envelope The broadcast.
   */
  publish(envelope: IPacketEnvelope): void;
  /**
   * @summary Checks that the hub still answers.
   * @description Only the iframe link has it. A channel link needs no heartbeat.
   * @returns {Promise<void>} Resolves when the hub answers.
   * @throws {HubUnavailableError} When the hub does not answer in time.
   */
  ping?(): Promise<void>;
  /**
   * @summary Disconnects.
   * @description The iframe link removes its iframe. The channel link closes its channel.
   */
  close(): void;
}

/**
 * @summary Options for {@linkcode iframeLink}.
 *
 * @description
 * `hubUrl` is the hub page on the apex. `timeoutMs` (default 5000) bounds
 * the wait for `welcome` and for each `pong`. `document` and `window`
 * replace the globals.
 *
 * @example
 * Example 1: The usual
 * ```ts
 * iframeLink({ hubUrl: 'https://example.com/__platform/hub.html' });
 * ```
 *
 * @example
 * Example 2: A slow network
 * ```ts
 * iframeLink({ hubUrl, timeoutMs: 15_000 });
 * ```
 *
 * @public
 */
export interface IIframeLinkOptions {
  /**
   * @summary The URL of the hub page on the apex.
   */
  readonly hubUrl: string;
  /**
   * @summary The longest time to wait for `welcome` and for each `pong`, in milliseconds.
   * @description The default is 5000.
   */
  readonly timeoutMs?: number;
  /**
   * @summary The document to add the iframe to.
   * @description The default is the global `document`.
   */
  readonly document?: Document;
  /**
   * @summary The window to listen to messages on.
   * @description The default is the global `window`.
   */
  readonly window?: Window;
}

/**
 * @summary Options for {@linkcode channelLink}.
 *
 * @description
 * `channel` names the `BroadcastChannel` (default `__platform_window`; it
 * must match the hub page's). `partition` reads the partition id (a tab on
 * the apex passes `() => readPartitionId(indexedDB)`); without it the id is
 * `null`.
 *
 * @example
 * Example 1: A tab on the apex
 * ```ts
 * channelLink({ partition: () => readPartitionId(indexedDB) });
 * ```
 *
 * @example
 * Example 2: A single-origin app
 * ```ts
 * channelLink();
 * ```
 *
 * @public
 */
export interface IChannelLinkOptions {
  /**
   * @summary The name of the `BroadcastChannel`.
   * @description The default is `__platform_window`. It must match the hub page.
   */
  readonly channel?: string;
  /**
   * @summary Reads the partition id.
   * @description A tab on the apex gives `() => readPartitionId(indexedDB)`. Without it, the partition id is `null`.
   */
  readonly partition?: () => Promise<string>;
}

/**
 * @summary Options for {@linkcode renderHubPage}.
 *
 * @description
 * `allowedOrigins` lists the origins that may frame and talk to the hub
 * (exact origins, or `https://*.example.com`); it must not be empty.
 * `channel` names the `BroadcastChannel` (default `__platform_window`); every
 * client must use the same name.
 *
 * @example
 * Example 1: A site and its subdomains
 * ```ts
 * renderHubPage({ allowedOrigins: ['https://example.com', 'https://*.example.com'] });
 * ```
 *
 * @example
 * Example 2: Two apps sharing one apex, kept apart
 * ```ts
 * renderHubPage({ allowedOrigins: ['https://*.example.com'], channel: 'shop' });
 * ```
 *
 * @public
 */
export interface IHubPageOptions {
  /**
   * @summary The origins that can frame the hub and talk to it.
   * @description Use exact origins or `https://*.example.com` patterns. The list must not be empty.
   */
  readonly allowedOrigins: readonly string[];
  /**
   * @summary The name of the `BroadcastChannel`.
   * @description The default is `__platform_window`. All clients must use the same name.
   */
  readonly channel?: string;
}

/**
 * @summary The rendered hub page: its HTML, and the header values to serve it with.
 *
 * @description
 * `html` is the complete file. `csp` is the `Content-Security-Policy` header
 * value: nothing but the inline script (by hash), and `frame-ancestors` from
 * the allowlist. Do not send `X-Frame-Options` for this path.
 *
 * @example
 * Example 1: An nginx location
 * ```ts
 * console.log(`add_header Content-Security-Policy "${page.csp}";`);
 * ```
 *
 * @example
 * Example 2: Checking the hash in a test
 * ```ts
 * expect(page.csp).toContain(page.scriptHash);
 * ```
 *
 * @public
 */
export interface IHubPage {
  /**
   * @summary The full HTML file of the hub page.
   */
  readonly html: string;
  /**
   * @summary The value of the `Content-Security-Policy` header for the page.
   * @description It allows only the inline script, by hash, and sets
   * `frame-ancestors` from the allowlist.
   */
  readonly csp: string;
  /**
   * @summary The hash of the inline script, in CSP form: `'sha256-...'`.
   * @description The `csp` value contains it. A browser runs the script only when the hash matches.
   */
  readonly scriptHash: string;
}

/**
 * @summary The configuration the hub script receives.
 * @public
 */
export interface IHubConfig {
  /**
   * @summary The origins that may connect, with `*` for one subdomain level.
   */
  readonly allowedOrigins: readonly string[];
  /**
   * @summary The name of the `BroadcastChannel` of the hub.
   */
  readonly channel: string;
}

/**
 * @summary A message between a client and a hub.
 *
 * @description
 * Client to hub: `hello` (connect), `publish` (an envelope for the other
 * tabs), `ping`. Hub to client: `welcome` (with the hub's partition id),
 * `envelope` (from another tab), `pong`. Every message carries
 * `[HUB_TAG]: 1`.
 *
 * @example
 * Example 1: Connecting
 * ```ts
 * const hello: THubMessage = { [HUB_TAG]: 1, type: 'hello' };
 * ```
 *
 * @example
 * Example 2: Publishing
 * ```ts
 * const message: THubMessage = { [HUB_TAG]: 1, type: 'publish', envelope };
 * ```
 *
 * @public
 */
export type THubMessage = {
  /**
   * @summary The tag that marks a hub message. Its value is always 1.
   */
  readonly [HUB_TAG]: 1;
} & (
  | {
      /**
       * @summary A client asks to connect.
       */
      readonly type: 'hello';
    }
  | {
      /**
       * @summary The hub accepts the connection.
       */
      readonly type: 'welcome';
      /**
       * @summary The partition id of the hub, or `unavailable` when IndexedDB failed.
       */
      readonly partitionId: string;
    }
  | {
      /**
       * @summary A client sends a broadcast to the other tabs.
       */
      readonly type: 'publish';
      /**
       * @summary The Window-scope broadcast.
       */
      readonly envelope: IPacketEnvelope;
    }
  | {
      /**
       * @summary The hub delivers a broadcast from another tab.
       */
      readonly type: 'envelope';
      /**
       * @summary The Window-scope broadcast.
       */
      readonly envelope: IPacketEnvelope;
    }
  | {
      /**
       * @summary A client checks that the hub answers.
       */
      readonly type: 'ping';
    }
  | {
      /**
       * @summary The hub answers a `ping`.
       */
      readonly type: 'pong';
    }
);

/**
 * @summary The part of the NotificationCenter's control interface the transport uses.
 * @public
 */
export interface IRelayHost extends IControlInterface {
  /**
   * @summary The commands that the transport uses.
   */
  readonly commands: {
    /**
     * @summary Attaches the Window relay.
     * @param {IScopeRelay} relay The relay.
     * @returns {() => void} Detaches the relay.
     */
    attachRelay(relay: IScopeRelay): () => void;
  };
}

/**
 * @summary The part of Realtime that the window transport uses: the relay of its Global transport.
 * @public
 */
export interface IRelaySource extends IControlInterface {
  /**
   * @summary The commands of Realtime.
   */
  readonly commands: {
    /**
     * @summary Returns the Window relay, or `null` when Realtime has no Global transport.
     * @example
     * Reading the relay
     * ```ts
     * const relay = realtime.commands.windowRelay();
     * ```
     * @returns {IWindowRelay | null} The relay.
     */
    windowRelay?(): IWindowRelay | null;
  };
}

/**
 * @summary The part of the Queue's control interface the transport uses.
 * @public
 */
export interface IIngestTarget extends IControlInterface {
  /**
   * @summary The commands that the transport uses.
   */
  readonly commands: {
    /**
     * @summary Admits a broadcast from another tab.
     * @param {IPacketEnvelope} envelope The broadcast.
     * @returns {Promise<boolean>} `true` after the fan-out, `false` for a repeat.
     */
    ingest(envelope: IPacketEnvelope): Promise<boolean>;
  };
}

/**
 * @summary The Window transport's state: the client's status, and counters.
 *
 * @example
 * Example 1: Connected on Chrome
 * ```ts
 * // { mode: 'iframe', connection: 'connected', hub: 'shared', relay: 'none', reach: 'site', windowId: 'w1', sent: 3, received: 5, dropped: 0 }
 * ```
 *
 * @example
 * Example 2: Warning when cross-subdomain delivery is not available
 * ```ts
 * if (state.getSnapshot().reach === 'origin') console.warn('Window scope reaches this origin only.');
 * ```
 *
 * @public
 */
export interface IWindowTransportData extends IWindowStatus {
  /**
   * @summary The number of Window broadcasts that this tab sent.
   */
  sent: number;
  /**
   * @summary The number of broadcasts from other tabs that the transport gave to the Queue.
   */
  received: number;
  /**
   * @summary The number of broadcasts from other tabs that arrived while the Queue did not run.
   * @description The transport drops these broadcasts.
   */
  dropped: number;
}

/**
 * @summary The Window transport's control interface: its state, and a reconnect command.
 *
 * @example
 * Example 1: A reconnect button
 * ```ts
 * button.onclick = () => commands.reconnect();
 * ```
 *
 * @example
 * Example 2: Watching the connection
 * ```ts
 * views.state.subscribe(() => render(views.state.getSnapshot().connection));
 * ```
 *
 * @public
 */
export interface IWindowTransportControl {
  /**
   * @summary The commands of the Window transport.
   */
  readonly commands: {
    /**
     * @summary Connects the client again now.
     * @description Use it after a deployment fixed the hub page, instead of waiting for the backoff.
     * @example
     * A reconnect button
     * ```ts
     * button.onclick = () => commands.reconnect();
     * ```
     * @returns {Promise<void>} Resolves when the link is open.
     * @throws {HubUnavailableError} When the hub does not answer in time.
     */
    reconnect(): Promise<void>;
  };
  /**
   * @summary The views of the Window transport.
   */
  readonly views: {
    /**
     * @summary The state of the transport: the client status and the counters.
     */
    readonly state: IView<IWindowTransportData>;
  };
}
