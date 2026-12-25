# @webkrnl/react

> **Release candidate (`0.1.0-rc.2`).** Not published yet. It ships with the next release.

The **React adapter** of WebKrnl. Every WebKrnl view is an external store, so React reads it with `useSyncExternalStore`. This package makes it short, provides the platform to components, and connects a React Router data router to Page scope. It adds no behaviour that the core lacks (ARCHITECTURE §14.1).

- `useView(view)`: the snapshot of a view. The component renders again when the view notifies.
- `<WebKrnlProvider platform router? start?>`: provides the platform, starts it, and with a data router, each navigation ends Page scope (`kernel.changePage`).
- `usePlatform()`, `useUnit(id)`: the platform, and the control interface of a unit (`undefined` while it does not run). `useUnit` is typed for the ids of the catalogue.
- `useT()`: `t` of Translation. The component renders again when catalogs arrive or the locale changes.
- `createReactRouterRouteSource(router)`: the route source, for a kernel without the platform.

Design: [ARCHITECTURE §26.1](../../docs/ARCHITECTURE.md#261-the-ui-adapters-cc-25).

## Installation

```json
{
  "dependencies": {
    "@webkrnl/platform": "workspace:*",
    "@webkrnl/react": "workspace:*",
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  }
}
```

`react` is a peer dependency. The adapter does not import React Router: it reads the shape of a data router (`state.location.pathname` and `subscribe`), which React Router 7 and 8 have.

## Usage

`src/main.tsx`:

```tsx
import { createPlatform } from '@webkrnl/platform';
import { WebKrnlProvider } from '@webkrnl/react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';

const platform = createPlatform({
  appName: 'shop',
  routes: null, // Page scope follows React Router through the provider
  branding: {
    translation: {
      supportedLocales: ['en', 'fr'],
      url: '/i18n/{locale}/{namespace}.json',
      escapeParams: false,
    },
  },
});
const router = createBrowserRouter(routes);
createRoot(document.getElementById('app')!).render(
  <WebKrnlProvider platform={platform} router={router}>
    <RouterProvider router={router} />
  </WebKrnlProvider>,
);
```

A component:

```tsx
import { usePlatform, useT, useUnit, useView } from '@webkrnl/react';

export function Header() {
  const state = useView(usePlatform().unit('state/device')!.views.state);
  const settings = useUnit('state/settings');
  const t = useT();
  return (
    <header>
      {!state.online && <p>{t('offline.banner')}</p>}
      <button onClick={() => settings?.commands.set('dataSaver', true)}>
        {t('settings.dataSaver')}
      </button>
    </header>
  );
}
```

## Behaviour

| Situation                                             | Result                                                                                                          |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `<WebKrnlProvider platform>` mounts                   | It provides the platform and starts it (`start={false}` to start it yourself). It does not wait for the start   |
| A navigation of the data router (with `router`)       | `kernel.changePage(path)`: Page-scope subsystems restart as a new page, or handle the path in `pageChange`      |
| `useView(view)`                                       | The component renders again with each notification of the view. It unsubscribes when the component unmounts     |
| `useUnit(id)` before the unit runs, or after it stops | `undefined`. The component renders again when the unit starts or restarts                                       |
| `useT()` before Translation runs                      | `t` returns the key. The component renders again when Translation starts and when catalogs or the locale change |
| `usePlatform()` outside a provider                    | `WebKrnlNotInstalledError`                                                                                      |
| Escaping                                              | React escapes text: give Translation `escapeParams: false`, so text is not escaped twice                        |

## Testing

```bash
pnpm exec vitest run --project node packages/react
pnpm exec vitest run --project browser packages/react
```
