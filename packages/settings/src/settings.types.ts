/**
 * @fileoverview
 * @summary The types of `@webkrnl/settings`.
 * @author MathAid
 */

import type { IControlInterface, IUnitDefinition, IView } from '@webkrnl/core';

import type { BANDWIDTH_MODES, SETTING_KINDS } from './settings.const';

/**
 * @summary A value that a setting can have: JSON data.
 * @public
 */
export type TSettingValue =
  | null
  | boolean
  | number
  | string
  | readonly TSettingValue[]
  | { readonly [key: string]: TSettingValue };

/**
 * @summary How much data the app may use: all of it, less, or as little as possible.
 * @public
 */
export type TBandwidthMode = (typeof BANDWIDTH_MODES)[number];

/**
 * @summary Where a setting applies: to this device, or to the user on every device.
 * @public
 */
export type TSettingKind = (typeof SETTING_KINDS)[number];

/**
 * @summary The definition of one setting.
 *
 * @description
 * A `device` setting belongs to the device, and stays after sign-out. A
 * `user` setting belongs to the signed-in user: it goes to the server through
 * `handlers.save`, comes back through `handlers.load`, and returns to its
 * default at sign-out.
 *
 * @example
 * Example 1: A theme
 * ```ts
 * const theme: ISettingDefinition<string> = {
 *   default: 'system',
 *   validate: (value) => value === 'system' || value === 'light' || value === 'dark',
 * };
 * ```
 *
 * @example
 * Example 2: A preference of the user
 * ```ts
 * const digest: ISettingDefinition<boolean> = { default: true, kind: 'user' };
 * ```
 *
 * @template T The type of the value.
 * @public
 */
export interface ISettingDefinition<T extends TSettingValue = TSettingValue> {
  /**
   * @summary The value before the first change, and after a reset.
   */
  readonly default: T;
  /**
   * @summary Tells if a value is allowed.
   * @description Without it, a value must have the same JSON type as the
   * default (or be `null` when the default is `null`).
   * @param {unknown} value The value to check.
   * @returns {boolean} `true` when the value is allowed.
   */
  validate?(value: unknown): boolean;
  /**
   * @summary Who the setting belongs to. The default is `device`.
   */
  readonly kind?: TSettingKind;
}

/**
 * @summary One change of one setting: the value, and the time of the change.
 *
 * @example
 * Example 1: A record
 * ```ts
 * // { key: 'dataSaver', value: true, timestamp: 1767225600000 }
 * ```
 *
 * @example
 * Example 2: In a broadcast
 * ```ts
 * receive: (packet) => console.info((packet.take() as ISettingRecord[]).map((r) => r.key));
 * ```
 *
 * @public
 */
export interface ISettingRecord {
  /**
   * @summary The key of the setting.
   */
  readonly key: string;
  /**
   * @summary The value after the change.
   */
  readonly value: TSettingValue;
  /**
   * @summary The time of the change, in Unix milliseconds. When two tabs disagree, the newer record wins.
   */
  readonly timestamp: number;
}

/**
 * @summary The functions that keep the user settings on a server.
 *
 * @example
 * Example 1: A REST endpoint
 * ```ts
 * const handlers: ISettingsHandlers = {
 *   load: async () => (await fetch('/api/me/settings')).json(),
 *   save: async (changes) => void (await fetch('/api/me/settings', { method: 'PATCH', body: JSON.stringify(changes) })),
 * };
 * ```
 *
 * @example
 * Example 2: Through Network
 * ```ts
 * const handlers: ISettingsHandlers = { save: (changes) => network.commands.patch('/api/me/settings', changes).then(() => {}) };
 * ```
 *
 * @public
 */
export interface ISettingsHandlers {
  /**
   * @summary Gets the user settings of the signed-in user.
   * @description Settings calls it when a user signs in, and on `commands.load()`.
   * Keys that are not `user` settings, and values that fail the check, are ignored.
   * @returns {Promise<Readonly<Record<string, TSettingValue>>>} The values, by key.
   */
  load?(): Promise<Readonly<Record<string, TSettingValue>>>;
  /**
   * @summary Saves changed user settings.
   * @description When it rejects, the change rolls back in every tab.
   * @param {Readonly<Record<string, TSettingValue>>} changes The new values, by key.
   * @returns {Promise<void>} Resolves when the server has them.
   */
  save?(changes: Readonly<Record<string, TSettingValue>>): Promise<void>;
}

/**
 * @summary Options for {@linkcode createSettings}.
 *
 * @example
 * Example 1: An app setting
 * ```ts
 * createSettings({ definitions: { 'editor.fontSize': { default: 14, validate: (v) => v === 12 || v === 14 || v === 16 } } });
 * ```
 *
 * @example
 * Example 2: Settings that follow the user
 * ```ts
 * createSettings({ handlers: { load, save } });
 * ```
 *
 * @public
 */
