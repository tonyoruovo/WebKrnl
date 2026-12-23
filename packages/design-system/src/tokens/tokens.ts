/**
 * @fileoverview
 * @summary Design tokens: named CSS values, with modes for dark, more contrast and density.
 * @description
 * Implements the Token Registry of `old-docs/proposals/design-system_PROPOSAL.md`. A
 * token has a dotted name (`color.surface`) and a CSS value. On the page it is
 * the custom property `--ds-color-surface`. Modes replace base values for one
 * condition.
 *
 * ```text
 *   'color.surface'  -->  --ds-color-surface  -->  var(--ds-color-surface)
 *   base  <--  modes.dark | modes.contrast | modes.darkContrast  <--  modes.density.compact | spacious
 *   ```
 *
 * @example
 * Using a token in an inline style
 * ```ts
 * button.style.background = token('color.primary'); // 'var(--ds-color-primary)'
 * ```
 *
 * @author MathAid
 */

import { DesignTokenError } from '../design-system.error';
import type { ITokenSet } from '../design-system.types';

const NAME = /^[a-z][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*)+$/;

/**
 * @summary Returns the custom property of a token: `color.surface` gives `--ds-color-surface`.
 *
 * @example
 * Example 1: A color
 * ```ts
 * cssVar('color.surface'); // '--ds-color-surface'
 * ```
 *
 * @example
 * Example 2: Reading the value on the page
 * ```ts
 * getComputedStyle(document.documentElement).getPropertyValue(cssVar('space.4'));
 * ```
 *
 * @param {string} name The token.
 * @returns {string} The custom property.
 *
 * @public
 */
export function cssVar(name: string): string {
  return `--ds-${name.replaceAll('.', '-')}`;
}

/**
 * @summary Returns the CSS reference of a token, for inline styles and CSS-in-JS.
 *
 * @example
 * Example 1: An inline style
 * ```ts
 * card.style.padding = token('space.4'); // 'var(--ds-space-4)'
 * ```
 *
 * @example
 * Example 2: A fallback
 * ```ts
 * token('color.brand', '#7c3aed'); // 'var(--ds-color-brand, #7c3aed)'
 * ```
 *
 * @param {string} name The token.
 * @param {string} [fallback] The value when the property is not set.
 * @returns {string} The `var()` reference.
 *
 * @public
 */
export function token(name: string, fallback?: string): string {
  return fallback === undefined ? `var(${cssVar(name)})` : `var(${cssVar(name)}, ${fallback})`;
}

/**
 * @summary Checks the names of a token set.
 *
 * @description
 * A name is lower case, with at least one dot: `group.name`, `font.size.md`.
 * Dashes and digits are allowed after the first character. A mode may only
 * replace a token that the base has.
 *
 * @example
 * Example 1: A good set
 * ```ts
 * checkTokens(DEFAULT_TOKENS); // no error
 * ```
 *
 * @example
 * Example 2: A bad name
 * ```ts
 * checkTokens({ base: { Primary: 'red' } }); // RangeError
 * ```
 *
 * @param {ITokenSet} tokens The set.
 * @returns {void}
 * @throws {DesignTokenError} For a bad name, or a mode value without a base value. It extends `RangeError`.
 *
 * @public
 */
export function checkTokens(tokens: ITokenSet): void {
  for (const name of Object.keys(tokens.base)) {
    if (!NAME.test(name))
      throw new DesignTokenError(`"${name}" is not a token name (group.name, lower case).`);
  }
  const modes = tokens.modes ?? {};
  const lists = [
    modes.dark,
    modes.contrast,
    modes.darkContrast,
    modes.density?.compact,
    modes.density?.spacious,
  ];
  for (const list of lists) {
    for (const name of Object.keys(list ?? {})) {
      if (!(name in tokens.base))
        throw new DesignTokenError(`The mode value "${name}" has no base value.`);
    }
  }
}

/**
 * @summary Returns the WCAG contrast ratio of two colors (`#rgb` or `#rrggbb`), from 1 to 21.
 *
 * @example
 * Example 1: Black on white
 * ```ts
 * contrastRatio('#000', '#fff'); // 21
 * ```
 *
 * @example
 * Example 2: Checking a brand color
 * ```ts
 * if (contrastRatio(brand, '#ffffff') < 4.5) console.warn('Text on the brand color is hard to read.');
 * ```
 *
 * @param {string} a One color.
 * @param {string} b The other.
 * @returns {number} The ratio.
 * @throws {DesignTokenError} For a color that is not a hex color. It extends `RangeError`.
 *
 * @public
 */
export function contrastRatio(a: string, b: string): number {
  /**
   * @throws {DesignTokenError} When a token name, a token value or a color is not valid, or a token is not in the set.
   */
  const luminance = (hex: string) => {
    const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
    if (!match) throw new DesignTokenError(`"${hex}" is not a hex color.`);
    const digits = match[1]!.length === 3 ? [...match[1]!].map((d) => d + d).join('') : match[1]!;
    const [r, g, bl] = [0, 2, 4].map((i) => {
      const c = parseInt(digits.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m) as [number, number];
  return (x + 0.05) / (y + 0.05);
}
