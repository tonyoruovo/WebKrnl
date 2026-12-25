# Examples: `@webkrnl/svelte`

The Svelte adapter turns WebKrnl views into stores, puts the platform in the context of the root component, renders translations again, and makes Page scope follow the router of SvelteKit. A component reads each store with `$store`. These examples read the stores with `get`, so they run without a compiler.

## Show the platform status and a translated greeting

<!-- example id="svelte/status" runtime="any" -->

A component reads the status of the platform with `viewStore`, and a message with `translator`. When the user picks French, the store of `t` changes, so `$t` renders the French message. Outside a component, give the platform as an option.

```ts file=main.ts
import { createPlatform } from '@webkrnl/platform';
import { translator, unitStore, viewStore } from '@webkrnl/svelte';
import { get } from 'svelte/store';

const platform = createPlatform({
  appName: `svelte-${Date.now()}`,
  routes: null,
  persistence: false,
  branding: {
    translation: {
      hosts: ['virtual'],
      supportedLocales: ['en', 'fr'],
      languages: () => ['en'],
      escapeParams: false, // Svelte escapes text itself
      catalogs: [
        { locale: 'en', namespace: 'common', messages: { greeting: 'Hello, {name}!' } },
        { locale: 'fr', namespace: 'common', messages: { greeting: 'Bonjour, {name} !' } },
      ],
    },
  },
});
await platform.start();
await platform.unit('branding/translation')!.commands.ready();

// What a component does (it reads them as $state, $settings and $t):
const state = viewStore(platform.unit('state/device')!.views.state);
const settings = unitStore('state/settings', { platform });
const t = translator({ platform });
const stop = t.subscribe(() => {});

console.log('status:', get(state).status);
console.log(get(t)('greeting', { name: 'Ada' }));
await get(settings)!.commands.set('locale', 'fr');
await platform.unit('branding/translation')!.commands.ready();
console.log(get(t)('greeting', { name: 'Ada' }));
stop();
await platform.stop();
```

```text output
status: IDLE
Hello, Ada!
Bonjour, Ada !
```

## Follow the router of SvelteKit

<!-- example id="svelte/sveltekit-routes" runtime="any" -->

In the root layout, `setPlatform(platform, { routes })` connects a route source to Page scope. The route source of SvelteKit takes `afterNavigate` of `$app/navigation` and a function that returns the path. This example gives a double of `afterNavigate`, so it runs outside SvelteKit.

```ts file=main.ts
import { createSvelteKitRouteSource, type ISvelteKitNavigation } from '@webkrnl/svelte';

let path = '/';
const callbacks: Array<(navigation: ISvelteKitNavigation) => void> = [];
// In a SvelteKit layout: createSvelteKitRouteSource({ afterNavigate, path: () => page.url.pathname })
const routes = createSvelteKitRouteSource({
  afterNavigate: (callback) => void callbacks.push(callback),
  path: () => path,
});
const navigate = (to: string) => {
  path = to;
  for (const callback of callbacks) callback({ to: { url: new URL(to, 'https://shop.test') } });
};

const stop = routes.subscribe((next) => console.log('page:', next));
navigate('/cart');
navigate('/cart'); // the same path: no new page
navigate('/checkout');
stop();
console.log('current:', routes.current());
```

```text output
page: /cart
page: /checkout
current: /checkout
```
