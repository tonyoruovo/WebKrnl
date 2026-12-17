/**
 * @fileoverview
 * @summary The validators of `@webkrnl/design-system`.
 * @author MathAid
 */

import type { IAppearancePreferences } from './design-system.types';
import { CHECKS } from './theme';

/**
 * @summary Tells if a value is allowed for an appearance preference.
 *
 * @example
 * Example 1: A good value
 * ```ts
 * isAppearanceValue('density', 'compact'); // true
 * ```
 *
 * @example
 * Example 2: A font scale out of range
 * ```ts
 * isAppearanceValue('fontScale', 3); // false
 * ```
 *
 * @param {keyof IAppearancePreferences} key The preference.
 * @param {unknown} value The value.
 * @returns {boolean} `true` when it is allowed.
 *
 * @public
 */
export function isAppearanceValue(key: keyof IAppearancePreferences, value: unknown): boolean {
  return CHECKS[key]?.(value) ?? false;
}
