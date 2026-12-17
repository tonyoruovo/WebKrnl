/**
 * @fileoverview
 * @summary The validators of `@webkrnl/settings`.
 * @author MathAid
 */

/**
 * @summary Tells if a value is a BCP 47 locale tag.
 * @param {unknown} value The value.
 * @returns {boolean} `true` for a valid tag.
 * @internal
 */
export function isLocale(value: unknown): boolean {
  if (typeof value !== 'string' || value === '') return false;
  try {
    return Intl.getCanonicalLocales(value).length === 1;
  } catch {
    return false;
  }
}
