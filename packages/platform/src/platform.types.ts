/**
 * @fileoverview
 * @summary The types of `@webkrnl/platform`.
 * @author MathAid
 */

import type { IAnalyticsControl, IAnalyticsOptions } from '@webkrnl/analytics';
import type { IAuthControl, IAuthOptions } from '@webkrnl/auth';
import type { IConsentControl, IConsentOptions } from '@webkrnl/consent';
import type {
  ISubsystemDefinition,
  IStatePersistence,
  IRouteSource,
  IKernelOptions,
  Kernel,
} from '@webkrnl/core';
import type { ICryptoControl, ICryptoOptions } from '@webkrnl/crypto';
import type { IDesignSystemControl, IDesignSystemOptions } from '@webkrnl/design-system';
import type { IGlobalStateControl, IGlobalStateOptions } from '@webkrnl/global-state';
import type { IWindowTransportControl, IWindowClientOptions } from '@webkrnl/hub';
import type { ILoggerControl, ILoggerOptions } from '@webkrnl/logger';
import type { INetworkControl, INetworkOptions } from '@webkrnl/network';
import type { INotificationControl, INotificationOptions } from '@webkrnl/notification';
import type { IQueueControl, IQueueOptions } from '@webkrnl/queue';
import type { IRealtimeControl, IRealtimeOptions } from '@webkrnl/realtime';
import type { ISettingsControl, ISettingsOptions } from '@webkrnl/settings';
import type { IStorageControl, IStorageOptions } from '@webkrnl/storage';
import type { ISyncControl, ISyncOptions } from '@webkrnl/sync';
import type { ITranslationControl, ITranslationOptions } from '@webkrnl/translation';

/**
 * @summary The control interface of each subsystem of the catalogue, by id.
 *
 * @example
 * A typed lookup
 * ```ts
 * const settings: IPlatformControls['settings'] | undefined = platform.unit('settings');
 * ```
 *
 * @public
 */
export interface IPlatformControls {
  /**
   * @summary Global State.
   */
  readonly 'global-state': IGlobalStateControl;
  /**
   * @summary The Queue.
   */
  readonly queue: IQueueControl;
  /**
   * @summary The Notification Center.
   */
  readonly notification: INotificationControl;
  /**
   * @summary The Logger.
   */
  readonly logger: ILoggerControl;
  /**
   * @summary The Window transport (`@webkrnl/hub`).
   */
  readonly window: IWindowTransportControl;
  /**
   * @summary Crypto.
   */
  readonly crypto: ICryptoControl;
  /**
   * @summary Storage.
   */
  readonly storage: IStorageControl;
  /**
   * @summary Consent.
   */
  readonly consent: IConsentControl;
  /**
   * @summary Settings.
   */
  readonly settings: ISettingsControl;
  /**
   * @summary Network.
   */
  readonly network: INetworkControl;
  /**
   * @summary Auth.
   */
  readonly auth: IAuthControl;
  /**
   * @summary Sync.
   */
  readonly sync: ISyncControl;
  /**
   * @summary Realtime.
   */
  readonly realtime: IRealtimeControl;
  /**
   * @summary Translation.
   */
  readonly translation: ITranslationControl;
  /**
   * @summary Analytics.
   */
  readonly analytics: IAnalyticsControl;
  /**
   * @summary The Design System.
   */
  readonly 'design-system': IDesignSystemControl;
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
 * @public
 */
export interface IPlatformOptions {
  /**
   * @summary The name of the app. It names the databases (`<appName>-state`, `<appName>-data`). The default is `app`.
   */
  readonly appName?: string;
  /**
   * @summary The options of Global State.
   */
  readonly globalState?: IGlobalStateOptions;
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
  readonly hub?: boolean | IWindowClientOptions;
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
   */
  readonly units?: readonly ISubsystemDefinition[];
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
   * @summary More kernel options, for tests: ids, the clock, view scheduling, processors.
   */
  readonly kernel?: Pick<IKernelOptions, 'ids' | 'now' | 'schedule' | 'processors'>;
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
 * @public
 */
export interface IPlatform {
  /**
   * @summary The kernel, for what the platform does not wrap.
   */
  readonly kernel: Kernel;
  /**
   * @summary The ids of the subsystems that the platform registered, in boot order of the catalogue.
   */
  readonly ids: readonly string[];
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
   * @summary Returns the control interface of a running unit of the app.
   * @template C The control interface.
   * @param {string} id The id.
   * @returns {C | undefined} The control interface, or `undefined` while it does not run.
   */
  unit<C>(id: string): C | undefined;
}
