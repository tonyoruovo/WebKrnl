# @webkrnl/angular

> **Release candidate (`0.1.0-rc.2`).** Not published yet. It ships with the next release.

The **Angular adapter** of WebKrnl. Every WebKrnl view is an external store, so it becomes a read-only `Signal`, which a template or a `computed` reads. This package provides the platform to the injector of the application, and connects the Angular Router to Page scope. It adds no behaviour that the core lacks (ARCHITECTURE §14.1).

- `viewSignal(view)`: a signal of the snapshot of a view. The subscription ends with the `DestroyRef` of the injection context.
- `provideWebKrnl(platform, { router?, start? })`: provides the platform (`WEBKRNL_PLATFORM`), starts it, and with the token of the router, each navigation ends Page scope (`kernel.changePage`).
- `injectPlatform()`, `injectUnit(id)`: the platform, and a signal of the control interface of a unit (`undefined` while it does not run). `injectUnit` is typed for the ids of the catalogue.
- `injectT()`: `t` of Translation. A template that calls it renders again when catalogs arrive or the locale changes.
- `createAngularRouterRouteSource(router)`: the route source, for a kernel without the platform.

Design: [ARCHITECTURE §26.1](../../docs/ARCHITECTURE.md#261-the-ui-adapters-cc-25).

## Installation

```json
{
  "dependencies": {
    "@webkrnl/angular": "workspace:*",
    "@webkrnl/platform": "workspace:*",
    "@angular/core": "^22.0.0"
  }
}
```

`@angular/core` is a peer dependency: Angular 21 and 22, the majors that Angular supported on 2026-12-24. The adapter does not import `@angular/router`. Give it the `Router` class as the token of the router.

## Usage

`src/main.ts`:

```ts
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { provideWebKrnl } from '@webkrnl/angular';
import { createPlatform } from '@webkrnl/platform';

const platform = createPlatform({
  appName: 'shop',
  routes: null, // Page scope follows the Angular Router through the providers
  branding: {
    translation: {
      supportedLocales: ['en', 'fr'],
      url: '/i18n/{locale}/{namespace}.json',
      escapeParams: false,
    },
  },
});
bootstrapApplication(App, {
  providers: [provideRouter(routes), provideWebKrnl(platform, { router: Router })],
});
```

A component:

```ts
import { Component, computed } from '@angular/core';
import { injectPlatform, injectT, injectUnit, viewSignal } from '@webkrnl/angular';

@Component({
  selector: 'app-header',
  template: `
    @if (offline()) {
      <p>{{ t('offline.banner') }}</p>
    }
    <button (click)="settings()?.commands.set('dataSaver', true)">
      {{ t('settings.dataSaver') }}
    </button>
  `,
})
export class Header {
  readonly state = viewSignal(injectPlatform().unit('state/device')!.views.state);
  readonly offline = computed(() => !this.state().online);
  readonly settings = injectUnit('state/settings');
  readonly t = injectT();
}
```

A unit is there only while it runs. To read units in the fields of the first components, make Angular wait for the platform: `provideAppInitializer(() => platform.ready)`.

## Behaviour

| Situation                                                | Result                                                                                                       |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `provideWebKrnl(platform)` in the providers              | It provides the platform and starts it (`start: false` to start it yourself). It does not wait for the start |
| A navigation of the Router (with `router`)               | `kernel.changePage(path)`: Page-scope subsystems restart as a new page, or handle the path in `pageChange`   |
| A change of the query, or a cancelled navigation         | The path does not change, so no new page starts                                                              |
| `viewSignal(view)`                                       | The signal changes with each notification of the view. It unsubscribes when its `DestroyRef` ends            |
| `injectUnit(id)` before the unit runs, or after it stops | `undefined`. The signal changes when the unit starts or restarts                                             |
| `injectT()` before Translation runs                      | `t` returns the key. It renders again when Translation starts and when catalogs or the locale change         |
| `injectPlatform()` without `provideWebKrnl`              | `WebKrnlNotInstalledError`                                                                                   |
| `viewSignal` outside an injection context                | The error `NG0203` of Angular. Give `{ destroyRef }` there                                                   |
| Escaping                                                 | Angular escapes interpolation: give Translation `escapeParams: false`, so text is not escaped twice          |

## Testing

```bash
pnpm exec vitest run --project node packages/angular
```
