/**
 * @fileoverview
 * @summary The types of `@webkrnl/global-state`.
 * @author MathAid
 */

import type { IControlInterface, IUnitDefinition, IView, TImportance } from '@webkrnl/core';

import type { PLATFORM_STATUSES, PROBE_BANDWIDTH_MODES } from './global-state.const';

/**
 * @summary A source of connectivity and visibility.
 *
 * @description
 * `online()` and `visible()` read the current values; `subscribe` calls the
 * listener after either changes and returns the unsubscribe function.
 *
 * Global State reads one to fill its `online` and `visible` fields.
 *
 * @example
 * Example 1: Reading it
 * ```ts
 * if (!environment.online()) showOfflineBanner();
 * ```
 *
 * @example
 * Example 2: A source fed by a native shell
 * ```ts
 * const environment: IEnvironmentSource = {
 *   online: () => shell.isOnline,
 *   visible: () => shell.isForeground,
 *   subscribe: (listener) => shell.onChange(listener),
 * };
 * ```
 *
 * @public
 */
export interface IEnvironmentSource {
  /**
   * @summary Tells if the device has a network connection.
   * @description The browser source reads `navigator.onLine`. A `true` value
   * does not prove that the server is reachable.
   * @example
   * Holding a sync while offline
   * ```ts
   * if (!environment.online()) return;
   * ```
   * @returns {boolean} `true` when the device is online.
   */
  online(): boolean;
  /**
   * @summary Tells if the page is visible.
   * @description The browser source reads `document.visibilityState`.
   * @example
   * Pausing animations in a hidden tab
   * ```ts
   * if (!environment.visible()) pauseAnimations();
   * ```
   * @returns {boolean} `true` when the page is visible.
   */
  visible(): boolean;
  /**
   * @summary Calls `listener` after connectivity or visibility changes.
   * @param {() => void} listener Called with no arguments.
   * @returns {() => void} Removes the listener.
   */
  subscribe(listener: () => void): () => void;
}

/**
 * @summary An {@linkcode IEnvironmentSource} set by hand, for tests.
 *
 * @example
 * Example 1: Going offline
 * ```ts
 * environment.set({ online: false });
 * ```
 *
 * @example
 * Example 2: Hiding the page
 * ```ts
 * environment.set({ visible: false });
 * ```
 *
 * @public
 */
export interface IStaticEnvironment extends IEnvironmentSource {
  /**
   * @summary Changes connectivity or visibility and notifies subscribers.
   * @param {object} next The values to change.
   */
  set(next: { readonly online?: boolean; readonly visible?: boolean }): void;
}

/**
 * @summary One piece of work in progress.
 *
 * @description
 * `id` identifies it (the Queue uses packet message ids), `subsystemId` says
 * who is doing it, `importance` is its priority, `label` describes it for a
 * UI (for packets: the event id), and `startedAt` is when it began.
 *
 * @example
 * Example 1: A packet in flight
 * ```ts
 * // { id: 'm-1', subsystemId: 'auth', importance: 'HIGH', label: 'auth:refresh', startedAt: 1700000000000 }
 * ```
 *
 * @example
 * Example 2: Listing pending work for the user
 * ```ts
 * list.replaceChildren(...state.getSnapshot().pending!.map((w) => item(w.label ?? w.subsystemId)));
 * ```
 *
 * @public
 */
export interface IPendingWork {
  /**
   * @summary The id of the work.
   * @description The Queue uses the `messageId` of the packet. `endWork` takes the same id.
   */
  readonly id: string;
  /**
   * @summary The id of the subsystem that does the work.
   */
  readonly subsystemId: string;
  /**
   * @summary The importance of the work.
   */
  readonly importance: TImportance;
  /**
   * @summary A short text for the user, for example `Upload`, or `null`.
   * @description The Queue uses the event id of the packet.
   */
  readonly label: string | null;
  /**
   * @summary The time when the work started, in Unix milliseconds.
   */
  readonly startedAt: number;
}

