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
