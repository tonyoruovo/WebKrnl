# Examples: the design tokens of `@webkrnl/design-system`

A design token is a named CSS value, such as `color.surface`. `cssVar` gives the name of the CSS variable of a token, `checkTokens` checks a token set before the app uses it, and `contrastRatio` tells if two colors are easy to read together.

## Check a brand palette before you ship it

<!-- example id="design-system/tokens" runtime="any" -->

A designer gives new colors. The build checks the token names and the contrast of the text on the surface. A ratio of 4.5 or more passes WCAG AA for normal text.

```ts file=main.ts
import { DEFAULT_TOKENS, checkTokens, contrastRatio, cssVar } from '@webkrnl/design-system';

checkTokens(DEFAULT_TOKENS);
console.log(cssVar('color.surface'));
console.log(contrastRatio('#000', '#fff'));
console.log(contrastRatio('#777777', '#ffffff') >= 4.5 ? 'passes AA' : 'fails AA');
try {
  checkTokens({ base: { Primary: 'red' } });
} catch (error) {
  console.log((error as Error).name);
}
```

```text output
--ds-color-surface
21
fails AA
DesignTokenError
```
