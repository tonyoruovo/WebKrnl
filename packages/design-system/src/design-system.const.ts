/**
 * @fileoverview
 * @summary The constants of `@webkrnl/design-system`.
 * @author MathAid
 */

import { deepFreeze } from '@webkrnl/core';

import type { IAppearancePreferences, IResolvedTheme, ITokenSet } from './design-system.types';

/**
 * @summary The id the Design System registers under.
 * @constant {'design-system'}
 * @public
 */
export const DESIGN_SYSTEM_ID = 'design-system';

/**
 * @summary The event broadcast (Page scope, LOW) after each change of the theme, with the {@linkcode IResolvedTheme}.
 * @constant {'design-system:theme-changed'}
 * @public
 */
export const THEME_CHANGED = 'design-system:theme-changed';

/**
 * @summary The appearance preferences before the user changes them.
 * @public
 */
export const DEFAULT_APPEARANCE: IAppearancePreferences = Object.freeze({
  colorScheme: 'system',
  contrast: 'system',
  density: 'comfortable',
  fontScale: 1,
  reducedMotion: 'system',
});

/**
 * @summary The Settings key of each appearance preference.
 *
 * @example
 * Reading one from Settings
 * ```ts
 * settings.commands.get(APPEARANCE_KEYS.colorScheme); // 'system'
 * ```
 *
 * @public
 */
export const APPEARANCE_KEYS: Readonly<Record<keyof IAppearancePreferences, string>> =
  Object.freeze({
    colorScheme: 'appearance.colorScheme',
    contrast: 'appearance.contrast',
    density: 'appearance.density',
    fontScale: 'appearance.fontScale',
    reducedMotion: 'appearance.reducedMotion',
  });

/**
 * @summary The theme without preferences, on a device without preferences.
 * @public
 */
export const DEFAULT_THEME: IResolvedTheme = deepFreeze({
  colorScheme: 'light',
  contrast: 'normal',
  density: 'comfortable',
  fontScale: 1,
  reducedMotion: false,
  direction: 'ltr',
  lang: '',
});

/**
 * @summary The `localStorage` key where the Design System keeps the preferences for the head script.
 * @constant {'platform:theme'}
 * @public
 */
export const THEME_STORAGE_KEY = 'platform:theme';

/**
 * @summary The default token set.
 *
 * @description
 * Colors, space, radii, type, shadows, motion and layers. Text meets WCAG 2.2
 * AA contrast (4.5:1) on its surfaces in both color schemes, and AAA (7:1) in
 * the modes with more contrast. Start with it, and replace the values of your
 * brand.
 *
 * @example
 * Reading a value
 * ```ts
 * DEFAULT_TOKENS.base['color.primary']; // '#0b57d0'
 * ```
 *
 * @public
 */
export const DEFAULT_TOKENS: ITokenSet = deepFreeze({
  base: {
    'color.surface': '#ffffff',
    'color.surface-raised': '#f4f5f7',
    'color.text': '#1b1d21',
    'color.text-muted': '#4f5560',
    'color.border': '#8a919c',
    'color.primary': '#0b57d0',
    'color.on-primary': '#ffffff',
    'color.danger': '#b3261e',
    'color.on-danger': '#ffffff',
    'color.success': '#1e6b34',
    'color.on-success': '#ffffff',
    'color.focus': '#0b57d0',
    'space.0': '0',
    'space.1': '0.25rem',
    'space.2': '0.5rem',
    'space.3': '0.75rem',
    'space.4': '1rem',
    'space.5': '1.5rem',
    'space.6': '2rem',
    'space.7': '3rem',
    'space.8': '4rem',
    'radius.sm': '4px',
    'radius.md': '8px',
    'radius.lg': '16px',
    'radius.full': '9999px',
    'font.family.sans': 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
    'font.family.mono': 'ui-monospace, "SF Mono", Consolas, monospace',
    'font.size.xs': '0.75rem',
    'font.size.sm': '0.875rem',
    'font.size.md': '1rem',
    'font.size.lg': '1.25rem',
    'font.size.xl': '1.5rem',
    'font.size.xxl': '2rem',
    'font.weight.regular': '400',
    'font.weight.medium': '500',
    'font.weight.bold': '700',
    'line.height.tight': '1.25',
    'line.height.normal': '1.5',
    'shadow.sm': '0 1px 2px rgb(0 0 0 / 0.12)',
    'shadow.md': '0 4px 12px rgb(0 0 0 / 0.16)',
    'motion.duration.fast': '120ms',
    'motion.duration.normal': '200ms',
    'motion.duration.slow': '320ms',
    'motion.easing.standard': 'cubic-bezier(0.2, 0, 0, 1)',
    'z.dropdown': '1000',
    'z.overlay': '1100',
    'z.modal': '1200',
    'z.toast': '1300',
  },
  modes: {
    dark: {
      'color.surface': '#121316',
      'color.surface-raised': '#1d1f24',
      'color.text': '#e8eaed',
      'color.text-muted': '#b4b9c1',
      'color.border': '#6b717b',
      'color.primary': '#8ab4f8',
      'color.on-primary': '#0b1d3a',
      'color.danger': '#f2b8b5',
      'color.on-danger': '#3c0b08',
      'color.success': '#8fd19e',
      'color.on-success': '#0a2912',
      'color.focus': '#8ab4f8',
      'shadow.sm': '0 1px 2px rgb(0 0 0 / 0.5)',
      'shadow.md': '0 4px 12px rgb(0 0 0 / 0.6)',
    },
    contrast: {
      'color.text': '#000000',
      'color.text-muted': '#2b2f36',
      'color.border': '#3d434c',
      'color.primary': '#0842a0',
      'color.danger': '#8c1d18',
      'color.success': '#14532a',
      'color.focus': '#0842a0',
    },
    darkContrast: {
      'color.surface': '#000000',
      'color.surface-raised': '#121316',
      'color.text': '#ffffff',
      'color.text-muted': '#dfe2e7',
      'color.border': '#b4b9c1',
      'color.primary': '#b9d3fc',
      'color.danger': '#f9dedc',
      'color.success': '#b7e4c1',
      'color.focus': '#b9d3fc',
    },
    density: {
      compact: {
        'space.1': '0.125rem',
        'space.2': '0.375rem',
        'space.3': '0.5rem',
        'space.4': '0.75rem',
        'space.5': '1rem',
        'space.6': '1.5rem',
        'space.7': '2rem',
        'space.8': '3rem',
      },
      spacious: {
        'space.1': '0.375rem',
        'space.2': '0.75rem',
        'space.3': '1rem',
        'space.4': '1.25rem',
        'space.5': '2rem',
        'space.6': '2.5rem',
        'space.7': '4rem',
        'space.8': '5rem',
      },
    },
  },
});