/**
 * @summary Global State's state.
 *
 * @description
 * `status` is the derived {@linkcode TPlatformStatus}; `units` the
 * {@linkcode IUnitSummary} it was derived from; `pending` the work in
 * progress; `online` and `visible` the environment; `reachable` the result
 * of the reachability probe; `tabId` this tab's identity. Every key is
 * readable; none is persisted (all of it describes this session).
 *
 * @example
 * Example 1: A healthy, idle tab
 * ```ts
 * // { status: 'IDLE', tabId: 'tab_...', online: true, reachable: null, visible: true, pending: [], units: { ... } }
 * ```
 *
 * @example
 * Example 2: Reacting to going offline
 * ```ts
 * if (!state.getSnapshot().online) showOfflineBanner();
 * ```
 *
 * @public
 */
export interface IGlobalStateData {
  /**
   * @summary The status of the platform, derived from the units and the pending work.
   * @description Derived from `units`, the length of `pending` and the
   * `busyThreshold` option. Only {@linkcode derivePlatformStatus} computes it,
   * and a test checks that every change keeps it equal (CC-09 item 2.4).
   * `STOPPED` is set once, at shutdown.
   */
  status: TPlatformStatus;
  /**
   * @summary The id of this tab.
   * @description The id survives a reload. A duplicated tab gets a new id.
   */
  tabId: string;
  /**
   * @summary Tells if the device has a network connection, and the server answers.
   * @description
   * `true` when the environment reports a connection and `reachable` is not
   * `false`. Without a probe, it is the value of the environment
   * (`navigator.onLine` in a browser). The source of the online state of the
   * platform. Network copies it into `INetworkData.online` while Global State
   * runs. An application reads `online` here (CC-09 item 1.4, CC-15).
   */
  online: boolean;
  /**
   * @summary The result of the reachability probe.
   * @description
   * `true` when the last request of the probe reached its server, `false`
   * when it did not, and `null` without a probe or before its first result.
   * The probe ({@linkcode createReachabilityProbe}) and other code set it
   * with the command `setReachable` (ARCHITECTURE §10.1.1).
   */
  reachable: boolean | null;
  /**
   * @summary Tells if the page is visible.
   */
  visible: boolean;
  /**
   * @summary The work that is in progress, oldest first.
   */
  pending: IPendingWork[];
  /**
   * @summary The number of units in each condition.
   */
  units: IUnitSummary;
  /**
   * @summary The number of tabs of this origin with the platform open and shown, this tab included.
   * @description See {@linkcode createTabCounter}. It is 1 without Web Locks and `BroadcastChannel`.
   */
  tabs: number;
}

/**
 * @summary Global State's control interface.
 *
 * @description
 * `canAccept(importance)` answers admission for the current status.
 * `beginWork(work)` registers work in progress (refused, returning `false`,
 * when its importance is not admitted); `endWork(id)` removes it. `views.state`
 * is the readable {@linkcode IGlobalStateData}.
 *
 * The Queue calls `canAccept`, `beginWork` and `endWork` for every packet.
 *
 * @example
 * Example 1: Admission
 * ```ts
 * if (!control.commands.canAccept('LOW')) postpone(task);
 * ```
 *
 * @example
 * Example 2: Tracking a long task outside the Queue
 * ```ts
 * if (control.commands.beginWork({ id: 'import', subsystemId: 'sync', importance: 'MEDIUM', label: 'Import' })) {
 *   try { await importAll(); } finally { control.commands.endWork('import'); }
 * }
 * ```
 *
 * @public
 */
