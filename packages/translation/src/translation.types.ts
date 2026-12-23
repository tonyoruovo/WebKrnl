/**
 * @fileoverview
 * @summary The types of `@webkrnl/translation`.
 * @author MathAid
 */

import type {
  IControlInterface,
  IUnitDefinition,
  IView,
  THostKind,
  TTextDirection,
} from '@webkrnl/core';

import type { DATE_NODE_TYPES, CURRENCY_DISPLAYS } from './translation.const';

/**
 * @summary A request to the processor `compile`: the messages of one catalog.
 * @public
 */
export interface ICompileRequest {
  /**
   * @summary The messages, by key, in ICU MessageFormat.
   */
  readonly messages: Readonly<Record<string, string>>;
}

/**
 * @summary The result of the processor `compile`.
 *
 * @example
 * Example 1: One bad message
 * ```ts
 * // { messages: { ok: ['Fine'], bad: null }, errors: [{ key: 'bad', message: 'Missing "}" at 4.' }] }
 * ```
 *
 * @example
 * Example 2: Reporting the errors
 * ```ts
 * for (const { key, message } of result.errors) console.warn(`${key}: ${message}`);
 * ```
 *
 * @public
 */
export interface ICompileResult {
  /**
   * @summary The parsed messages, by key. A message that does not parse is `null`.
   */
  readonly messages: Readonly<Record<string, TCompiledMessage | null>>;
  /**
   * @summary The errors, one for each message that does not parse.
   */
  readonly errors: ReadonlyArray<{ readonly key: string; readonly message: string }>;
}

/**
 * @summary One node of a parsed message.
 *
 * @description
 * A string is literal text. The other nodes are arguments: `argument`
 * (the value as text), `number`, `date` and `time` (with an optional style),
 * `plural` (with `ordinal` for `selectordinal`), `select`, and `pound` (the
 * number of the nearest `plural`, minus its offset).
 *
 * @example
 * Example 1: An argument
 * ```ts
 * const node: TMessageNode = { type: 'argument', name: 'name' };
 * ```
 *
 * @example
 * Example 2: A number with a style
 * ```ts
 * const node: TMessageNode = { type: 'number', name: 'ratio', style: 'percent' };
 * ```
 *
 * @public
 */
export type TMessageNode =
  string | IArgumentNode | INumberNode | IDateNode | IPluralNode | ISelectNode | IPoundNode;

/**
 * @summary An argument shown as text: `{name}`.
 * @public
 */
export interface IArgumentNode {
  /**
   * @summary The kind of node.
   */
  readonly type: 'argument';
  /**
   * @summary The name of the parameter.
   */
  readonly name: string;
}

/**
 * @summary A number argument: `{name, number, style}`.
 * @public
 */
export interface INumberNode {
  /**
   * @summary The kind of node.
   */
  readonly type: 'number';
  /**
   * @summary The name of the parameter.
   */
  readonly name: string;
  /**
   * @summary The style: `integer`, `percent`, `currency`, or a skeleton that starts with `::`.
   */
  readonly style?: string;
}

/**
 * @summary What a date node formats: a date, or a time.
 * @public
 */
export type TDateNodeType = (typeof DATE_NODE_TYPES)[number];

/**
 * @summary A date or time argument: `{name, date, style}` or `{name, time, style}`.
 * @public
 */
export interface IDateNode {
  /**
   * @summary The kind of node.
   */
  readonly type: TDateNodeType;
  /**
   * @summary The name of the parameter.
   */
  readonly name: string;
  /**
   * @summary The style: `short`, `medium`, `long` or `full`.
   */
  readonly style?: string;
}

/**
 * @summary A plural argument: `{name, plural, ...}` or `{name, selectordinal, ...}`.
 * @public
 */
export interface IPluralNode {
  /**
   * @summary The kind of node.
   */
  readonly type: 'plural';
  /**
   * @summary The name of the parameter, a number.
   */
  readonly name: string;
  /**
   * @summary `true` for `selectordinal` (1st, 2nd), `false` for `plural`.
   */
  readonly ordinal: boolean;
  /**
   * @summary The offset: subtracted from the number before the category and `#`.
   */
  readonly offset: number;
  /**
   * @summary The messages, by selector: `=N`, a plural category, and `other`.
   */
  readonly options: Readonly<Record<string, TCompiledMessage>>;
}

/**
 * @summary A select argument: `{name, select, ...}`.
 * @public
 */
