/**
 * The Angular adapter (docs/ARCHITECTURE.md §26.1), in Node: signals and
 * providers in an environment injector, without the Angular compiler, and a
 * double of the Router.
 */
import {
  DestroyRef,
  Injector,
  InjectionToken,
  computed,
  createEnvironmentInjector,
  runInInjectionContext,
  type EnvironmentInjector,
  type EnvironmentProviders,
  type Provider,
} from '@angular/core';
import type { ISubsystemDefinition, IView } from '@webkrnl/core';
import { createPlatform, type IPlatform } from '@webkrnl/platform';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  WebKrnlNotInstalledError,
  createAngularRouterRouteSource,
  injectPlatform,
  injectT,
  injectUnit,
  provideWebKrnl,
  viewSignal,
  type IAngularRouterLike,
} from '../src';

const platforms: IPlatform[] = [];
const injectors: EnvironmentInjector[] = [];
afterEach(async () => {
  for (const injector of injectors.splice(0)) {
    // A test can destroy its injector itself.
    if (!(injector as { destroyed?: boolean }).destroyed) injector.destroy();
  }
  for (const platform of platforms.splice(0)) await platform.stop();
});

function environment(providers: Array<Provider | EnvironmentProviders> = []) {
  const injector = createEnvironmentInjector(providers, Injector.NULL as EnvironmentInjector);
  injectors.push(injector);
  return injector;
}

function platformWith(units: ISubsystemDefinition[] = []) {
  const platform = createPlatform({
    appName: `angular-${Date.now()}`,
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

/** A double of the Router: a URL and a stream of events. */
function routerDouble() {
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
    listeners.forEach((listener) => listener({ type: 'navigation-end' }));
  };
  return { router: router as IAngularRouterLike, navigate, listeners };
}

describe('viewSignal', () => {
  it('follows a view, and stops when the injector is destroyed', () => {
    let value = 1;
    const listeners = new Set<() => void>();
    const view: IView<number> = {
      getSnapshot: () => value,
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
    const injector = environment();
    const signal = runInInjectionContext(injector, () => viewSignal(view));
    const double = computed(() => signal() * 2);
    expect(double()).toBe(2);
    value = 2;
    listeners.forEach((listener) => listener());
    expect(double()).toBe(4);
    injector.destroy();
    expect(listeners.size).toBe(0);
  });

  it('needs an injection context or a DestroyRef', () => {
    const view: IView<number> = { getSnapshot: () => 1, subscribe: () => () => {} };
    expect(() => viewSignal(view)).toThrow(/NG0203/);
    const destroyRef = environment().get(DestroyRef);
    expect(viewSignal(view, { destroyRef })()).toBe(1);
  });
});

describe('provideWebKrnl', () => {
  it('provides and starts the platform; injectUnit and injectT follow it', async () => {
    const platform = platformWith();
    const injector = environment([provideWebKrnl(platform)]);
    const { injected, settings, t } = runInInjectionContext(injector, () => ({
      injected: injectPlatform(),
      settings: injectUnit('state/settings'),
      t: injectT(),
    }));
    expect(injected).toBe(platform);
    const greeting = computed(() => t('hi', { name: '<Ada>' }));
    await platform.ready;
    await platform.unit('branding/translation')!.commands.ready();
    expect(settings()).toBeDefined();
    expect(greeting()).toBe('Hi, <Ada>!'); // Angular escapes; Translation does not
    await settings()!.commands.set('locale', 'fr');
    await vi.waitFor(() => expect(greeting()).toBe('Salut, <Ada> !'));
  });

  it('injectPlatform throws WebKrnlNotInstalledError without the providers', () => {
    expect(() => runInInjectionContext(environment(), () => injectPlatform())).toThrow(
      WebKrnlNotInstalledError,
    );
  });

  it('makes Page scope follow the router of the token, until the injector is destroyed', async () => {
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
    const { router, navigate, listeners } = routerDouble();
    const ROUTER = new InjectionToken<IAngularRouterLike>('router');
    const injector = environment([
      { provide: ROUTER, useValue: router },
      provideWebKrnl(platform, { router: ROUTER }),
    ]);
    await platform.ready;
    expect(inits).toEqual(['init']);
    navigate('/settings?tab=privacy');
    await vi.waitFor(() => expect(inits).toEqual(['init', 'init']));
    injector.destroy();
    expect(listeners.size).toBe(0);
  });
});

describe('createAngularRouterRouteSource', () => {
  it('calls the listener when the path changes, not for the query or a cancelled navigation', () => {
    const { router, navigate } = routerDouble();
    const source = createAngularRouterRouteSource(router);
    const paths: string[] = [];
    const stop = source.subscribe((path) => paths.push(path));
    navigate('/'); // a cancelled navigation keeps the URL
    navigate('/cart');
    navigate('/cart?step=2#top');
    navigate('/checkout');
    stop();
    navigate('/done');
    expect(paths).toEqual(['/cart', '/checkout']);
    expect(source.current()).toBe('/done');
  });
});