export interface IGlobalStateControl {
  /**
   * @summary The commands of Global State.
   */
  readonly commands: {
    /**
     * @summary Tells if the platform accepts work of this importance now.
     * @description `CRITICAL` work is always accepted. Nothing else is
     * accepted while the platform is `BUSY`. `LOW` work is not accepted while
     * the platform is `DEGRADED`.
     * @example
     * Postponing optional work
     * ```ts
     * if (!commands.canAccept('LOW')) postpone(task);
     * ```
     * @param {TImportance} importance The importance of the work.
     * @returns {boolean} `true` when the work is accepted.
     */
    canAccept(importance: TImportance): boolean;
    /**
     * @summary Records work that starts.
     * @description The work stays in `pending` until `endWork`. Global State
     * refuses work whose importance it does not accept now.
     * @example
     * Tracking an import
     * ```ts
     * if (commands.beginWork({ id: 'import', subsystemId: 'sync', importance: 'MEDIUM', label: 'Import' })) {
     *   try { await importAll(); } finally { commands.endWork('import'); }
     * }
     * ```
     * @param {object} work The `id`, `subsystemId`, `importance` and optional `label` of the work.
     * @returns {boolean} `true` when the work is recorded, `false` when it is refused.
     */
    beginWork(
      work: Omit<IPendingWork, 'startedAt' | 'label'> & { readonly label?: string },
    ): boolean;
    /**
     * @summary Removes work that ended.
     * @description An unknown id has no effect.
     * @example
     * Ending work in a `finally` block
     * ```ts
     * try { await upload(); } finally { commands.endWork('upload'); }
     * ```
     * @param {string} id The id that `beginWork` got.
     */
    endWork(id: string): void;
    /**
     * @summary Sets the result of a reachability check.
     * @description
     * `online` becomes `false` while the value is `false`. `null` removes the
     * result, for example when the probe stops. A value that does not change
     * the state does not notify the subscribers. The reachability probe calls
     * it. Other code can call it too, for example after a request to the
     * server of the application fails or succeeds.
     * @example
     * A failed request to the server of the application
     * ```ts
     * try { await api.save(note); } catch { commands.setReachable(false); }
     * ```
     * @param {boolean | null} reachable `true` when the server answered, `false` when it did not, `null` for no result.
     */
    setReachable(reachable: boolean | null): void;
  };
  /**
   * @summary The views of Global State.
   */
  readonly views: {
    /**
     * @summary The state of Global State: status, tab id, environment, reachability, pending work and units.
     */
    readonly state: IView<IGlobalStateData>;
  };
}

/**
 * @summary Options for {@linkcode createGlobalState}.
 *
 * @description
 * `busyThreshold` is the pending work above which the platform is `BUSY`
 * (default 50). `environment` replaces the browser environment.
 * `tabIdentity` configures tab identity, or `false` turns it off (the id is
 * then `'tab'`). `now` replaces the clock.
 *
 * @example
 * Example 1: A lower busy threshold
 * ```ts
 * createGlobalState({ busyThreshold: 20 });
 * ```
 *
 * @example
 * Example 2: In a test
 * ```ts
 * createGlobalState({ environment: createStaticEnvironment(), tabIdentity: false });
 * ```
 *
 * @public
 */
export interface IGlobalStateOptions {
  /**
   * @summary The number of pending works above which the platform is `BUSY`.
   * @description The default is 50.
   */
  readonly busyThreshold?: number;
  /**
   * @summary The source of the online and visibility states.
   * @description The default is {@linkcode createBrowserEnvironment}. Tests use {@linkcode createStaticEnvironment}.
   */
  readonly environment?: IEnvironmentSource;
  /**
   * @summary The options of the tab identity, or `false` to use the fixed id `'tab'`.
   * @description Use `false` in Node and in tests without `sessionStorage`.
   */
  readonly tabIdentity?: ITabIdentityOptions | false;
  /**
   * @summary Replacements of the browser APIs of the tab count, or `false` to turn it off.
   * @description See {@linkcode ITabCountOptions}. Without it, `tabs` stays 1.
   */
  readonly tabCount?: ITabCountOptions | false;
  /**
   * @summary The clock, in Unix milliseconds.
   * @description The default is the clock of the kernel (`ctx.now()`).
   * @deprecated Give `now` to the kernel (`IKernelOptions.now`). The unit reads it with `ctx.now()`. This option still wins when it is set. A later release removes it (CC-09).
   */
  readonly now?: () => number;
  /**
   * @summary Extra features of the subsystem (ARCHITECTURE §24.5).
   * @description A feature brings its own state, processors and features. It
   * cannot replace a built-in feature (`FeatureConflictError`). To switch a
   * built-in feature off, use the kernel option `disabled`.
   */
  readonly features?: readonly IUnitDefinition[];
}