export interface ISelectNode {
  /**
   * @summary The kind of node.
   */
  readonly type: 'select';
  /**
   * @summary The name of the parameter.
   */
  readonly name: string;
  /**
   * @summary The messages, by value, and `other`.
   */
  readonly options: Readonly<Record<string, TCompiledMessage>>;
}

/**
 * @summary The number of the nearest plural, minus its offset: `#`.
 * @public
 */
export interface IPoundNode {
  /**
   * @summary The kind of node.
   */
  readonly type: 'pound';
}

/**
 * @summary A parsed message: an array of nodes. It is plain data, and can cross a worker boundary.
 * @public
 */
export type TCompiledMessage = readonly TMessageNode[];

/**
 * @summary What the formatter needs from a locale: the formatters, and the rules for escaping and currency.
 *
 * @example
 * Example 1: The usual context
 * ```ts
 * const context = createFormatContext('fr-FR', { currency: 'EUR' });
 * ```
 *
 * @example
 * Example 2: Without escaping, for a framework that escapes text itself
 * ```ts
 * const context = createFormatContext('en', { escape: false });
 * ```
 *
 * @public
 */
export interface IFormatContext {
  /**
   * @summary The locale of the message.
   */
  readonly locale: string;
  /**
   * @summary Tells if parameter values are HTML-escaped.
   */
  readonly escape: boolean;
  /**
   * @summary The currency of the `currency` number style, for example `EUR`.
   */
  readonly currency: string;
  /**
   * @summary Returns a number formatter for this locale.
   * @param {Intl.NumberFormatOptions} options The options.
   * @returns {Intl.NumberFormat} The formatter (cached).
   */
  number(options: Intl.NumberFormatOptions): Intl.NumberFormat;
  /**
   * @summary Returns a date formatter for this locale.
   * @param {Intl.DateTimeFormatOptions} options The options.
   * @returns {Intl.DateTimeFormat} The formatter (cached).
   */
  date(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat;
  /**
   * @summary Returns the plural rules of this locale.
   * @param {boolean} ordinal `true` for ordinal rules (1st, 2nd), `false` for cardinal rules.
   * @returns {Intl.PluralRules} The rules (cached).
   */
  plural(ordinal: boolean): Intl.PluralRules;
}

/**
 * @summary The messages of one locale and one namespace.
 *
 * @example
 * Example 1: An inline catalog
 * ```ts
 * const common: IMessageCatalog = { locale: 'en', namespace: 'common', messages: { hello: 'Hello, {name}!' } };
 * ```
 *
 * @example
 * Example 2: A catalog file at /i18n/fr/common.json
 * ```ts
 * // { "messages": { "hello": "Bonjour, {name} !" }, "version": 7 }
 * ```
 *
 * @public
 */
export interface IMessageCatalog {
  /**
   * @summary The locale, a BCP 47 tag.
   */
  readonly locale: string;
  /**
   * @summary The namespace, for example `common` or `checkout`.
   */
  readonly namespace: string;
  /**
   * @summary The messages, by key, in ICU MessageFormat.
   */
  readonly messages: Readonly<Record<string, string>>;
  /**
   * @summary The version of the catalog, if the source gives one.
   */
  readonly version?: string | number;
}

/**
 * @summary The payload of `translation:locale-changed`.
 * @public
 */
export interface ILocaleChange {
  /**
   * @summary The locale before the change.
   */
  readonly oldLocale: string;
  /**
   * @summary The locale after the change.
   */
  readonly newLocale: string;
  /**
   * @summary The text direction of the new locale.
   */
  readonly direction: TTextDirection;
}

/**
 * @summary The payload of `translation:missing-key`.
 * @public
 */
export interface IMissingKey {
  /**
   * @summary The key that is missing.
   */
  readonly key: string;
  /**
   * @summary The locale that was asked for.
   */
  readonly locale: string;
}

/**
 * @summary Options for {@linkcode createTranslation}.
 *
 * @example
 * Example 1: Catalog files on the server
 * ```ts
 * createTranslation({ supportedLocales: ['en', 'fr', 'ar'], url: '/i18n/{locale}/{namespace}.json' });
 * ```
 *
 * @example
 * Example 2: Catalogs in the bundle
 * ```ts
 * createTranslation({ supportedLocales: ['en', 'de'], load: (locale, ns) => import(`./i18n/${locale}/${ns}.json`).then((m) => m.default) });
 * ```
 *
 * @public
 */
export interface ITranslationOptions {
  /**
   * @summary The last locale of every chain. The default is `en`.
   */
  readonly defaultLocale?: string;
  /**
   * @summary The locales that the app has catalogs for. The default is the default locale only.
   */
  readonly supportedLocales?: readonly string[];
  /**
   * @summary Catalogs in the options. They need no loading.
   */
  readonly catalogs?: readonly IMessageCatalog[];
  /**
   * @summary Gets a catalog from the app, for example with a dynamic `import()`.
   * @param {string} locale The locale.
   * @param {string} namespace The namespace.
   * @returns {Promise<{ messages: Readonly<Record<string, string>>; version?: string | number } | null>} The messages, or `null` when there are none.
   */
  load?(
    locale: string,
    namespace: string,
  ): Promise<{ messages: Readonly<Record<string, string>>; version?: string | number } | null>;
  /**
   * @summary The URL of a catalog file, with `{locale}` and `{namespace}`. Fetched through Network when it runs.
   * @description The file is JSON: `{ "messages": { ... }, "version"?: ... }`, or the messages object itself.
   */
  readonly url?: string;
  /**
   * @summary The namespaces that load at start. The default is `['common']`.
   */
  readonly namespaces?: readonly string[];
  /**
   * @summary The largest number of catalogs in memory. The default is 50.
   */
  readonly maxCatalogs?: number;
  /**
   * @summary Throws {@linkcode MissingTranslationError} for a missing key, instead of returning the key. The default is `false`.
   */
  readonly strict?: boolean;
  /**
   * @summary HTML-escapes parameter values. The default is `true`.
   * @description Turn it off where the framework escapes text itself (Vue, React), so that text is not escaped twice.
   */
  readonly escapeParams?: boolean;
  /**
   * @summary The currency of the `currency` number style and of `formatCurrency`. The default is `USD`.
   */
  readonly currency?: string;
  /**
   * @summary How long the start waits for the first catalogs, in milliseconds. The default is 2000.
   * @description After that, Translation is ready, `t()` returns keys until the
   * catalogs arrive, and `views.state` changes when they do.
   */
  readonly startWaitMs?: number;
  /**
   * @summary The hosts of the processor `compile`. The default is `['dedicated', 'virtual']`.
   */
  readonly hosts?: readonly THostKind[];
  /**
   * @summary The locales of the device, best first. The default reads `navigator.languages`.
   * @returns {readonly string[]} The locales.
   */
  languages?(): readonly string[];
  /**
   * @summary Extra features of the subsystem (ARCHITECTURE §24.5).
   * @description A feature brings its own state, processors and features. It
   * cannot replace a built-in feature (`FeatureConflictError`). To switch a
   * built-in feature off, use the kernel option `disabled`.
   */
  readonly features?: readonly IUnitDefinition[];
}

/**
 * @summary Where `t()` and `has()` look a key up.
 *
 * @example
 * Only in one namespace
 * ```ts
 * commands.t('title', {}, { namespace: 'checkout' });
 * ```
 *
 * @public
 */
export interface ILookupOptions {
  /**
   * @summary Look only in this namespace. The default is every namespace that the app asked for.
   */
  readonly namespace?: string;
}

/**
 * @summary The state of Translation.
 *
 * @example
 * Example 1: French, ready
 * ```ts
 * // { locale: 'fr', chain: ['fr', 'en'], direction: 'ltr', namespaces: ['common'], loading: 0, revision: 2, missing: 0, lastError: null }
 * ```
 *
 * @example
 * Example 2: Rendering again when catalogs arrive
 * ```ts
 * views.state.subscribe(() => app.render());
 * ```
 *
 * @public
 */
export interface ITranslationData {
  /**
   * @summary The active locale: the first of the chain.
   */
  locale: string;
  /**
   * @summary The locales that `t()` looks a key up in, in order.
   * @description Derived from `locale` and the `supportedLocales` option
   * (`resolveLocaleChain`). Only the change of locale writes it (CC-09 item 2.3).
   */
  chain: string[];
  /**
   * @summary The text direction of the active locale.
   * @description Derived from `locale` (`textDirection`). Only the change of
   * locale writes it (CC-09 item 2.2).
   */
  direction: TTextDirection;
  /**
   * @summary The namespaces that the app asked for.
   */
  namespaces: string[];
  /**
   * @summary The number of catalogs that load now.
   */
  loading: number;
  /**
   * @summary A number that changes each time a catalog arrives or leaves. Render again when it changes.
   */
  revision: number;
  /**
   * @summary The number of different missing keys (for each locale).
   */
  missing: number;
  /**
   * @summary The message of the last failed load, or `null`.
   */
  lastError: string | null;
  /**
   * @summary The host that compiles catalogs (`dedicated` or `virtual`), or `null` before it starts.
   */
  compiler: THostKind | null;
}

/**
 * @summary How a currency is shown.
 * @public
 */
export type TCurrencyDisplay = (typeof CURRENCY_DISPLAYS)[number];

/**
 * @summary The control interface of Translation.
 *
 * @example
 * Example 1: Messages and formats
 * ```ts
 * const { commands } = kernel.unit<ITranslationControl>('translation').control!;
 * commands.t('greeting', { name: 'Ada' });
 * commands.formatCurrency(9.99, 'EUR');
 * ```
 *
 * @example
 * Example 2: A language menu
 * ```ts
 * menu.onchange = () => commands.setLocale(menu.value);
 * ```
 *
 * @public
 */
export interface ITranslationControl {
  /**
   * @summary The commands of Translation.
   */
  readonly commands: {
    /**
     * @summary Translates a key.
     * @description Looks the key up in each locale of the chain, and in each
     * namespace that the app asked for (or only in `options.namespace`).
     * Returns the key when no catalog has it.
     * @example
     * A plural
     * ```ts
     * commands.t('cart.items', { count: 3 }); // '3 items'
     * ```
     * @param {string} key The key.
     * @param {Readonly<Record<string, unknown>>} [params] The parameters of the message.
     * @param {ILookupOptions} [options] Look only in this namespace.
     * @returns {string} The text, or the key.
     * @throws {MissingTranslationError} In strict mode, for a missing key.
     */
    t(key: string, params?: Readonly<Record<string, unknown>>, options?: ILookupOptions): string;
    /**
     * @summary Tells if a key has a message in the chain.
     * @example
     * An optional hint
     * ```ts
     * if (commands.has('checkout.hint')) hint.textContent = commands.t('checkout.hint');
     * ```
     * @param {string} key The key.
     * @param {ILookupOptions} [options] Look only in this namespace.
     * @returns {boolean} `true` when a catalog has it.
     */
    has(key: string, options?: ILookupOptions): boolean;
    /**
     * @summary Changes the locale.
     * @description With Settings, it changes the setting `locale`, so every
     * tab follows. `null` lets the device decide again.
     * @example
     * A language menu
     * ```ts
     * await commands.setLocale('ar');
     * ```
     * @param {string | null} locale The locale, or `null`.
     * @returns {Promise<void>} Resolves when the catalogs of the new chain are loaded.
     * @throws {LocaleTagError} For a tag that is not valid. It extends `RangeError`.
     */
    setLocale(locale: string | null): Promise<void>;
    /**
     * @summary Loads a namespace in every locale of the chain.
     * @example
     * Before the checkout page renders
     * ```ts
     * await commands.loadNamespace('checkout');
     * ```
     * @param {string} namespace The namespace.
     * @returns {Promise<void>} Resolves when it is loaded (or could not load).
     */
    loadNamespace(namespace: string): Promise<void>;
    /**
     * @summary Stops looking keys up in a namespace, and frees its catalogs.
     * @example
     * When the checkout closes
     * ```ts
     * commands.unloadNamespace('checkout');
     * ```
     * @param {string} namespace The namespace.
     * @returns {void}
     */
    unloadNamespace(namespace: string): void;
    /**
     * @summary Adds a catalog from the app.
     * @description It replaces a catalog of the same locale and namespace.
     * @example
     * Messages from a feature module
     * ```ts
     * await commands.addCatalog({ locale: 'en', namespace: 'help', messages: { title: 'Help' } });
     * ```
     * @param {IMessageCatalog} catalog The catalog.
     * @returns {Promise<void>} Resolves when it is compiled and in use.
     * @throws {LocaleTagError} When the locale of the catalog is not a valid language tag.
     */
    addCatalog(catalog: IMessageCatalog): Promise<void>;
    /**
     * @summary Waits until no catalog loads.
     * @example
     * Before the first render
     * ```ts
     * await commands.ready();
     * ```
     * @returns {Promise<void>} Resolves when loading ends.
     */
    ready(): Promise<void>;
    /**
     * @summary Returns the missing keys, as `key (locale)`.
     * @example
     * In a developer panel
     * ```ts
     * console.table(commands.missingKeys());
     * ```
     * @returns {string[]} The missing keys.
     */
    missingKeys(): string[];
    /**
     * @summary Formats a number for the active locale.
     * @example
     * A count
     * ```ts
     * commands.formatNumber(1234.5); // '1,234.5'
     * ```
     * @param {number | bigint} value The number.
     * @param {Intl.NumberFormatOptions} [options] The options.
     * @returns {string} The text.
     */
    formatNumber(value: number | bigint, options?: Intl.NumberFormatOptions): string;
    /**
     * @summary Formats an amount of money for the active locale.
     * @example
     * A price
     * ```ts
     * commands.formatCurrency(9.99, 'EUR'); // '€9.99'
     * ```
     * @param {number} value The amount.
     * @param {string} [currency] The ISO 4217 code. The default is the option `currency`.
     * @param {'symbol' | 'code' | 'name' | 'narrowSymbol'} [display] How to show the currency. The default is `symbol`.
     * @returns {string} The text.
     */
    formatCurrency(value: number, currency?: string, display?: TCurrencyDisplay): string;
    /**
     * @summary Formats a date for the active locale.
     * @example
     * A due date
     * ```ts
     * commands.formatDate(order.due, { dateStyle: 'long' });
     * ```
     * @param {Date | number | string} value The date, a timestamp, or an ISO text.
     * @param {Intl.DateTimeFormatOptions} [options] The options. The default is `{ dateStyle: 'medium' }`.
     * @returns {string} The text.
     */
    formatDate(value: Date | number | string, options?: Intl.DateTimeFormatOptions): string;
    /**
     * @summary Formats a relative time for the active locale.
     * @example
     * A message age
     * ```ts
     * commands.formatRelativeTime(-3, 'minute'); // '3 minutes ago'
     * ```
     * @param {number} value The amount, negative for the past.
     * @param {Intl.RelativeTimeFormatUnit} unit The unit.
     * @param {Intl.RelativeTimeFormatOptions} [options] The options. The default is `{ numeric: 'auto' }`.
     * @returns {string} The text.
     */
    formatRelativeTime(
      value: number,
      unit: Intl.RelativeTimeFormatUnit,
      options?: Intl.RelativeTimeFormatOptions,
    ): string;
    /**
     * @summary Formats a list for the active locale.
     * @example
     * Names
     * ```ts
     * commands.formatList(['Ada', 'Grace', 'Edsger']); // 'Ada, Grace, and Edsger'
     * ```
     * @param {readonly string[]} items The items.
     * @param {Intl.ListFormatOptions} [options] The options.
     * @returns {string} The text.
     */
    formatList(items: readonly string[], options?: Intl.ListFormatOptions): string;
    /**
     * @summary Compares two texts in the order of the active locale.
     * @example
     * Sorting names
     * ```ts
     * names.sort(commands.compare);
     * ```
     * @param {string} a One text.
     * @param {string} b The other.
     * @returns {number} Negative, zero or positive.
     */
    compare(a: string, b: string): number;
  };
  /**
   * @summary The views of Translation.
   */
  readonly views: {
    /**
     * @summary The locale, the chain, the direction, the namespaces and the loading state.
     */
    readonly state: IView<ITranslationData>;
  };
}

/**
 * @summary A catalog in memory.
 * @internal
 */
export interface IEntry {
  readonly messages: Readonly<Record<string, TCompiledMessage | null>>;
  readonly version?: string | number;
  usedAt: number;
}

/**
 * @summary A catalog in Storage.
 * @internal
 */
export interface IStoredCatalog {
  readonly messages: Readonly<Record<string, string>>;
  readonly version?: string | number;
  readonly etag?: string;
}

/**
 * @summary The parts of other subsystems that Translation uses. It imports none of them.
 * @internal
 */
export interface ISettingsLike extends IControlInterface {
  readonly commands: {
    get(key: string): unknown;
    set(key: string, value: unknown): Promise<boolean>;
    keys(): readonly string[];
  };
  readonly views: { readonly values: IView<Readonly<Record<string, unknown>>> };
}

/** @internal */
export interface IStoredCollection {
  get(key: string): Promise<IStoredCatalog | undefined>;
  set(key: string, value: IStoredCatalog): Promise<void>;
}

/** @internal */
export interface IStorageLike extends IControlInterface {
  readonly commands: {
    collection(definition: { name: string; encrypt?: boolean }): IStoredCollection;
  };
}

/** @internal */
export interface INetworkLike extends IControlInterface {
  readonly commands: {
    request(config: {
      url: string;
      headers?: Record<string, string>;
      responseType?: 'json';
      allowErrorStatus?: boolean;
      background?: boolean;
      importance?: 'LOW';
    }): Promise<{ status: number; headers: Readonly<Record<string, string>>; data: unknown }>;
  };
}
