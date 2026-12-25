# Examples: `@webkrnl/angular`

The Angular adapter turns WebKrnl views into signals, provides the platform to the injector of the application, renders translations again, and makes Page scope follow the Angular Router. These examples use an environment injector instead of a component, so they run without the Angular compiler.

## Show the platform status and a translated greeting

<!-- example id="angular/status" runtime="any" -->

A component reads the status of the platform with `viewSignal`, and a message with `injectT`. A `computed` that calls `t` follows Translation: when the user picks French, it gives the French message.

```ts file=main.ts
import {
  Injector,
  computed,
  createEnvironmentInjector,
  runInInjectionContext,
  type EnvironmentInjector,
} from '@angular/core';
import { injectPlatform, injectT, injectUnit, provideWebKrnl, viewSignal } from '@webkrnl/angular';
import { createPlatform } from '@webkrnl/platform';

const platform = createPlatform({
  appName: `angular-${Date.now()}`,
  routes: null,
  persistence: false,
  branding: {
    translation: {
      hosts: ['virtual'],
      supportedLocales: ['en', 'fr'],
      languages: () => ['en'],
      escapeParams: false, // Angular escapes interpolation itself
      catalogs: [
        { locale: 'en', namespace: 'common', messages: { greeting: 'Hello, {name}!' } },
        { locale: 'fr', namespace: 'common', messages: { greeting: 'Bonjour, {name} !' } },
      ],
    },
  },
});
// What bootstrapApplication does with the providers:
const injector = createEnvironmentInjector(
  [provideWebKrnl(platform)],
  Injector.NULL as EnvironmentInjector,
);
await platform.ready;
await platform.unit('branding/translation')!.commands.ready();

// What the fields of a component do (a unit is there once the platform runs):
const { state, settings, t } = runInInjectionContext(injector, () => ({
  state: viewSignal(injectPlatform().unit('state/device')!.views.state),
  settings: injectUnit('state/settings'),
  t: injectT(),
}));
const greeting = computed(() => t('greeting', { name: 'Ada' })); // {{ t('greeting', ...) }}

console.log('status:', state().status);
console.log(greeting());
await settings()!.commands.set('locale', 'fr');
await platform.unit('branding/translation')!.commands.ready();
console.log(greeting());
injector.destroy();
await platform.stop();
```

```text output
status: IDLE
Hello, Ada!
Bonjour, Ada !
```

## Follow the Angular Router

<!-- example id="angular/router" runtime="any" -->

`provideWebKrnl(platform, { router: Router })` makes Page scope follow the Router of the application. The route source reads the path of `router.url` after each event of the router, so a change of the query and a cancelled navigation do not start a new page. This example gives a double of the Router.

```ts file=main.ts
import { createAngularRouterRouteSource, type IAngularRouterLike } from '@webkrnl/angular';

const listeners = new Set<(event: unknown) => void>();
const router = {
  url: '/',
  events: {
    subscribe(next: (event: unknown) => void) {
      listeners.add(next);
      return { unsubscribe: () => void listeners.delete(next) };
    },
  },
};
const navigate = (url: string) => {
  router.url = url;
  for (const listener of listeners) listener({ type: 'navigation-end' });
};

const routes = createAngularRouterRouteSource(router as IAngularRouterLike);
const stop = routes.subscribe((path) => console.log('page:', path));
navigate('/cart');
navigate('/cart?step=2'); // the same path: no new page
navigate('/checkout');
stop();
console.log('current:', routes.current());
```

```text output
page: /cart
page: /checkout
current: /checkout
```
