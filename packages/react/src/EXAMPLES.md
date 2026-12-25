# Examples: `@webkrnl/react`

The React adapter reads WebKrnl views as external stores, provides the platform to components, renders translations again, and makes Page scope follow a React Router data router. These examples use `createElement` instead of JSX, so they run without a build step.

## Show the platform status and a translated greeting

<!-- example id="react/status" runtime="any" -->

A component reads the status of the platform with `useView`, and a message with `useT`. The example renders it to a string on the server, then picks French and renders it again: the same component gives the French message.

```ts file=main.ts
import { createPlatform } from '@webkrnl/platform';
import { WebKrnlProvider, usePlatform, useT, useView } from '@webkrnl/react';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server.edge'; // web APIs only: it runs in Node and in a browser

const platform = createPlatform({
  appName: `react-${Date.now()}`,
  routes: null,
  persistence: false,
  branding: {
    translation: {
      hosts: ['virtual'],
      supportedLocales: ['en', 'fr'],
      languages: () => ['en'],
      escapeParams: false, // React escapes text itself
      catalogs: [
        { locale: 'en', namespace: 'common', messages: { greeting: 'Hello, {name}!' } },
        { locale: 'fr', namespace: 'common', messages: { greeting: 'Bonjour, {name} !' } },
      ],
    },
  },
});
await platform.start();
await platform.unit('branding/translation')!.commands.ready();

function Greeting() {
  const state = useView(usePlatform().unit('state/device')!.views.state);
  const t = useT();
  return createElement('p', null, `${state.status}: ${t('greeting', { name: 'Ada' })}`);
}
const page = () =>
  renderToString(
    createElement(WebKrnlProvider, { platform, start: false }, createElement(Greeting)),
  );

console.log(page());
await platform.unit('state/settings')!.commands.set('locale', 'fr');
await platform.unit('branding/translation')!.commands.ready();
console.log(page());
await platform.stop();
```

```text output
<p>IDLE: Hello, Ada!</p>
<p>IDLE: Bonjour, Ada !</p>
```

## Add the provider to an app with React Router

<!-- example id="react/app" runtime="none" -->

The usual `main.ts` of a React app with a data router. Page scope follows the router, so the platform gets `routes: null`. The scaffolder (`npm init @webkrnl`) writes this file.

```ts file=main.ts
import { createPlatform } from '@webkrnl/platform';
import { WebKrnlProvider } from '@webkrnl/react';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';

const platform = createPlatform({
  appName: 'shop',
  routes: null,
  branding: { translation: { escapeParams: false } },
});
const router = createBrowserRouter([{ path: '/', element: createElement('p', null, 'Home') }]);
createRoot(document.getElementById('app')!).render(
  createElement(WebKrnlProvider, { platform, router }, createElement(RouterProvider, { router })),
);
```
