/**
 * @fileoverview
 * @summary The types of `@webkrnl/design-system`.
 * @author MathAid
 */

import type { IControlInterface, IUnitDefinition, IView, TTextDirection } from '@webkrnl/core';

import type {
  COLOR_SCHEME_PREFERENCES,
  CONTRAST_PREFERENCES,
  DENSITIES,
  REDUCED_MOTION_PREFERENCES,
  COLOR_SCHEMES,
  CONTRASTS,
  TOKEN_DENSITIES,
} from './design-system.const';

/**
 * @summary The element that gets the custom properties and the attributes.
 * @public
 */
export interface IThemeRoot {
  /**
   * @summary The inline style of the element.
   */
  readonly style: {
    /**
     * @summary Sets a property.
     * @param {string} name The property.
     * @param {string} value The value.
     * @returns {void}
     */
    setProperty(name: string, value: string): void;
  };
  /**
   * @summary Sets an attribute.
   * @param {string} name The attribute.
   * @param {string} value The value.
   * @returns {void}
   */
  setAttribute(name: string, value: string): void;
  /**
   * @summary Removes an attribute.
   * @param {string} name The attribute.
   * @returns {void}
   */
  removeAttribute(name: string): void;
}

/**
 * @summary A media query list: its result, and its changes.
 * @public
 */
export interface IMediaQueryLike {
  /**
   * @summary Tells if the query matches now.
   */
  readonly matches: boolean;
  /**
   * @summary Adds a listener for changes.
   * @param {'change'} type The event.
   * @param {() => void} listener The listener.
   * @returns {void}
   */
  addEventListener(type: 'change', listener: () => void): void;
  /**
   * @summary Removes a listener.
   * @param {'change'} type The event.
   * @param {() => void} listener The listener.
   * @returns {void}
   */
  removeEventListener(type: 'change', listener: () => void): void;
}

/**
 * @summary Options for {@linkcode createDesignSystem}. All are optional.
 *
 * @example
 * Example 1: The tokens of a brand
 * ```ts
 * createDesignSystem({ tokens: brandTokens });
 * ```
 *
 * @example
 * Example 2: A theme for one part of the page
 * ```ts
 * createDesignSystem({ root: document.querySelector('#widget')! });
 * ```
 *
 * @public
 */
export interface IDesignSystemOptions {
  /**
   * @summary The token set. The default is {@linkcode DEFAULT_TOKENS}.
   */
  readonly tokens?: ITokenSet;
  /**
   * @summary The element that gets the theme. The default is `document.documentElement`; `null` writes nothing.
   */
  readonly root?: IThemeRoot | null;
  /**
   * @summary Evaluates a media query. The default is `matchMedia`.
   * @param {string} query The query.
   * @returns {IMediaQueryLike | null} The query list, or `null` when there is none.
   */
  matchMedia?(query: string): IMediaQueryLike | null;
  /**
   * @summary Where the preferences are kept for the head script. The default is `localStorage`; `null` keeps nothing.
   */
  readonly storage?: Pick<Storage, 'setItem'> | null;
  /**
   * @summary Runs a write later, once. The default is `requestAnimationFrame`, or a task.
   * @param {() => void} write The write.
   * @returns {void}
   */
  schedule?(write: () => void): void;
  /**
   * @summary Extra features of the subsystem (ARCHITECTURE §24.5).
   * @description A feature brings its own state, processors and features. It
   * cannot replace a built-in feature (`FeatureConflictError`). To switch a
   * built-in feature off, use the kernel option `disabled`.
   */
  readonly features?: readonly IUnitDefinition[];
}

/**
 * @summary The state of the Design System.
 *
 * @example
 * Example 1: A dark theme, previewing a large font
 * ```ts
 * // { theme: { colorScheme: 'dark', fontScale: 1.25, ... }, preferences: { ... }, previewing: true }
 * ```
 *
 * @example
 * Example 2: A settings page
 * ```ts
 * picker.value = views.state.getSnapshot().preferences!.colorScheme;
 * ```
 *
 * @public
 */
export interface IDesignSystemData {
  /**
   * @summary The theme that applies now.
   */
  theme: IResolvedTheme;
  /**
   * @summary The appearance preferences that the theme comes from (a preview included).
   */
  preferences: IAppearancePreferences;
  /**
   * @summary Tells if a preview applies.
   */
  previewing: boolean;
}

