/**
 * @fileoverview
 * @summary The constants of `@webkrnl/translation`.
 * @author MathAid
 */

/**
 * @summary The id the Translation subsystem registers under.
 * @constant {'translation'}
 * @public
 */
export const TRANSLATION_ID = 'translation';

/**
 * @summary The event broadcast (Tab scope) when the locale changes, with a {@linkcode ILocaleChange}.
 * @constant {'translation:locale-changed'}
 * @public
 */
export const LOCALE_CHANGED = 'translation:locale-changed';

/**
 * @summary The event broadcast (LOW) the first time a key is missing in a locale, with a {@linkcode IMissingKey}.
 * @constant {'translation:missing-key'}
 * @public
 */
export const MISSING_KEY = 'translation:missing-key';

/**
 * @summary The Storage collection where fetched catalogs are kept for offline use.
 * @constant {'translation.catalogs'}
 * @public
 */
export const CATALOG_COLLECTION = 'translation.catalogs';

/**
 * @summary Every date node type.
 * @description The values of {@linkcode TDateNodeType}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isDateNodeType} to test a value.
 * @constant
 * @internal
 */
export const DATE_NODE_TYPES = Object.freeze(['date', 'time'] as const);

/**
 * @summary Every text direction.
 * @description The values of {@linkcode TTextDirection}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isTextDirection} to test a value.
 * @constant
 * @internal
 */
export const TEXT_DIRECTIONS = Object.freeze(['ltr', 'rtl'] as const);

/**
 * @summary Every currency display.
 * @description The values of {@linkcode TCurrencyDisplay}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isCurrencyDisplay} to test a value.
 * @constant
 * @internal
 */
export const CURRENCY_DISPLAYS = Object.freeze(['symbol', 'code', 'name', 'narrowSymbol'] as const);

/**
 * @summary The id of the Network subsystem (`@webkrnl/network`).
 * @description `@webkrnl/translation` does not depend on `@webkrnl/network`, so it keeps its own copy.
 * It must equal `NETWORK_ID` of `@webkrnl/network`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const NETWORK_ID = 'network';

/**
 * @summary The id of the Settings subsystem (`@webkrnl/settings`).
 * @description `@webkrnl/translation` does not depend on `@webkrnl/settings`, so it keeps its own copy.
 * It must equal `SETTINGS_ID` of `@webkrnl/settings`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const SETTINGS_ID = 'settings';

/**
 * @summary The id of the Storage subsystem (`@webkrnl/storage`).
 * @description `@webkrnl/translation` does not depend on `@webkrnl/storage`, so it keeps its own copy.
 * It must equal `STORAGE_ID` of `@webkrnl/storage`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const STORAGE_ID = 'storage';

/**
 * @summary The id of the processor that compiles message catalogs.
 * @constant
 * @internal
 */
export const COMPILE_PROCESSOR_ID = 'compile';
