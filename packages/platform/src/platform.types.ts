/**
 * @fileoverview
 * @summary The types of `@webkrnl/platform`.
 * @author MathAid
 */

import type {
  IDesignSystemControl,
  IDesignSystemOptions,
  ITranslationControl,
  ITranslationOptions,
} from '@webkrnl/branding';
import type {
  ISubsystemDefinition,
  IStatePersistence,
  IRouteSource,
  IKernelOptions,
  IUnitHandle,
  Kernel,
  TControlOf,
  TControlsOf,
  TKernelControls,
} from '@webkrnl/core';
import type {
  IAnalyticsControl,
  IAnalyticsOptions,
  ILoggerControl,
  ILoggerOptions,
} from '@webkrnl/diagnostics';
import type {
  ICryptoControl,
  ICryptoOptions,
  IConsentControl,
  IConsentOptions,
  IAuthControl,
  IAuthOptions,
} from '@webkrnl/security';
import type {
  IDeviceControl,
  IDeviceOptions,
  ISettingsControl,
  ISettingsOptions,
  IStorageControl,
  IStorageOptions,
  ISyncControl,
  ISyncOptions,
} from '@webkrnl/state';
import type {
  IWindowTransportControl,
  IWindowTransportOptions,
  INetworkControl,
  INetworkOptions,
  INotificationControl,
  INotificationOptions,
  IQueueControl,
  IQueueOptions,
  IRealtimeControl,
  IRealtimeOptions,
} from '@webkrnl/transport';

/**
 * @summary The control interface of each subsystem of the catalogue, by id.
 * @description A member of a group has its full id: `state/device` (ARCHITECTURE §26.3).
 *
 * @example
 * A typed lookup
 * ```ts
 * const settings: IPlatformControls['state/settings'] | undefined = platform.unit('state/settings');
 * ```
 *
 * @public
 */
export interface IPlatformControls {
  /**
   * @summary Device, a member of the State group (it was Global State).
   */
  readonly 'state/device': IDeviceControl;
  /**
   * @summary The Queue, a member of the Transport group.
   */
  readonly 'transport/queue': IQueueControl;
  /**
   * @summary The Notification Center, a member of the Transport group.
   */
  readonly 'transport/notification': INotificationControl;
  /**
   * @summary The Logger, a member of the Diagnostics group.
   */
  readonly 'diagnostics/logger': ILoggerControl;
  /**
   * @summary The Window transport (the hub), a member of the Transport group.
   */
  readonly 'transport/window': IWindowTransportControl;
  /**
   * @summary Crypto, a member of the Security group.
   */
  readonly 'security/crypto': ICryptoControl;
  /**
   * @summary Storage, a member of the State group.
   */
  readonly 'state/storage': IStorageControl;
  /**
   * @summary Consent, a member of the Security group.
   */
  readonly 'security/consent': IConsentControl;
  /**
   * @summary Settings, a member of the State group.
   */
  readonly 'state/settings': ISettingsControl;
  /**
   * @summary Network, a member of the Transport group.
   */
  readonly 'transport/network': INetworkControl;
  /**
   * @summary Auth, a member of the Security group.
   */
  readonly 'security/auth': IAuthControl;
  /**
   * @summary Sync, a member of the State group.
   */
  readonly 'state/sync': ISyncControl;
  /**
   * @summary Realtime, a member of the Transport group.
   */
  readonly 'transport/realtime': IRealtimeControl;
  /**
   * @summary Translation, a member of the Branding group.
   */
  readonly 'branding/translation': ITranslationControl;
  /**
   * @summary Analytics, a member of the Diagnostics group.
   */
  readonly 'diagnostics/analytics': IAnalyticsControl;
  /**
   * @summary The Design System, a member of the Branding group.
   */
  readonly 'branding/design-system': IDesignSystemControl;
}

/**
 * @summary Options for {@linkcode createPlatform}.
 *
 * @description
 * For each optional subsystem, `true` or its options turns it on, and `false`
 * turns it off. The default is on for `hub`, `crypto`, `storage`, `consent`,
 * `settings`, `network`, `sync`, `translation` and `designSystem`. `auth`,
 * `realtime` and `analytics` are on only when their options are given.
 *
 * @example
 * Example 1: The defaults, with a name
 * ```ts
 * createPlatform({ appName: 'notes' });
 * ```
 *
 * @example
 * Example 2: A site on subdomains, with sign-in and telemetry
 * ```ts
 * createPlatform({ appName: 'shop', hub: { hubUrl: 'https://shop.example/__platform/hub.html' }, auth: { handlers }, analytics: { endpoint: '/t' } });
 * ```
 *
 * @example
 * Example 3: Without Sync and the Global outbox, as the user chose
 * ```ts
 * createPlatform({ appName: 'notes', kernel: { disabled: savedChoices.off } });
 * ```
 *
 * @template TUnits The units of the app. Their literal ids type `platform.controls`.
 * @public
 */