/**
 * @summary The control interface of the Design System.
 *
 * @example
 * Example 1: An appearance menu
 * ```ts
 * const { commands } = kernel.unit<IDesignSystemControl>('design-system').control!;
 * dark.onclick = () => commands.setAppearance({ colorScheme: 'dark' });
 * ```
 *
 * @example
 * Example 2: Following the theme
 * ```ts
 * views.theme.subscribe(() => chart.setDark(views.theme.getSnapshot().colorScheme === 'dark'));
 * ```
 *
 * @public
 */
export interface IDesignSystemControl {
  /**
   * @summary The commands of the Design System.
   */
  readonly commands: {
    /**
     * @summary Returns the CSS reference of a token.
     * @example
     * An inline style
     * ```ts
     * el.style.color = commands.token('color.text'); // 'var(--ds-color-text)'
     * ```
     * @param {string} name The token.
     * @returns {string} The `var()` reference.
     * @throws {DesignTokenError} For a token that is not in the set. It extends `RangeError`.
     */
    token(name: string): string;
    /**
     * @summary Returns the value of a token in the current theme.
     * @example
     * A canvas color
     * ```ts
     * context.fillStyle = commands.value('color.primary');
     * ```
     * @param {string} name The token.
     * @returns {string} The value.
     * @throws {DesignTokenError} For a token that is not in the set. It extends `RangeError`.
     */
    value(name: string): string;
    /**
     * @summary Changes appearance preferences.
     * @description With Settings (and the appearance settings defined), the
     * change goes to Settings, so every tab of the site follows. Without it,
     * the change applies to this page only.
     * @example
     * The dark switch
     * ```ts
     * await commands.setAppearance({ colorScheme: 'dark' });
     * ```
     * @param {Partial<IAppearancePreferences>} changes The new preferences.
     * @returns {Promise<boolean>} `true`, or `false` when Settings rolled the change back.
     * @throws {AppearanceValueError} For a value that is not allowed. It extends `RangeError`.
     */
    setAppearance(changes: Partial<IAppearancePreferences>): Promise<boolean>;
    /**
     * @summary Applies preferences without saving them, for a settings page.
     * @description A new preview replaces the last one.
     * @example
     * Trying a font size
     * ```ts
     * const end = commands.preview({ fontScale: 1.25 });
     * cancel.onclick = end;
     * ```
     * @param {Partial<IAppearancePreferences>} changes The preferences to try.
     * @returns {() => void} Ends the preview.
     * @throws {AppearanceValueError} For a value that is not allowed. It extends `RangeError`.
     */
    preview(changes: Partial<IAppearancePreferences>): () => void;
  };
  /**
   * @summary The views of the Design System.
   */
  readonly views: {
    /**
     * @summary The state: the theme, the preferences, and the preview.
     */
    readonly state: IView<IDesignSystemData>;
    /**
     * @summary The theme that applies now.
     */
    readonly theme: IView<IResolvedTheme>;
  };
}

/**
 * @summary The parts of other subsystems that the Design System reads.
 * @internal
 */
export interface ISettingsLike extends IControlInterface {
  readonly commands: {
    keys(): readonly string[];
    get(key: string): unknown;
    update(changes: Readonly<Record<string, unknown>>): Promise<boolean>;
  };
  readonly views: { readonly values: IView<Readonly<Record<string, unknown>>> };
}

/** @internal */
export interface ITranslationLike extends IControlInterface {
  readonly views: {
    readonly state: IView<{ readonly locale?: string; readonly direction?: TTextDirection }>;
  };
}

/**
 * @summary The color scheme that the user asks for. `system` follows the operating system.
 * @public
 */
export type TColorSchemePreference = (typeof COLOR_SCHEME_PREFERENCES)[number];

/**
 * @summary The contrast that the user asks for. `system` follows the operating system.
 * @public
 */
export type TContrastPreference = (typeof CONTRAST_PREFERENCES)[number];

/**
 * @summary The space between and around the elements of the page.
 * @public
 */
export type TDensity = (typeof DENSITIES)[number];

/**
 * @summary The motion that the user asks for. `system` follows the operating system.
 * @public
 */
export type TReducedMotionPreference = (typeof REDUCED_MOTION_PREFERENCES)[number];

/**
 * @summary The appearance preferences of the user, as Settings keeps them.
 *
 * @example
 * Example 1: The defaults
 * ```ts
 * // { colorScheme: 'system', contrast: 'system', density: 'comfortable', fontScale: 1, reducedMotion: 'system' }
 * ```
 *
 * @example
 * Example 2: A dark, large theme
 * ```ts
 * const preferences: IAppearancePreferences = { ...DEFAULT_APPEARANCE, colorScheme: 'dark', fontScale: 1.25 };
 * ```
 *
 * @public
 */
