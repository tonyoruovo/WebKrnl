/**
 * @fileoverview
 * @summary The validators of `@webkrnl/design-system`.
 * @author MathAid
 */

import { isOneOf } from '@webkrnl/core';

import {
  TEXT_DIRECTIONS,
  COLOR_SCHEME_PREFERENCES,
  CONTRAST_PREFERENCES,
  DENSITIES,
  REDUCED_MOTION_PREFERENCES,
  COLOR_SCHEMES,
  CONTRASTS,
  TOKEN_DENSITIES,
  FONT_SCALE_RANGE,
} from './design-system.const';
import type {
  TTextDirection,
  TColorSchemePreference,
  TContrastPreference,
  TDensity,
  TReducedMotionPreference,
  TColorScheme,
  TContrast,
  IAppearancePreferences,
  TTokenDensity,
} from './design-system.types';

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
  return appearanceChecks()[key]?.(value) ?? false;
}

/** @summary The check of each appearance preference, created on first use (C-06). */
let checks: Readonly<Record<keyof IAppearancePreferences, (value: unknown) => boolean>> | undefined;

/**
 * @summary Returns the check of each appearance preference.
 * @description Settings and the subsystem share it. It is created on the first call.
 * @returns {Readonly<Record<keyof IAppearancePreferences, (value: unknown) => boolean>>} The checks.
 */
function appearanceChecks(): Readonly<
  Record<keyof IAppearancePreferences, (value: unknown) => boolean>
> {
  return (checks ??= Object.freeze({
    colorScheme: isColorSchemePreference,
    contrast: isContrastPreference,
    density: isDensity,
    fontScale: (value: unknown) =>
      typeof value === 'number' && value >= FONT_SCALE_RANGE.min && value <= FONT_SCALE_RANGE.max,
    reducedMotion: isReducedMotionPreference,
  }));
}

/**
 * @summary Tells whether a value is a text direction ({@linkcode TTextDirection}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isTextDirection('ltr'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isTextDirection('LTR'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TTextDirection}.
 * @public
 */
export function isTextDirection(value: unknown): value is TTextDirection {
  return isOneOf(TEXT_DIRECTIONS, value);
}

/**
 * @summary Tells whether a value is a color scheme preference ({@linkcode TColorSchemePreference}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isColorSchemePreference('system'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isColorSchemePreference('SYSTEM'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TColorSchemePreference}.
 * @public
 */
export function isColorSchemePreference(value: unknown): value is TColorSchemePreference {
  return isOneOf(COLOR_SCHEME_PREFERENCES, value);
}

/**
 * @summary Tells whether a value is a contrast preference ({@linkcode TContrastPreference}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isContrastPreference('system'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isContrastPreference('SYSTEM'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TContrastPreference}.
 * @public
 */
export function isContrastPreference(value: unknown): value is TContrastPreference {
  return isOneOf(CONTRAST_PREFERENCES, value);
}

/**
 * @summary Tells whether a value is a density ({@linkcode TDensity}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isDensity('compact'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isDensity('COMPACT'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TDensity}.
 * @public
 */
export function isDensity(value: unknown): value is TDensity {
  return isOneOf(DENSITIES, value);
}

/**
 * @summary Tells whether a value is a reduced motion preference ({@linkcode TReducedMotionPreference}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isReducedMotionPreference('system'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isReducedMotionPreference('SYSTEM'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TReducedMotionPreference}.
 * @public
 */
export function isReducedMotionPreference(value: unknown): value is TReducedMotionPreference {
  return isOneOf(REDUCED_MOTION_PREFERENCES, value);
}

/**
 * @summary Tells whether a value is a color scheme ({@linkcode TColorScheme}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isColorScheme('light'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isColorScheme('LIGHT'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TColorScheme}.
 * @public
 */
export function isColorScheme(value: unknown): value is TColorScheme {
  return isOneOf(COLOR_SCHEMES, value);
}

/**
 * @summary Tells whether a value is a contrast ({@linkcode TContrast}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isContrast('normal'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isContrast('NORMAL'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TContrast}.
 * @public
 */
export function isContrast(value: unknown): value is TContrast {
  return isOneOf(CONTRASTS, value);
}

/**
 * @summary Tells whether a value is a token density ({@linkcode TTokenDensity}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isTokenDensity('compact'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isTokenDensity('COMPACT'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TTokenDensity}.
 * @public
 */
export function isTokenDensity(value: unknown): value is TTokenDensity {
  return isOneOf(TOKEN_DENSITIES, value);
}
