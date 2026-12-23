/**
 * @fileoverview
 * @summary The Design System subsystem: tokens and the theme, written as CSS custom properties on the page.
 * @description
 * Implements `old-docs/proposals/design-system_PROPOSAL.md` and docs/ARCHITECTURE.md
 * §21.4. It has no components and no framework dependency: components of any
 * framework read the custom properties.
 *
 * ```text
 *   Settings 'appearance.*' (or setAppearance without Settings) --+
 *   matchMedia prefers-color-scheme / -contrast / -reduced-motion --+--> resolveTheme --> theme
 *   Translation { direction, locale } -------------------------------+
 *     theme --> themeValues --> root.style --ds-*   (only what changed, once in a frame)
 *           --> root attributes data-color-scheme, data-contrast, data-density, data-reduced-motion, dir, lang
 *           --> localStorage 'platform:theme' (for the head script), 'design-system:theme-changed' (Page scope)
 *   ```
 *
 * @example
 * Reading the theme
 * ```ts
 * const ds = kernel.unit<IDesignSystemControl>('design-system').control!;
 * ds.views.theme.getSnapshot().colorScheme; // 'dark'
 * ```
 *
 * @author MathAid
 */

import {
  defineSubsystem,
  deriveView,
  type ISubsystemDefinition,
  withFeatures,
} from '@webkrnl/core';
import { DEPENDENCY_KIND, IMPORTANCE, SCOPE, SUBSYSTEM_KIND } from '@webkrnl/core';
import { SETTINGS_ID } from '@webkrnl/settings';

import {
  APPEARANCE_KEYS,
  DEFAULT_TOKENS,
  DESIGN_SYSTEM_ID,
  DEFAULT_THEME,
  DEFAULT_APPEARANCE,
  THEME_STORAGE_KEY,
  THEME_CHANGED,
  TRANSLATION_ID,
} from './design-system.const';
import {
  AppearanceValueError,
  DesignSystemNotRunningError,
  DesignTokenError,
} from './design-system.error';
import {
  defaultMatchMedia,
  defaultRoot,
  defaultSchedule,
  defaultStorage,
} from './design-system.io';
import { isAppearanceValue } from './design-system.schema';
import type {
  IAppearancePreferences,
  IDesignSystemOptions,
  IDesignSystemData,
  IDesignSystemControl,
  IMediaQueryLike,
  IDevicePreferences,
  ISettingsLike,
  ITranslationLike,
} from './design-system.types';
import { themeValues, resolveTheme } from './theme/theme';
import { checkTokens, token, cssVar } from './tokens/tokens';

/**
 * Throws for a preference value that is not allowed.
 * @throws {AppearanceValueError} When a value is not allowed for an appearance preference.
 */
function check(changes: Partial<IAppearancePreferences>): void {
  for (const [key, value] of Object.entries(changes)) {
    if (
      !(key in APPEARANCE_KEYS) ||
      !isAppearanceValue(key as keyof IAppearancePreferences, value)
    ) {
      throw new AppearanceValueError(
        `"${String(value)}" is not allowed for the appearance preference "${key}".`,
      );
    }
  }
}

/**
 * @summary Creates the Design System subsystem.
 *
 * @description
 * Returns the subsystem definition (id {@linkcode DESIGN_SYSTEM_ID},
 * featurized, Page scope, no required dependency). Settings and Translation
 * are optional and late-bound. Register {@linkcode APPEARANCE_SETTINGS} in
 * Settings, so the preferences are kept and shared by every tab. Without a
 * DOM (in Node), it resolves the theme and writes nothing.
 *
 * @example
 * Example 1: Registering
 * ```ts
 * new Kernel([...centralized, createConsent(), createSettings({ definitions: APPEARANCE_SETTINGS }), createTranslation(), createDesignSystem()]);
 * ```
 *
 * @example
 * Example 2: Brand tokens
 * ```ts
 * createDesignSystem({ tokens: { ...DEFAULT_TOKENS, base: { ...DEFAULT_TOKENS.base, 'color.primary': '#7c3aed' } } });
 * ```
 *
 * @param {IDesignSystemOptions} [options] The tokens, the root, and replacements of the browser APIs.
 * @returns {ISubsystemDefinition<IDesignSystemData, IDesignSystemControl>} The subsystem.
 * @throws {DesignTokenError} For a token set with a bad name. It extends `RangeError`.
 *
 * @public
 */
