/**
 * @fileoverview
 * @module @webkrnl/design-system
 * @summary The public API of `@webkrnl/design-system`.
 * @description
 * Re-exports the Design System subsystem ({@linkcode createDesignSystem}),
 * the tokens, the theme rules, the stylesheet export, and the types.
 *
 * ```text
 *   @webkrnl/design-system
 *   +-- createDesignSystem        the subsystem: id 'design-system', featurized, Page scope
 *   +-- DEFAULT_TOKENS, token, cssVar, checkTokens, contrastRatio   the tokens
 *   +-- APPEARANCE_SETTINGS, APPEARANCE_KEYS, DEFAULT_APPEARANCE    the preferences, for Settings
 *   +-- resolveTheme, themeValues, DEFAULT_THEME                    the theme rules
 *   +-- renderThemeCss, renderThemeScript                           no flash of the wrong theme
 *   ```
 *
 * @example
 * Registering it
 * ```ts
 * import { APPEARANCE_SETTINGS, createDesignSystem } from '@webkrnl/design-system';
 *
 * const kernel = new Kernel([...centralized, createConsent(), createSettings({ definitions: APPEARANCE_SETTINGS }), createDesignSystem()]);
 * ```
 *
 * @example
 * A token in a style
 * ```ts
 * import { token } from '@webkrnl/design-system';
 *
 * button.style.background = token('color.primary');
 * ```
 *
 * @author MathAid
 */

export {
  APPEARANCE_KEYS,
  DEFAULT_APPEARANCE,
  DEFAULT_THEME,
  DEFAULT_TOKENS,
  DESIGN_SYSTEM_ID,
  THEME_CHANGED,
  THEME_STORAGE_KEY,
} from './design-system.const';
export {
  isAppearanceValue,
  isTextDirection,
  isColorSchemePreference,
  isContrastPreference,
  isDensity,
  isReducedMotionPreference,
  isColorScheme,
  isContrast,
  isTokenDensity,
} from './design-system.schema';
export { createDesignSystem } from './design-system';
export type {
  IAppearancePreferences,
  IDesignSystemControl,
  IDesignSystemData,
  IDesignSystemOptions,
  IDevicePreferences,
  IMediaQueryLike,
  IResolvedTheme,
  IThemeRoot,
  ITokenModes,
  ITokenSet,
  TTextDirection,
  TColorSchemePreference,
  TContrastPreference,
  TDensity,
  TReducedMotionPreference,
  TColorScheme,
  TContrast,
  TTokenDensity,
} from './design-system.types';
export {
  APPEARANCE_SETTINGS,
  renderThemeCss,
  renderThemeScript,
  resolveTheme,
  themeValues,
} from './theme';
export { checkTokens, contrastRatio, cssVar, token } from './tokens';
export {
  AppearanceValueError,
  DesignSystemNotRunningError,
  DesignTokenError,
} from './design-system.error';