/**
 * @summary Every color scheme preference.
 * @description The values of {@linkcode TColorSchemePreference}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isColorSchemePreference} to test a value.
 * @constant
 * @internal
 */
export const COLOR_SCHEME_PREFERENCES = Object.freeze(['system', 'light', 'dark'] as const);

/**
 * @summary Every contrast preference.
 * @description The values of {@linkcode TContrastPreference}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isContrastPreference} to test a value.
 * @constant
 * @internal
 */
export const CONTRAST_PREFERENCES = Object.freeze(['system', 'normal', 'more'] as const);

/**
 * @summary Every density.
 * @description The values of {@linkcode TDensity}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isDensity} to test a value.
 * @constant
 * @internal
 */
export const DENSITIES = Object.freeze(['compact', 'comfortable', 'spacious'] as const);

/**
 * @summary Every reduced motion preference.
 * @description The values of {@linkcode TReducedMotionPreference}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isReducedMotionPreference} to test a value.
 * @constant
 * @internal
 */
export const REDUCED_MOTION_PREFERENCES = Object.freeze([
  'system',
  'reduce',
  'no-preference',
] as const);

/**
 * @summary Every color scheme.
 * @description The values of {@linkcode TColorScheme}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isColorScheme} to test a value.
 * @constant
 * @internal
 */
export const COLOR_SCHEMES = Object.freeze(['light', 'dark'] as const);

/**
 * @summary Every contrast.
 * @description The values of {@linkcode TContrast}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isContrast} to test a value.
 * @constant
 * @internal
 */
export const CONTRASTS = Object.freeze(['normal', 'more'] as const);

/**
 * @summary Every token density.
 * @description The values of {@linkcode TTokenDensity}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isTokenDensity} to test a value.
 * @constant
 * @internal
 */
export const TOKEN_DENSITIES = Object.freeze(['compact', 'spacious'] as const);

/**
 * @summary The id of the Translation subsystem (`@webkrnl/translation`).
 * @description `@webkrnl/design-system` does not depend on `@webkrnl/translation`, so it keeps its own copy.
 * It must equal `TRANSLATION_ID` of `@webkrnl/translation`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const TRANSLATION_ID = 'translation';

/**
 * @summary The full id of Settings, a member of the State group: `state/settings`.
 * @description The Design System keeps the preferences of the user in
 * Settings (ARCHITECTURE §26.3). It must equal the id of the group and the id
 * of Settings of `@webkrnl/state`. A test in `@webkrnl/platform` checks this.
 * @constant {'state/settings'}
 * @internal
 */
export const SETTINGS_ID = 'state/settings';

/**
 * @summary The smallest and the largest font scale that a user can choose.
 * @constant
 * @internal
 */
export const FONT_SCALE_RANGE = Object.freeze({ min: 0.875, max: 1.5 });