/**
 * @summary The status of the whole platform.
 * @description
 * - `INITIALIZING`: some unit is still starting.
 * - `IDLE`: everything runs and there is spare capacity.
 * - `BUSY`: some unit is busy, or too much work is pending; only `CRITICAL` work is admitted.
 * - `DEGRADED`: some unit failed, is degraded, or waits for a missing dependency; `LOW` work is refused.
 * - `STOPPED`: the platform shut down; nothing is admitted.
 *
 * @public
 */
export type TPlatformStatus = (typeof PLATFORM_STATUSES)[number];

/**
 * @summary Counts of units by condition, as used to derive the platform status.
 *
 * @description
 * `total` counts every unit considered (destroyed units are left out).
 * `running` counts `READY`, `BUSY` and `DEGRADED` units; `busy`, `degraded`
 * and `failed` count those statuses; `waiting` counts units held back by a
 * dependency; `initializing` counts units starting, or not started yet.
 *
 * Exposed in Global State's view so a UI can explain the platform's state.
 *
 * @example
 * Example 1: A healthy platform
 * ```ts
 * // { total: 6, running: 6, busy: 0, degraded: 0, failed: 0, waiting: 0, initializing: 0 }
 * ```
 *
 * @example
 * Example 2: A missing optional package
 * ```ts
 * // { total: 6, running: 5, ..., waiting: 1 }  -> the platform is DEGRADED
 * ```
 *
 * @public
 */
export interface IUnitSummary {
  /**
   * @summary The number of units that the summary counts.
   * @description Global State leaves out itself and the destroyed units.
   */
  readonly total: number;
  /**
   * @summary The number of units that run: `READY`, `BUSY` or `DEGRADED`.
   */
  readonly running: number;
  /**
   * @summary The number of `BUSY` units.
   */
  readonly busy: number;
  /**
   * @summary The number of `DEGRADED` units.
   */
  readonly degraded: number;
  /**
   * @summary The number of `FAILED` units.
   */
  readonly failed: number;
  /**
   * @summary The number of units that wait for a dependency.
   */
  readonly waiting: number;
  /**
   * @summary The number of `INITIALIZING` units.
   */
  readonly initializing: number;
}

/**
 * @summary The parts of `navigator.locks` that the tab count needs.
 * @public
 */
export interface ITabLocks {
  /**
   * @summary Takes a lock and holds it until the callback's promise settles.
   * @param {string} name The name of the lock.
   * @param {() => Promise<void>} callback Runs when the lock is held.
   * @returns {Promise<void>} Settles when the lock is released.
   */
  request(name: string, callback: () => Promise<void>): Promise<void>;
  /**
   * @summary Lists the held and waiting locks of this origin.
   * @returns {Promise<{ held?: ReadonlyArray<{ name?: string }> }>} The locks.
   */
  query(): Promise<{ held?: ReadonlyArray<{ name?: string }> }>;
}

/**
 * @summary The page events that the tab count follows.
 * @public
 */
export interface ITabPage {
  /**
   * @summary Adds a listener.
   * @param {'pagehide' | 'pageshow' | 'visibilitychange'} type The event.
   * @param {() => void} listener The listener.
   * @returns {void}
   */
  addEventListener(type: 'pagehide' | 'pageshow' | 'visibilitychange', listener: () => void): void;
  /**
   * @summary Removes a listener.
   * @param {'pagehide' | 'pageshow' | 'visibilitychange'} type The event.
   * @param {() => void} listener The listener.
   * @returns {void}
   */
  removeEventListener(
    type: 'pagehide' | 'pageshow' | 'visibilitychange',
    listener: () => void,
  ): void;
}

