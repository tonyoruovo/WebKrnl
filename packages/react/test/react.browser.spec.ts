/**
 * The React adapter (docs/ARCHITECTURE.md §26.1) in real browsers: a view,
 * a unit and `t` render again when they change, the provider starts the
 * platform, and Page scope follows a data router.
 */
import type { ISubsystemDefinition, IView } from '@webkrnl/core';
import { createPlatform, type IPlatform } from '@webkrnl/platform';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WebKrnlProvider, useT, useUnit, useView, type IReactRouterState } from '../src';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const platforms: IPlatform[] = [];
const roots: Root[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) act(() => root.unmount());
  for (const platform of platforms.splice(0)) await platform.stop();
});

function mount(element: ReturnType<typeof createElement>) {
  const container = document.createElement('div');
  const root = createRoot(container);
  roots.push(root);
  act(() => root.render(element));
  return container;
}

function platformWith(units: ISubsystemDefinition[] = []) {
  const platform = createPlatform({
    appName: `react-${crypto.randomUUID()}`,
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

describe('React adapter in the browser', () => {
  it('renders again when a view notifies, and unsubscribes on unmount', () => {
    let value = 1;
    const listeners = new Set<() => void>();
    const view: IView<number> = {
      getSnapshot: () => value,
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
    const Counter = () => createElement('b', null, String(useView(view)));
    const container = mount(createElement(Counter));
    expect(container.textContent).toBe('1');
    act(() => {
      value = 2;
      listeners.forEach((listener) => listener());
    });
    expect(container.textContent).toBe('2');
    act(() => roots.pop()!.unmount());
    expect(listeners.size).toBe(0);
  });

  it('starts the platform; useUnit and useT render again when they change', async () => {
    const platform = platformWith();
    const Greeting = () => {
      const settings = useUnit('state/settings');
      const t = useT();
      return createElement('p', null, settings ? t('hi', { name: '<Ada>' }) : 'loading');
    };
    const container = mount(createElement(WebKrnlProvider, { platform }, createElement(Greeting)));
    await act(() => platform.ready);
    await act(() => platform.unit('branding/translation')!.commands.ready());
    await vi.waitFor(() => expect(container.textContent).toBe('Hi, <Ada>!')); // React escapes it
    await act(() => platform.unit('state/settings')!.commands.set('locale', 'fr'));
    await vi.waitFor(() => expect(container.textContent).toBe('Salut, <Ada> !'));
  });

  it('makes Page scope follow a data router', async () => {
    const inits: string[] = [];
    const page: ISubsystemDefinition = {
      id: 'page-view',
      scope: 'page',
      kind: 'featurized',
      state: { initial: {} },
      init: () => void inits.push('init'),
      control: () => ({ commands: {}, views: {} }),
    };
    const platform = platformWith([page]);
    let state: IReactRouterState = { location: { pathname: '/' } };
    const listeners = new Set<(state: IReactRouterState) => void>();
    const router = {
      get state() {
        return state;
      },
      subscribe(listener: (state: IReactRouterState) => void) {
        listeners.add(listener);
        return () => void listeners.delete(listener);
      },
    };
    mount(createElement(WebKrnlProvider, { platform, router }));
    await act(() => platform.ready);
    expect(inits).toEqual(['init']);
    act(() => {
      state = { location: { pathname: '/settings' } };
      listeners.forEach((listener) => listener(state));
    });
    await vi.waitFor(() => expect(inits).toEqual(['init', 'init']));
  });
});