export interface ISettingsOptions {
  /**
   * @summary More settings, and changes to the built-in ones (same key).
   */
  readonly definitions?: Readonly<Record<string, ISettingDefinition>>;
  /**
   * @summary The functions that keep the user settings on a server.
   */
  readonly handlers?: ISettingsHandlers;
  /**
   * @summary The clock, in Unix milliseconds. The default is the clock of the kernel (`ctx.now()`).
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
 * @summary The state of Settings.
 *
 * @example
 * Example 1: After one change
 * ```ts
 * // { records: { dataSaver: { key: 'dataSaver', value: true, timestamp: 1767225600000 } }, saving: 0, lastError: null }
 * ```
 *
 * @example
 * Example 2: A failed save
 * ```ts
 * views.state.getSnapshot().lastError; // 'Not saved: 503'
 * ```
 *
 * @public
 */
export interface ISettingsData {
  /**
   * @summary The last change of each setting. The kernel persists it.
   * @description A setting without a record has its default.
   */
  records: Record<string, ISettingRecord>;
  /**
   * @summary The number of saves on the server that run now.
   */
  saving: number;
  /**
   * @summary The message of the last failed save or load, or `null`.
   */
  lastError: string | null;
}

/**
 * @summary The control interface of Settings.
 *
 * @example
 * Example 1: A settings page
 * ```ts
 * const { commands, views } = kernel.unit<ISettingsControl>('settings').control!;
 * views.values.subscribe(() => render(views.values.getSnapshot()));
 * mode.onchange = () => void commands.set('bandwidthMode', mode.value);
 * ```
 *
 * @example
 * Example 2: The analytics switch
 * ```ts
 * analytics.checked = commands.isAnalyticsEnabled();
 * analytics.onchange = () => (analytics.checked ? commands.enableAnalytics() : commands.disableAnalytics());
 * ```
 *
 * @public
 */
export interface ISettingsControl {
  /**
   * @summary The commands of Settings.
   */
  readonly commands: {
    /**
     * @summary Returns the value of a setting.
     * @example
     * The interval of a timer
     * ```ts
     * setInterval(sync, commands.get('syncInterval') as number);
     * ```
     * @param {string} key The key.
     * @returns {TSettingValue} The value, or the default when nobody changed it.
     * @throws {SettingValueError} For a key without a definition. It extends `RangeError`.
     */
    get(key: string): TSettingValue;
    /**
     * @summary Changes one setting.
     * @description The same as `update({ [key]: value })`.
     * @example
     * The data saver
     * ```ts
     * await commands.set('dataSaver', true);
     * ```
     * @param {string} key The key.
     * @param {TSettingValue} value The new value.
     * @returns {Promise<boolean>} `true`, or `false` when the save failed and the change rolled back.
     * @throws {SettingValueError} For a key without a definition, or a value that fails the check. It extends `RangeError`.
     */
    set(key: string, value: TSettingValue): Promise<boolean>;
    /**
     * @summary Changes several settings at once.
     * @description The change applies at once and goes to the other tabs.
     * When it has `user` settings and a `save` handler, they go to the
     * server. When the save fails, the change rolls back, the error goes to
     * the kernel's `onError`, and the promise resolves with `false`.
     * @example
     * The "save" button of a form
     * ```ts
     * const saved = await commands.update({ bandwidthMode: 'MINIMAL', dataSaver: true });
     * ```
     * @param {Readonly<Record<string, TSettingValue>>} changes The new values, by key.
     * @returns {Promise<boolean>} `true`, or `false` when the save failed and the change rolled back.
     * @throws {SettingValueError} For a key without a definition, or a value that fails the check. Nothing changes then. It extends `RangeError`.
     */
    update(changes: Readonly<Record<string, TSettingValue>>): Promise<boolean>;
    /**
     * @summary Sets settings back to their defaults.
     * @example
     * A "reset" button
     * ```ts
     * await commands.reset(); // every setting
     * await commands.reset(['dataSaver']);
     * ```
     * @param {readonly string[]} [keys] The keys. The default is every setting.
     * @returns {Promise<boolean>} `true`, or `false` when the save failed and the change rolled back.
     * @throws {SettingValueError} For a key without a definition. It extends `RangeError`.
     */
    reset(keys?: readonly string[]): Promise<boolean>;
    /**
     * @summary Gets the user settings from the server again (`handlers.load`).
     * @example
     * After the user changed them on another device
     * ```ts
     * await commands.load();
     * ```
     * @returns {Promise<void>} Resolves when they apply. A failure goes to `lastError` and `onError`.
     */
    load(): Promise<void>;
    /**
     * @summary Returns the keys of every defined setting.
     * @example
     * Building a form
     * ```ts
     * for (const key of commands.keys()) addField(key);
     * ```
     * @returns {readonly string[]} The keys.
     */
    keys(): readonly string[];
    /**
     * @summary Tells if the user granted analytics (Consent).
     * @example
     * The analytics switch
     * ```ts
     * analytics.checked = commands.isAnalyticsEnabled();
     * ```
     * @returns {boolean} `true` when the `analytics` category is granted.
     */
    isAnalyticsEnabled(): boolean;
    /**
     * @summary Grants analytics through Consent.
     * @example
     * The switch turns on
     * ```ts
     * commands.enableAnalytics();
     * ```
     * @returns {boolean} `true` when the grant changed.
     */
    enableAnalytics(): boolean;
    /**
     * @summary Revokes analytics through Consent. The essential work does not stop.
     * @example
     * The switch turns off
     * ```ts
     * commands.disableAnalytics();
     * ```
     * @returns {boolean} `true` when the grant changed.
     */
    disableAnalytics(): boolean;
  };
  /**
   * @summary The views of Settings.
   */
  readonly views: {
    /**
     * @summary The state: the records, the saves that run, and the last error.
     */
    readonly state: IView<ISettingsData>;
    /**
     * @summary The value of every defined setting, defaults included.
     */
    readonly values: IView<Readonly<Record<string, TSettingValue>>>;
  };
}

/**
 * @summary The part of Consent that Settings uses. Settings does not import `@webkrnl/consent`.
 * @internal
 */
export interface IConsentLike extends IControlInterface {
  readonly commands: {
    isGranted(category: string): boolean;
    grant(category: string): boolean;
    revoke(category: string): boolean;
  };
}

/**
 * @summary The part of Auth that Settings reads, to know when a user signs in.
 * @internal
 */
export interface IAuthLike extends IControlInterface {
  readonly views: {
    readonly state: IView<{
      readonly status?: string;
      readonly user?: { readonly id: string } | null;
    }>;
  };
}
