/**
 * The Svelte adapter (docs/ARCHITECTURE.md §26.1), in Node: the stores, the
 * SvelteKit route source with a double, and the context through a component
 * that the test compiles with `svelte/compiler` and renders on the server.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { ISubsystemDefinition, IView } from '@webkrnl/core';
import { createPlatform, type IPlatform } from '@webkrnl/platform';
import type { Component } from 'svelte';
import { compile } from 'svelte/compiler';
import { render } from 'svelte/server';
import { get } from 'svelte/store';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';

import {
  WebKrnlNotInstalledError,
  createSvelteKitRouteSource,
  translator,
  unitStore,
  viewStore,
  type ISvelteKitNavigation,
} from '../src';

const platforms: IPlatform[] = [];
afterEach(async () => {
  for (const platform of platforms.splice(0)) await platform.stop();
});

function platformWith(units: ISubsystemDefinition[] = []) {
  const platform = createPlatform({
    appName: `svelte-${Date.now()}`,
    routes: null,
    persistence: false,
    onError: () => {},
    branding: {
      translation: {
        hosts: ['virtual'],
        supportedLocales: ['en', 'fr'],
        languages: () => ['en'],
        escapeParams: false,
        catalogs: [
          { locale: 'en', namespace: 'common', messages: { hi: 'Hi, {name}!' } },
          { locale: 'fr', namespace: 'common', messages: { hi: 'Salut, {name} !' } },
        ],
      },
    },
    units,
  });
  platforms.push(platform);
  return platform;
}

describe('the stores', () => {
  it('viewStore follows a view while it has subscribers', () => {
    let value = 1;
    const listeners = new Set<() => void>();
    const view: IView<number> = {
      getSnapshot: () => value,
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
    const store = viewStore(view);
    const seen: number[] = [];
    const stop = store.subscribe((v) => seen.push(v));
    value = 2;
    listeners.forEach((listener) => listener());
    stop();
    expect(seen).toEqual([1, 2]);
    expect(listeners.size).toBe(0);
  });

  it('unitStore and translator follow the platform', async () => {
    const platform = platformWith();
    const settings = unitStore('state/settings', { platform });
    const t = translator({ platform });
    const stopT = t.subscribe(() => {});
    expect(get(settings)).toBeUndefined();
    expect(get(t)('hi')).toBe('hi'); // before Translation runs, t gives the key
    await platform.start();
    await platform.unit('branding/translation')!.commands.ready();
    expect(get(settings)).toBeDefined();
    expect(get(t)('hi', { name: '<Ada>' })).toBe('Hi, <Ada>!'); // Svelte escapes; Translation does not
    await get(settings)!.commands.set('locale', 'fr');
    await vi.waitFor(() => expect(get(t)('hi', { name: 'Ada' })).toBe('Salut, Ada !'));
    stopT();
  });
});

describe('createSvelteKitRouteSource', () => {
  it('calls the listener when the path changes, until it unsubscribes', () => {
    let path = '/';
    const callbacks: Array<(navigation: ISvelteKitNavigation) => void> = [];
    const source = createSvelteKitRouteSource({
      afterNavigate: (callback) => void callbacks.push(callback),
      path: () => path,
    });
    const navigate = (to: string | null) => {
      if (to) path = to;
      callbacks.forEach((callback) =>
        callback({ to: to ? { url: new URL(to, 'https://shop.test') } : null }),
      );
    };
    const paths: string[] = [];
    const stop = source.subscribe((p) => paths.push(p));
    navigate('/');
    navigate('/settings');
    navigate(null); // the user leaves the app
    stop();
    navigate('/cart');
    expect(paths).toEqual(['/settings']);
    expect(source.current()).toBe('/cart');
  });
});

describe('the context, in a compiled component', () => {
  const dir = fileURLToPath(new URL('./.compiled/', import.meta.url));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  /** Compiles a component for the server, and imports it. */
  async function component(name: string, source: string) {
    mkdirSync(dir, { recursive: true });
    const { js } = compile(source, { generate: 'server', filename: `${name}.svelte` });
    writeFileSync(`${dir}${name}.js`, js.code);
    return (
      (await import(/* @vite-ignore */ `${dir}${name}.js`)) as {
        default: Component<{ platform: IPlatform | null; set: boolean }>;
      }
    ).default;
  }

  const source = `<script>
  import { getPlatform, setPlatform, translator, viewStore } from '../../src/index.ts';
  let { platform, set } = $props();
  if (set) setPlatform(platform, { start: false });
  const state = viewStore(getPlatform().unit('state/device').views.state);
  const t = translator();
</script>
<p>{$state.status}: {$t('hi', { name: '<Ada>' })}</p>`;

  it('setPlatform puts the platform in the context, and the stores read it', async () => {
    const platform = platformWith();
    await platform.start();
    await platform.unit('branding/translation')!.commands.ready();
    const Status = await component('status', source);
    const { body } = render(Status, { props: { platform, set: true } });
    expect(body).toContain('<p>IDLE: Hi, &lt;Ada>!</p>');
  });

  it('getPlatform throws WebKrnlNotInstalledError without setPlatform', async () => {
    const Status = await component('no-platform', source);
    // The result is lazy: the component runs when the body is read.
    expect(() => render(Status, { props: { platform: null, set: false } }).body).toThrow(
      WebKrnlNotInstalledError,
    );
  });
});