/**
 * @summary Options for {@linkcode createTabCounter}. Every option replaces a browser API, for tests.
 *
 * @example
 * Example 1: Without Web Locks
 * ```ts
 * createTabCounter('tab_1', { locks: null });
 * ```
 *
 * @example
 * Example 2: Counting more often
 * ```ts
 * createTabCounter('tab_1', { intervalMs: 5000 });
 * ```
 *
 * @public
 */
export interface ITabCountOptions {
  /**
   * @summary The Web Locks. The default is `navigator.locks`; `null` uses the channel only.
   */
  readonly locks?: ITabLocks | null;
  /**
   * @summary Opens the channel. The default opens a `BroadcastChannel`; returning `null` disables it.
   * @returns {ITabChannel | null} The channel.
   */
  channel?(): ITabChannel | null;
  /**
   * @summary The page events. The default is `globalThis` when it has `addEventListener`.
   */
  readonly page?: ITabPage | null;
  /**
   * @summary Tells if the page is visible. The default reads `document.visibilityState`.
   * @returns {boolean} `true` when visible.
   */
  visible?(): boolean;
  /**
   * @summary The time between counts while the page is visible, in milliseconds. The default is 30 000.
   * @description It finds tabs that crashed. Messages on the channel make the other counts at once.
   */
  readonly intervalMs?: number;
}

/**
 * @summary A running tab count.
 * @public
 */
export interface ITabCounter {
  /**
   * @summary The number of tabs of this origin with the platform open and shown, this tab included.
   */
  readonly count: IView<number>;
  /**
   * @summary Releases the lock, tells the other tabs, and stops.
   * @returns {void}
   */
  close(): void;
}

/**
 * @summary A message on the channel.
 * @internal
 */
export type TMessage =
  { readonly type: 'changed' } | { readonly type: 'hello' | 'here' | 'bye'; readonly id: string };

/**
 * @summary The parts of `Storage` tab identity needs.
 * @public
 */
export type TTabIdStorage = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * @summary The parts of `BroadcastChannel` tab identity needs.
 * @public
 */
export interface ITabChannel {
  /**
   * @summary Sends a message to the other tabs.
   * @param {unknown} message A probe message.
   */
  postMessage(message: unknown): void;
  /**
   * @summary Listens to the messages of the other tabs.
   * @param {'message'} type The event type.
   * @param {(event: MessageEvent) => void} listener Called with each message.
   */
  addEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
  /**
   * @summary Stops a listener.
   * @param {'message'} type The event type.
   * @param {(event: MessageEvent) => void} listener The listener to remove.
   */
  removeEventListener(type: 'message', listener: (event: MessageEvent) => void): void;
  /**
   * @summary Closes the channel.
   */
  close(): void;
}

/**
 * @summary Options for {@linkcode resolveTabIdentity}.
 *
 * @description
 * Every option has a browser default: `storage` is `sessionStorage` (or an
 * in-memory store where it does not exist), `channel` opens a
 * `BroadcastChannel` (or none, which skips the duplicate check),
 * `probeTimeoutMs` is how long to wait for a `taken` reply (default 100), and
 * `ids` mints new ids (default `tab_` plus a random UUID).
 *
 * @example
 * Example 1: A shorter probe
 * ```ts
 * resolveTabIdentity({ probeTimeoutMs: 50 });
 * ```
 *
 * @example
 * Example 2: No duplicate detection
 * ```ts
 * resolveTabIdentity({ channel: () => null });
 * ```
 *
 * @public
 */