export function createDesignSystem(
  options: IDesignSystemOptions = {},
): ISubsystemDefinition<
  IDesignSystemData,
  IDesignSystemControl,
  keyof IDesignSystemData,
  typeof DESIGN_SYSTEM_ID
> {
  const tokens = options.tokens ?? DEFAULT_TOKENS;
  checkTokens(tokens);
  const root = options.root !== undefined ? options.root : defaultRoot();
  const matchMedia = options.matchMedia ?? defaultMatchMedia;
  const storage = options.storage !== undefined ? options.storage : defaultStorage();
  const schedule = options.schedule ?? defaultSchedule;

  let api: {
    setAppearance(changes: Partial<IAppearancePreferences>): Promise<boolean>;
    preview(changes: Partial<IAppearancePreferences>): () => void;
  } | null = null;

  return withFeatures(
    defineSubsystem({
      id: DESIGN_SYSTEM_ID,
      scope: SCOPE.PAGE,
      kind: SUBSYSTEM_KIND.FEATURIZED,
      requires: [
        { target: SETTINGS_ID, kind: DEPENDENCY_KIND.OPTIONAL },
        { target: TRANSLATION_ID, kind: DEPENDENCY_KIND.OPTIONAL },
      ],
      state: {
        initial: {
          theme: DEFAULT_THEME,
          preferences: DEFAULT_APPEARANCE,
          previewing: false,
        } as IDesignSystemData,
        policy: {
          theme: { readable: true },
          preferences: { readable: true },
          previewing: { readable: true },
        },
      },
      // The theme does not depend on the path: a new page keeps it (ARCHITECTURE §22.1).
      pageChange: () => {},
      init(ctx) {
        const queries = {
          dark: matchMedia('(prefers-color-scheme: dark)'),
          moreContrast: matchMedia('(prefers-contrast: more)'),
          reducedMotion: matchMedia('(prefers-reduced-motion: reduce)'),
        };
        const device = (): IDevicePreferences => ({
          dark: queries.dark?.matches ?? false,
          moreContrast: queries.moreContrast?.matches ?? false,
          reducedMotion: queries.reducedMotion?.matches ?? false,
        });

        let local: IAppearancePreferences = DEFAULT_APPEARANCE; // without Settings
        let previewed: Partial<IAppearancePreferences> | null = null;
        const written = new Map<string, string>();
        let pending = false;
        let stopped = false;

        const settings = () => {
          const found = ctx.dependency<ISettingsLike>(SETTINGS_ID);
          return found?.commands.keys().includes(APPEARANCE_KEYS.colorScheme) ? found : null;
        };
        const saved = (): IAppearancePreferences => {
          const source = settings();
          if (!source) return local;
          const out = { ...DEFAULT_APPEARANCE } as Record<string, unknown>;
          for (const [key, settingKey] of Object.entries(APPEARANCE_KEYS))
            out[key] = source.commands.get(settingKey);
          return out as unknown as IAppearancePreferences;
        };

        const write = () => {
          pending = false;
          if (stopped || !root) return;
          const { theme } = ctx.state.get();
          for (const [name, value] of Object.entries(themeValues(tokens, theme))) {
            if (written.get(name) === value) continue;
            root.style.setProperty(name, value);
            written.set(name, value);
          }
          root.style.setProperty('color-scheme', theme.colorScheme);
          root.setAttribute('data-color-scheme', theme.colorScheme);
          root.setAttribute('data-contrast', theme.contrast);
          root.setAttribute('data-density', theme.density);
          root.setAttribute('data-reduced-motion', String(theme.reducedMotion));
          root.setAttribute('dir', theme.direction);
          if (theme.lang) root.setAttribute('lang', theme.lang);
        };

        const update = () => {
          if (stopped) return;
          const keep = saved();
          const preferences = { ...keep, ...previewed };
          const translation = ctx
            .dependency<ITranslationLike>(TRANSLATION_ID)
            ?.views.state.getSnapshot();
          const theme = resolveTheme(preferences, device(), {
            direction: translation?.direction,
            lang: translation?.locale,
          });
          const before = ctx.state.get();
          const changed = JSON.stringify(before.theme) !== JSON.stringify(theme);
          if (
            changed ||
            JSON.stringify(before.preferences) !== JSON.stringify(preferences) ||
            before.previewing !== (previewed !== null)
          ) {
            ctx.state.update((s) => {
              s.theme = theme;
              s.preferences = preferences;
              s.previewing = previewed !== null;
            });
          }
          try {
            storage?.setItem(THEME_STORAGE_KEY, JSON.stringify(keep));
          } catch {
            // A full or blocked storage: the head script uses the media queries.
          }
          if (changed) {
            ctx.port
              .send({ eventId: THEME_CHANGED, payload: theme, importance: IMPORTANCE.LOW })
              .catch((error: unknown) => ctx.report(error));
          }
          if (!pending) {
            pending = true;
            schedule(write);
          }
        };

        const media = Object.values(queries).filter((q): q is IMediaQueryLike => q !== null);
        for (const query of media) query.addEventListener('change', update);

        let stopValues: (() => void) | undefined;
        const stopSettings = ctx.watch<ISettingsLike>(SETTINGS_ID, (next) => {
          stopValues?.();
          stopValues = next?.views?.values?.subscribe(update);
          update();
        });
        let stopLocale: (() => void) | undefined;
        const stopTranslation = ctx.watch<ITranslationLike>(TRANSLATION_ID, (next) => {
          stopLocale?.();
          stopLocale = next?.views?.state?.subscribe(update);
          update();
        });

        api = {
          setAppearance(changes) {
            check(changes);
            const source = settings();
            if (source) {
              return source.commands.update(
                Object.fromEntries(
                  Object.entries(changes).map(([key, value]) => [
                    APPEARANCE_KEYS[key as keyof IAppearancePreferences],
                    value,
                  ]),
                ),
              );
            }
            local = { ...local, ...changes };
            update();
            return Promise.resolve(true);
          },
          preview(changes) {
            check(changes);
            const mine = { ...changes };
            previewed = mine;
            update();
            return () => {
              if (previewed !== mine) return;
              previewed = null;
              update();
            };
          },
        };
        write(); // the first theme at once: a page that waits a frame flashes

        return () => {
          // The custom properties stay on the root: the page does not change when the subsystem stops.
          stopped = true;
          for (const query of media) query.removeEventListener('change', update);
          stopSettings();
          stopValues?.();
          stopTranslation();
          stopLocale?.();
          api = null;
        };
      },
      control: (ctx) => {
        /**
         * @throws {DesignSystemNotRunningError} When a command that needs the running subsystem was called while it does not run.
         */
        const running = () => {
          if (!api) throw new DesignSystemNotRunningError();
          return api;
        };
        /**
         * @throws {DesignTokenError} When a token name, a token value or a color is not valid, or a token is not in the set.
         */
        const known = (name: string) => {
          if (!(name in tokens.base)) throw new DesignTokenError(`Unknown token "${name}".`);
        };
        return {
          commands: {
            token: (name: string) => {
              known(name);
              return token(name);
            },
            value: (name: string) => {
              known(name);
              return themeValues(tokens, ctx.state.get().theme)[cssVar(name)]!;
            },
            setAppearance: (changes: Partial<IAppearancePreferences>) =>
              running().setAppearance(changes),
            preview: (changes: Partial<IAppearancePreferences>) => running().preview(changes),
          },
          views: {
            state: ctx.state.readable,
            theme: deriveView(
              ctx.state.view,
              (state) => state.theme,
              (a, b) => JSON.stringify(a) === JSON.stringify(b),
            ),
          },
        };
      },
    }),
    options.features,
  );
}
