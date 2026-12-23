# Examples: the theme of `@webkrnl/design-system`

The theme functions resolve the appearance preferences against the device, and write the result as CSS variables or as a script that runs before the platform starts.

## Paint the right theme before the platform starts

<!-- example id="design-system/head" runtime="any" -->

A server renders the stylesheet and the small script into the `<head>`. The stylesheet has every mode, so the first paint already follows the device and the stored preferences. Check your brand colors with `contrastRatio` before you ship them.

```ts file=main.ts
import {
  DEFAULT_TOKENS,
  contrastRatio,
  renderThemeCss,
  renderThemeScript,
  type ITokenSet,
} from '@webkrnl/design-system';

const brand: ITokenSet = {
  ...DEFAULT_TOKENS,
  base: { ...DEFAULT_TOKENS.base, 'color.primary': '#6d28d9' },
};
const ratio = contrastRatio(brand.base['color.on-primary']!, brand.base['color.primary']!);
console.log('white on the brand color:', ratio.toFixed(2), ratio >= 4.5 ? '(AA)' : '(too low)');

const css = renderThemeCss(brand);
const head = `<style>${css}</style>${renderThemeScript(brand, { nonce: 'r4nd0m' })}`;
console.log('rules:', css.split('\n').length);
console.log('first rule starts:', css.slice(0, 48));
console.log('script has the nonce:', head.includes('<script nonce="r4nd0m">'));
```

```text output
white on the brand color: 7.10 (AA)
rules: 13
first rule starts: :root{color-scheme:light dark;--ds-color-surface
script has the nonce: true
```