export interface ITabIdentityOptions {
  /**
   * @summary Where the id stays across reloads.
   * @description The default is `sessionStorage`, which a duplicated tab
   * copies. Where it does not exist, the default is an in-memory store.
   */
  readonly storage?: TTabIdStorage;
  /**
   * @summary Opens the probe channel.
   * @description Return `null` to skip the check for duplicated tabs. The
   * default opens a `BroadcastChannel`.
   */
  readonly channel?: () => ITabChannel | null;
  /**
   * @summary The longest wait for a `taken` reply, in milliseconds.
   * @description The default is 100. The probe ends at the first reply. With
   * Web Locks, the probe runs only when the lock of the stored id is held.
   */
  readonly probeTimeoutMs?: number;
  /**
   * @summary The Web Locks. The identity holds the lock `platform:tab-id:<id>` while the page is shown.
   * @description The default is `navigator.locks`. With `null`, every stored
   * id is checked with the probe on the channel.
   */
  readonly locks?: ITabLocks | null;
  /**
   * @summary The page events. The identity releases its lock in `pagehide` and takes it again in `pageshow`.
   * @description The default is `globalThis` when it has `addEventListener`.
   * A page that holds a Web Lock cannot enter the back-forward cache of every browser.
   */
  readonly page?: ITabPage | null;
  /**
   * @summary Makes a new id.
   * @description The default is `tab_` followed by a random UUID.
   */
  readonly ids?: () => string;
}

/**
 * @summary This tab's resolved identity.
 *
 * @description
 * `id` is the tab's id. While open, the identity answers other tabs' probes
 * for that id; `close` stops answering and closes the channel.
 *
 * @example
 * Example 1: Tagging data with the tab
 * ```ts
 * const draftKey = `draft:${identity.id}`;
 * ```
 *
 * @example
 * Example 2: Closing on shutdown
 * ```ts
 * addEventListener('pagehide', () => identity.close());
 * ```
 *
 * @public
 */
export interface ITabIdentity {
  /**
   * @summary The id of this tab.
   */
  readonly id: string;
  /**
   * @summary Stops the answers to probes and closes the channel.
   * @example
   * Closing on shutdown
   * ```ts
   * addEventListener('pagehide', () => identity.close());
   * ```
   */
  close(): void;
}

/** @summary The probe protocol's messages. @internal */
export type TProbeMessage =
  | { readonly type: 'probe'; readonly id: string; readonly nonce: string }
  | { readonly type: 'taken'; readonly id: string; readonly nonce: string };

/**
 * @summary A bandwidth mode of Settings, as the reachability probe reads it.
 * @description `FULL`, `CONSERVATIVE` or `MINIMAL`. The data saver of
 * Settings counts as `MINIMAL`.
 * @public
 */
export type TProbeBandwidthMode = (typeof PROBE_BANDWIDTH_MODES)[number];

/**
 * @summary Options for {@linkcode createReachabilityProbe}.
 *
 * @description
 * `url` is the address that the probe requests. It is required, and it must
 * not be `localhost` (owner decision, CC-15). `intervalMs` sets the time
 * between two checks for each bandwidth mode of Settings. `timeoutMs` is the
 * time to wait for an answer. `fetch` and `environment` replace the browser,
 * for tests.
 *
 * @example
 * Example 1: The health endpoint of the application
 * ```ts
 * createReachabilityProbe({ url: 'https://api.example.com/health' });
 * ```
 *
 * @example
 * Example 2: Check more often on a fast connection
 * ```ts
 * createReachabilityProbe({ url: 'https://api.example.com/health', intervalMs: { FULL: 10_000 } });
 * ```
 *
 * @public
 */
export interface IReachabilityOptions {
  /**
   * @summary The address that the probe requests.
   * @description
   * An absolute `http:` or `https:` URL without a user name or password. The
   * host must not be `localhost`, a name that ends in `.localhost`, a
   * loopback address (`127.0.0.0/8`, `[::1]`) or `0.0.0.0`. A page served
   * with `https:` cannot request an `http:` URL (mixed content). Any answer
   * counts as reached: a 2xx, 3xx, 4xx or 5xx status, also without CORS
   * headers. Use an endpoint that answers fast, without a large body.
   */
  readonly url: string;
  /**
   * @summary The time between two checks, for each bandwidth mode of Settings, in milliseconds.
   * @description The default is {@linkcode DEFAULT_PROBE_INTERVALS}. A
   * missing mode keeps its default. Each value must be a positive number.
   */
  readonly intervalMs?: Partial<Readonly<Record<TProbeBandwidthMode, number>>>;
  /**
   * @summary The time to wait for an answer, in milliseconds.
   * @description The default is {@linkcode DEFAULT_PROBE_TIMEOUT_MS}. It must be a positive number.
   */
  readonly timeoutMs?: number;
  /**
   * @summary The `fetch` function to use.
   * @description The default is `globalThis.fetch`. Tests give a fake.
   */
  readonly fetch?: (url: string, init: RequestInit) => Promise<unknown>;
  /**
   * @summary The source of the connection and visibility states.
   * @description The default is {@linkcode createBrowserEnvironment}. The
   * probe pauses while the environment is offline or the page is hidden.
   */
  readonly environment?: IEnvironmentSource;
}