export interface IPlatformOptions<
  TUnits extends readonly ISubsystemDefinition[] = readonly ISubsystemDefinition[],
> {
  /**
   * @summary The name of the app. It names the databases (`<appName>-state`, `<appName>-data`). The default is `app`.
   */
  readonly appName?: string;
  /**
   * @summary The options of Device, the centralized member of the State group (it was `globalState`).
   */
  readonly device?: IDeviceOptions;
  /**
   * @summary The options of the Queue (the fan-out comes from the Notification Center).
   */
  readonly queue?: Omit<IQueueOptions, 'fanOut'>;
  /**
   * @summary The options of the Notification Center.
   */
  readonly notification?: INotificationOptions;
  /**
   * @summary The options of the Logger.
   */
  readonly logger?: ILoggerOptions;
  /**
   * @summary The Window transport. Without `hubUrl`, Window scope covers one origin.
   * @description On by default in a browser. Where there is no `location` (Node), it is on only with options that give an `origin`.
   */
  readonly hub?: boolean | IWindowTransportOptions;
  /**
   * @summary Crypto.
   */
  readonly crypto?: boolean | ICryptoOptions;
  /**
   * @summary Storage. The default database is `<appName>-data`.
   */
  readonly storage?: boolean | IStorageOptions;
  /**
   * @summary Consent.
   */
  readonly consent?: boolean | IConsentOptions;
  /**
   * @summary Settings. With the Design System, its appearance settings are added.
   */
  readonly settings?: boolean | ISettingsOptions;
  /**
   * @summary Network.
   */
  readonly network?: boolean | INetworkOptions;
  /**
   * @summary Auth. Off unless its options (with the handlers) are given.
   */
  readonly auth?: false | IAuthOptions<never>;
  /**
   * @summary Sync.
   */
  readonly sync?: boolean | ISyncOptions;
  /**
   * @summary Realtime. Off unless its options (with the URL) are given.
   */
  readonly realtime?: false | IRealtimeOptions;
  /**
   * @summary Translation.
   */
  readonly translation?: boolean | ITranslationOptions;
  /**
   * @summary Analytics. Off unless its options (with an endpoint or a send function) are given.
   */
  readonly analytics?: false | IAnalyticsOptions;
  /**
   * @summary The Design System.
   */
  readonly designSystem?: boolean | IDesignSystemOptions;
  /**
   * @summary The units of the app. Their ids must not be the ids of the catalogue.
   * @description The platform knows them at construction, so `platform.controls` has a property for each (ARCHITECTURE §24.3).
   */
  readonly units?: TUnits;
  /**
   * @summary The kernel persistence. The default is `createStatePersistence({ database: '<appName>-state' })`; `false` keeps no state.
   */
  readonly persistence?: IStatePersistence | false;
  /**
   * @summary The route source of Page scope. The default is the browser source; a router adapter gives its own.
   */
  readonly routes?: IRouteSource | null;
  /**
   * @summary Receives the errors that have no caller. The default sends them to the Logger, and to `console.error`.
   * @param {unknown} error The error.
   * @param {string} unitId The unit that reported it.
   * @returns {void}
   */
  onError?(error: unknown, unitId: string): void;
  /**
   * @summary More kernel options: the units to keep off, and for tests ids, the clock, the random source, view scheduling and processors.
   * @description `disabled` lists the full ids of the units that must not
   * start (ARCHITECTURE §24.1). The platform does not keep this list: the
   * application keeps its own record of what it switched off, and gives the
   * list again at each start.
   */
  readonly kernel?: Pick<
    IKernelOptions,
    'ids' | 'now' | 'random' | 'schedule' | 'processors' | 'disabled'
  >;
}