export interface IAppearancePreferences {
  /**
   * @summary The color scheme. `system` follows `prefers-color-scheme`.
   */
  readonly colorScheme: TColorSchemePreference;
  /**
   * @summary The contrast. `system` follows `prefers-contrast`.
   */
  readonly contrast: TContrastPreference;
  /**
   * @summary The space between and inside elements.
   */
  readonly density: TDensity;
  /**
   * @summary The factor of the font sizes, from 0.875 to 1.5.
   */
  readonly fontScale: number;
  /**
   * @summary Motion. `system` follows `prefers-reduced-motion`.
   */
  readonly reducedMotion: TReducedMotionPreference;
}

/**
 * @summary What the device prefers: the results of the `prefers-*` media queries.
 * @public
 */
export interface IDevicePreferences {
  /**
   * @summary `prefers-color-scheme: dark`.
   */
  readonly dark: boolean;
  /**
   * @summary `prefers-contrast: more`.
   */
  readonly moreContrast: boolean;
  /**
   * @summary `prefers-reduced-motion: reduce`.
   */
  readonly reducedMotion: boolean;
}

/**
 * @summary The color scheme in use.
 * @public
 */
export type TColorScheme = (typeof COLOR_SCHEMES)[number];

/**
 * @summary The contrast in use.
 * @public
 */
export type TContrast = (typeof CONTRASTS)[number];

/**
 * @summary The theme that applies now.
 *
 * @example
 * Example 1: A dark theme in Arabic
 * ```ts
 * // { colorScheme: 'dark', contrast: 'normal', density: 'comfortable', fontScale: 1, reducedMotion: false, direction: 'rtl', lang: 'ar' }
 * ```
 *
 * @example
 * Example 2: Choosing an image
 * ```ts
 * logo.src = theme.colorScheme === 'dark' ? '/logo-light.svg' : '/logo.svg';
 * ```
 *
 * @public
 */
export interface IResolvedTheme {
  /**
   * @summary The color scheme, after `system` is resolved.
   */
  readonly colorScheme: TColorScheme;
  /**
   * @summary The contrast, after `system` is resolved.
   */
  readonly contrast: TContrast;
  /**
   * @summary The density.
   */
  readonly density: TDensity;
  /**
   * @summary The factor of the font sizes.
   */
  readonly fontScale: number;
  /**
   * @summary Tells if motion stops, after `system` is resolved.
   */
  readonly reducedMotion: boolean;
  /**
   * @summary The text direction, from Translation. `ltr` without it.
   */
  readonly direction: TTextDirection;
  /**
   * @summary The language, from Translation. Empty without it.
   */
  readonly lang: string;
}

/**
 * @summary A set of tokens: base values, and the values that replace them in each mode.
 *
 * @example
 * Example 1: A small set
 * ```ts
 * const tokens: ITokenSet = { base: { 'color.surface': '#fff' }, modes: { dark: { 'color.surface': '#121316' } } };
 * ```
 *
 * @example
 * Example 2: Changing one value of the default set
 * ```ts
 * const tokens: ITokenSet = { ...DEFAULT_TOKENS, base: { ...DEFAULT_TOKENS.base, 'color.primary': '#7c3aed' } };
 * ```
 *
 * @public
 */
export interface ITokenSet {
  /**
   * @summary The base values: name to CSS value.
   */
  readonly base: Readonly<Record<string, string>>;
  /**
   * @summary The values that replace base values for one condition.
   */
  readonly modes?: ITokenModes;
}

/**
 * @summary A density that has its own token values. `comfortable` uses the base values.
 * @public
 */
export type TTokenDensity = (typeof TOKEN_DENSITIES)[number];

/**
 * @summary The modes of a {@linkcode ITokenSet}.
 * @public
 */
export interface ITokenModes {
  /**
   * @summary The values of the dark color scheme.
   */
  readonly dark?: Readonly<Record<string, string>>;
  /**
   * @summary The values of the light color scheme with more contrast.
   */
  readonly contrast?: Readonly<Record<string, string>>;
  /**
   * @summary The values of the dark color scheme with more contrast. They apply after `dark`.
   */
  readonly darkContrast?: Readonly<Record<string, string>>;
  /**
   * @summary The values of the densities other than `comfortable`.
   */
  readonly density?: Readonly<Partial<Record<TTokenDensity, Readonly<Record<string, string>>>>>;
}