/**
 * @summary The state of the reachability probe.
 *
 * @description
 * `reachable` is the result of the last check (`null` before the first
 * result). `failures` counts the checks that failed since the last success.
 * `mode` is the bandwidth mode that sets the interval now. `nextCheckAt` is
 * the time of the next check, or `null` while the probe pauses. Every key is
 * readable.
 *
 * @example
 * Example 1: The server answers
 * ```ts
 * // { url: 'https://api.example.com/health', reachable: true, checkedAt: 1767225600000, failures: 0, mode: 'FULL', nextCheckAt: 1767225630000 }
 * ```
 *
 * @example
 * Example 2: Showing the last check
 * ```ts
 * const { reachable, checkedAt } = probe.views.state.getSnapshot();
 * ```
 *
 * @public
 */
export interface IReachabilityData {
  /**
   * @summary The address that the probe requests.
   */
  url: string;
  /**
   * @summary The result of the last check.
   * @description `true` when the request reached the server, `false` when it did not, `null` before the first result.
   */
  reachable: boolean | null;
  /**
   * @summary The time of the last result, in Unix milliseconds, or `null` before the first result.
   */
  checkedAt: number | null;
  /**
   * @summary The number of checks that failed since the last success.
   * @description The wait before the next check doubles with each failure, up to {@linkcode PROBE_MAX_BACKOFF_FACTOR} times the interval.
   */
  failures: number;
  /**
   * @summary The bandwidth mode that sets the interval now.
   */
  mode: TProbeBandwidthMode;
  /**
   * @summary The time of the next check, in Unix milliseconds, or `null` while the probe pauses.
   * @description The probe pauses while the environment is offline or the page is hidden.
   */
  nextCheckAt: number | null;
}

/**
 * @summary The control interface of the reachability probe.
 *
 * @description
 * `check()` checks now and returns the result. `views.state` is the readable
 * {@linkcode IReachabilityData}. The kernel knows the probe as
 * `global-state/reachability`.
 *
 * @example
 * Example 1: Check now, after a request failed
 * ```ts
 * await kernel.controls['global-state/reachability']?.commands.check();
 * ```
 *
 * @example
 * Example 2: Show the last check
 * ```ts
 * const probe = kernel.unit<IReachabilityControl>('global-state/reachability').control;
 * probe?.views.state.subscribe(() => render(probe.views.state.getSnapshot()));
 * ```
 *
 * @public
 */
export interface IReachabilityControl {
  /**
   * @summary The commands of the probe.
   */
  readonly commands: {
    /**
     * @summary Checks now, and returns the result.
     * @description A check that runs already is not started again: the call
     * returns its result. The next check is then scheduled from now.
     * @example
     * After a request to the server failed
     * ```ts
     * if (!(await commands.check())) showOfflineBanner();
     * ```
     * @returns {Promise<boolean>} `true` when the request reached the server.
     */
    check(): Promise<boolean>;
  };
  /**
   * @summary The views of the probe.
   */
  readonly views: {
    /**
     * @summary The state of the probe.
     */
    readonly state: IView<IReachabilityData>;
  };
}

/**
 * @summary The part of Settings that the probe reads.
 * @internal
 */
export interface IProbeSettings extends IControlInterface {
  readonly views: { readonly values: IView<Readonly<Record<string, unknown>>> };
}