/**
 * @summary A booted (or bootable) set of subsystems.
 *
 * @example
 * Example 1: Starting
 * ```ts
 * const platform = createPlatform({ appName: 'notes' });
 * await platform.start();
 * ```
 *
 * @example
 * Example 2: A unit of the app
 * ```ts
 * platform.unit<CartControl>('cart')?.commands.add(item);
 * ```
 *
 * @example
 * Example 3: A unit that the app loads later
 * ```ts
 * const cart = await platform.load(createCart());
 * cart.control?.commands.add(item);
 * ```
 *
 * @template TUnits The units of the app that the platform got at construction.
 * @template TOptional The controls of the units that the app can load later, by id.
 * @public
 */
export interface IPlatform<
  TUnits extends readonly ISubsystemDefinition[] = readonly ISubsystemDefinition[],
  TOptional extends object = Record<never, never>,
> {
  /**
   * @summary The kernel, for what the platform does not wrap.
   */
  readonly kernel: Kernel;
  /**
   * @summary The ids of the subsystems that the platform has now: the catalogue, the units of the app, and the units that `load` added.
   */
  readonly ids: readonly string[];
  /**
   * @summary The control interface of each subsystem, by id (ARCHITECTURE §24.3).
   * @description The subsystems of the catalogue and the units of the app
   * from the options are known: their property always exists, and the value
   * is `undefined` while the subsystem does not run or is turned off. A unit
   * that `load` adds has its property only while it is loaded.
   * `isControlInterface` removes `undefined`.
   */
  readonly controls: TKernelControls<IPlatformControls & TControlsOf<TUnits>, TOptional>;
  /**
   * @summary Resolves after `start` ends.
   */
  readonly ready: Promise<void>;
  /**
   * @summary Starts every subsystem. A second call does nothing.
   * @returns {Promise<void>} Resolves when every subsystem has started or failed.
   */
  start(): Promise<void>;
  /**
   * @summary Stops every subsystem, in reverse order.
   * @returns {Promise<void>} Resolves when every subsystem is destroyed.
   */
  stop(): Promise<void>;
  /**
   * @summary Returns the control interface of a running unit.
   * @template K The id, for a subsystem of the catalogue.
   * @param {K} id The id.
   * @returns {IPlatformControls[K] | undefined} The control interface, or `undefined` while it does not run.
   */
  unit<K extends keyof IPlatformControls>(id: K): IPlatformControls[K] | undefined;
  /**
   * @summary Returns the control interface of a running unit of the app, from the options.
   * @template K The id of a unit of the app.
   * @param {K} id The id.
   * @returns {TControlsOf<TUnits>[K] | undefined} The control interface, or `undefined` while it does not run.
   */
  unit<K extends Exclude<keyof TControlsOf<TUnits>, keyof IPlatformControls> & string>(
    id: K,
  ): TControlsOf<TUnits>[K] | undefined;
  /**
   * @summary Returns the control interface of a running unit of the app.
   * @template C The control interface.
   * @param {string} id The id.
   * @returns {C | undefined} The control interface, or `undefined` while it does not run.
   */
  unit<C>(id: string): C | undefined;
  /**
   * @summary Adds a unit of the app after the start (ARCHITECTURE §24.2).
   * @description The same as `kernel.load`, with the rule of the catalogue:
   * the id must not be the id of a subsystem of the catalogue.
   * @example
   * Loading a module on demand
   * ```ts
   * const cart = await platform.load(createCart());
   * ```
   * @template TDefinition The definition.
   * @param {TDefinition} definition The unit.
   * @returns {Promise<IUnitHandle<TControlOf<TDefinition>>>} The handle of the unit, after its start attempt.
   * @throws {PlatformUnitIdError} When the id is the id of a subsystem of the catalogue.
   * @throws {DuplicateUnitError} When the platform has a unit with the same id.
   */
  load<const TDefinition extends ISubsystemDefinition>(
    definition: TDefinition,
  ): Promise<IUnitHandle<TControlOf<TDefinition>>>;
  /**
   * @summary Removes a unit (ARCHITECTURE §24.2).
   * @description The same as `kernel.unload`. A centralized subsystem cannot be unloaded.
   * @example
   * Unloading a module
   * ```ts
   * await platform.unload('cart');
   * ```
   * @param {string} id The id of the unit.
   * @returns {Promise<void>} Resolves after the unit is gone.
   * @throws {UnknownUnitError} For an id that the platform does not have.
   * @throws {CentralizedDestroyError} For a centralized subsystem.
   */
  unload(id: string): Promise<void>;
}
