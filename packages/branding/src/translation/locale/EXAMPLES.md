# Examples: the locales of `@webkrnl/branding`

`canonicalLocale` cleans a language tag. `resolveLocaleChain` picks the locales that `t()` looks a key up in, from the most specific to the fallback. `textDirection` tells if a locale is written right to left.

## Pick the locales for a user from Quebec

<!-- example id="branding/translation-locale" runtime="any" -->

The browser asks for `fr-CA`. The app has catalogs for `en`, `fr` and `fr-CA`, and `en` is the fallback.

```ts file=main.ts
import { canonicalLocale, resolveLocaleChain, textDirection } from '@webkrnl/branding';

console.log(canonicalLocale('FR-ca'));
console.log(resolveLocaleChain(['fr-CA'], ['en', 'fr', 'fr-CA'], 'en').join(' > '));
console.log(textDirection('ar-EG'));
console.log(textDirection('fr-CA'));
```

```text output
fr-CA
fr-CA > fr > en
rtl
ltr
```
