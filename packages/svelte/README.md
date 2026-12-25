# @webkrnl/svelte

> **Release candidate (`0.1.0-rc.2`).** Not published yet. It ships with the next release.

The **Svelte adapter** of WebKrnl. Every WebKrnl view is an external store, so it becomes a `Readable` store of `svelte/store`. A component reads it with `$store`, and runes read it with `fromStore`. This package puts the platform in the context of the root component, and connects the router of SvelteKit to Page scope. It adds no behaviour that the core lacks (ARCHITECTURE §14.1).

- `viewStore(view)`: a store of the snapshot of a view. It follows the view while it has subscribers.
- `setPlatform(platform, { routes?, start? })`: puts the platform in the context, starts it, and with a route source, each navigation ends Page scope (`kernel.changePage`). Call it in the root component.
- `getPlatform()`, `unitStore(id)`: the platform, and a store of the control interface of a unit (`undefined` while it does not run). `unitStore` is typed for the ids of the catalogue.
- `translator()`: a store of `t` of Translation. It changes when catalogs arrive or the locale changes, so `$t` renders again.
- `createSvelteKitRouteSource({ afterNavigate, path })`: the route source of SvelteKit.

Design: [ARCHITECTURE §26.1](../../docs/ARCHITECTURE.md#261-the-ui-adapters-cc-25).

## Installation

```json
{
  "dependencies": {
    "@webkrnl/platform": "workspace:*",
    "@webkrnl/svelte": "workspace:*",
    "svelte": "^5.0.0"
  }
}
```

`svelte` is a peer dependency. The adapter does not import SvelteKit: `$app/navigation` exists only inside a SvelteKit build, so the application gives `afterNavigate`.

## Usage

`src/routes/+layout.svelte` (SvelteKit):

```svelte
<script lang="ts">
  import { afterNavigate } from '$app/navigation';
  import { page } from '$app/state';
  import { createSvelteKitRouteSource, setPlatform } from '@webkrnl/svelte';
  import { platform } from '$lib/platform'; // createPlatform({ routes: null, branding: { translation: { escapeParams: false } } })

  let { children } = $props();
  setPlatform(platform, {
    routes: createSvelteKitRouteSource({ afterNavigate, path: () => page.url.pathname }),
  });
</script>

{@render children()}
```

A component:

```svelte
<script lang="ts">
  import { getPlatform, translator, unitStore, viewStore } from '@webkrnl/svelte';

  const state = viewStore(getPlatform().unit('state/device')!.views.state);
  const settings = unitStore('state/settings');
  const t = translator();
</script>

{#if !$state.online}<p>{$t('offline.banner')}</p>{/if}
<button onclick={() => $settings?.commands.set('dataSaver', true)}>{$t('settings.dataSaver')}</button>
```

## Behaviour

| Situation                                                  | Result                                                                                                     |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `setPlatform(platform)` in the root component              | It puts the platform in the context and starts it (`start: false` to start it yourself). It does not wait  |
| A navigation of SvelteKit (with `routes`)                  | `kernel.changePage(path)`: Page-scope subsystems restart as a new page, or handle the path in `pageChange` |
| `$store` of `viewStore(view)`                              | It changes with each notification of the view. The store unsubscribes after its last subscriber            |
| `unitStore(id)` before the unit runs, or after it stops    | `undefined`. The store changes when the unit starts or restarts                                            |
| `translator()` before Translation runs                     | `t` returns the key. The store changes when Translation starts and when catalogs or the locale change      |
| `getPlatform()` without `setPlatform` in a component above | `WebKrnlNotInstalledError`                                                                                 |
| `getPlatform()` outside the initialization of a component  | The error of Svelte for the context. Give `{ platform }` to `unitStore` and `translator` there             |
| Escaping                                                   | Svelte escapes text: give Translation `escapeParams: false`, so text is not escaped twice                  |

## Testing

```bash
pnpm exec vitest run --project node packages/svelte
```
