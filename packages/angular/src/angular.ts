/**
 * @fileoverview
 * @summary The Angular adapter of WebKrnl: views as signals, the platform in the injector, translations, and the Angular Router.
 * @description
 * Implements docs/ARCHITECTURE.md §26.1. Every WebKrnl view is an external
 * store (§6.1), so it becomes a read-only `Signal`, which a template or a
 * `computed` reads. The adapter provides the platform to the injector of the
 * application and follows the Angular Router. It adds no behaviour that the
 * core lacks.
 *
 * ```text
 *   bootstrapApplication(App, { providers: [provideRouter(routes), provideWebKrnl(platform, { router: Router })] })
 *                                         WEBKRNL_PLATFORM, platform.start(), router.events --> kernel.changePage(path)
 *   class Status {
 *     state = viewSignal(injectPlatform().unit('state/device')!.views.state)   Signal<snapshot>
 *     settings = injectUnit('state/settings')                                         Signal<SettingsControl | undefined>
 *     t = injectT()                                                             renders again on a new catalog or locale
 *   }
 *   ```
 *
 * @example
 * A status bar
 * ```ts
 * readonly state = viewSignal(injectPlatform().unit('state/device')!.views.state);
 * // <span>{{ state().status }}</span>
 * ```
 *
 * @author MathAid
 */

import {
  DestroyRef,
  InjectionToken,
  inject,
  makeEnvironmentProviders,
  provideEnvironmentInitializer,
  signal,
  type EnvironmentProviders,
  type Signal,
} from '@angular/core';
import type { IView, IRouteSource } from '@webkrnl/core';
import type { IPlatform, IPlatformControls } from '@webkrnl/platform';

import { TRANSLATION_ID } from './angular.const';
import { WebKrnlNotInstalledError } from './angular.error';
import type {
  IAngularRouterLike,
  IInjectTOptions,
  IInjectUnitOptions,
  IProvideWebKrnlOptions,
  ITranslationLike,
  IViewSignalOptions,
} from './angular.types';

/**
 * @summary The injection token of the platform. `provideWebKrnl` provides it.
 * @public
 */
export const WEBKRNL_PLATFORM: InjectionToken<IPlatform> = new InjectionToken<IPlatform>(
  'webkrnl.platform',
);

/**
 * @summary Follows a view as a read-only signal.
 *
 * @description
 * The signal holds the snapshot of the view, and changes when the view
 * notifies. The subscription ends with the `DestroyRef`: the one of the
 * option, or else `inject(DestroyRef)`, so call it in an injection context
 * (a field of a component or a service). Snapshots are immutable, so the
 * signal compares them by reference.
 *
 * @example
 * Example 1: The online state, in a component
 * ```ts
 * readonly state = viewSignal(injectPlatform().unit('state/device')!.views.state);
 * readonly offline = computed(() => !this.state().online);
 * ```
 *
 * @example
 * Example 2: Outside an injection context
 * ```ts
 * const theme = viewSignal(platform.unit('branding/design-system')!.views.theme, { destroyRef });
 * ```
 *
 * @template T The snapshot.
 * @param {IView<T>} view The view.
 * @param {IViewSignalOptions} [options] The `DestroyRef` that ends the subscription.
 * @returns {Signal<T>} The signal.
 * @throws {Error} The error `NG0203` of Angular, without `destroyRef` and outside an injection context.
 *
 * @public
 */
export function viewSignal<T>(view: IView<T>, options: IViewSignalOptions = {}): Signal<T> {
  const destroyRef = options.destroyRef ?? inject(DestroyRef);
  const value = signal(view.getSnapshot());
  destroyRef.onDestroy(view.subscribe(() => value.set(view.getSnapshot())));
  return value.asReadonly();
}

/**
 * @summary Returns the platform that `provideWebKrnl` provides.
 *
 * @description Call it in an injection context.
 *
 * @example
 * Example 1: A field of a component
 * ```ts
 * readonly platform = injectPlatform();
 * ```
 *
 * @example
 * Example 2: A unit of the app
 * ```ts
 * injectPlatform().unit<CartControl>('cart')?.commands.add(item);
 * ```
 *
 * @returns {IPlatform} The platform.
 * @throws {WebKrnlNotInstalledError} When the application did not call `provideWebKrnl`.
 *
 * @public
 */
export function injectPlatform(): IPlatform {
  const platform = inject(WEBKRNL_PLATFORM, { optional: true });
  if (!platform) throw new WebKrnlNotInstalledError();
  return platform;
}

/**
 * @summary Follows the control interface of a unit as a signal: `undefined` while it does not run.
 *
 * @example
 * Example 1: Settings
 * ```ts
 * readonly settings = injectUnit('state/settings');
 * save() { this.settings()?.commands.set('dataSaver', true); }
 * ```
 *
 * @example
 * Example 2: A unit of the app
 * ```ts
 * readonly cart = injectUnit<CartControl>('cart');
 * ```
 *
 * @template K The id, for a subsystem of the catalogue.
 * @param {K} id The id.
 * @param {IInjectUnitOptions} [options] The platform and the `DestroyRef`. The defaults come from the injector.
 * @returns {Signal<IPlatformControls[K] | undefined>} The signal.
 *
 * @public
 */
export function injectUnit<K extends keyof IPlatformControls>(
  id: K,
  options?: IInjectUnitOptions,
): Signal<IPlatformControls[K] | undefined>;

/**
 * @summary Follows the control interface of a unit of the app as a signal: `undefined` while it does not run.
 * @template C The control interface.
 * @param {string} id The id.
 * @param {IInjectUnitOptions} [options] The platform and the `DestroyRef`. The defaults come from the injector.
 * @returns {Signal<C | undefined>} The signal.
 * @public
 */
export function injectUnit<C>(id: string, options?: IInjectUnitOptions): Signal<C | undefined>;

export function injectUnit(id: string, options: IInjectUnitOptions = {}): Signal<unknown> {
  const platform = options.platform ?? injectPlatform();
  return viewSignal(
    {
      getSnapshot: () => platform.unit<unknown>(id),
      subscribe: (listener: () => void) => platform.kernel.statuses.subscribe(listener),
    } as IView<unknown>,
    options,
  );
}

/**
 * @summary Returns `t` of Translation. A template that calls it renders again on a new catalog or locale.
 *
 * @description
 * `t` reads signals, so a template, a `computed` or an `effect` that calls it
 * follows Translation. Before Translation runs, `t` returns the key. Angular
 * escapes interpolation, so give Translation `escapeParams: false` in an
 * Angular app.
 *
 * @example
 * Example 1: In a component
 * ```ts
 * readonly t = injectT();
 * // <h1>{{ t('cart.title') }}</h1>
 * ```
 *
 * @example
 * Example 2: One namespace
 * ```ts
 * readonly t = injectT({ namespace: 'checkout' });
 * ```
 *
 * @param {IInjectTOptions} [options] A namespace, the platform and the `DestroyRef`. The defaults come from the injector.
 * @returns {(key: string, params?: Readonly<Record<string, unknown>>) => string} The function.
 *
 * @public
 */
export function injectT(
  options: IInjectTOptions = {},
): (key: string, params?: Readonly<Record<string, unknown>>) => string {
  const platform = options.platform ?? injectPlatform();
  const destroyRef = options.destroyRef ?? inject(DestroyRef);
  const translation = injectUnit<ITranslationLike>(TRANSLATION_ID, { platform, destroyRef });
  const version = signal(0);
  let followed: ITranslationLike | undefined;
  let stop: (() => void) | undefined;
  // Follow the state of the running Translation; a restart gives a new control.
  const follow = () => {
    const current = translation();
    if (current === followed) return;
    stop?.();
    followed = current;
    stop = current?.views.state.subscribe(() => version.update((n) => n + 1));
    version.update((n) => n + 1);
  };
  follow();
  const stopStatuses = platform.kernel.statuses.subscribe(follow);
  destroyRef.onDestroy(() => {
    stop?.();
    stopStatuses();
  });
  return (key, params) => {
    version(); // the dependency that makes a template render again
    const current = translation();
    return current ? current.commands.t(key, params, { namespace: options.namespace }) : key;
  };
}

/**
 * @summary A route source that follows the Angular Router, for a kernel without the platform.
 *
 * @description
 * It reads the path of `router.url` after each event of the router, and
 * calls its listener when the path changes. A cancelled navigation does not
 * change the URL, so it does not call the listener.
 *
 * @example
 * Example 1: A kernel of your own
 * ```ts
 * new Kernel(units, { routes: createAngularRouterRouteSource(inject(Router)) });
 * ```
 *
 * @example
 * Example 2: The current path
 * ```ts
 * createAngularRouterRouteSource(router).current(); // '/settings'
 * ```
 *
 * @param {IAngularRouterLike} router The router.
 * @returns {IRouteSource} The route source.
 *
 * @public
 */
export function createAngularRouterRouteSource(router: IAngularRouterLike): IRouteSource {
  const path = () => new URL(router.url, 'http://localhost').pathname;
  return {
    current: path,
    subscribe(listener) {
      let last = path();
      const subscription = router.events.subscribe(() => {
        const next = path();
        if (next === last) return;
        last = next;
        listener(next);
      });
      return () => subscription.unsubscribe();
    },
  };
}

/**
 * @summary The providers of WebKrnl: the platform, its start, and the Angular Router for Page scope.
 *
 * @description
 * It provides the platform as {@linkcode WEBKRNL_PLATFORM}. When the
 * environment injector starts, it starts the platform unless `start` is
 * `false`, and does not wait for the start. With `router`, each navigation
 * calls `kernel.changePage(path)` until the injector is destroyed. Give the
 * platform `routes: null` then.
 *
 * @example
 * Example 1: An application
 * ```ts
 * bootstrapApplication(App, { providers: [provideRouter(routes), provideWebKrnl(platform, { router: Router })] });
 * ```
 *
 * @example
 * Example 2: A platform that the app starts itself
 * ```ts
 * await platform.start();
 * bootstrapApplication(App, { providers: [provideWebKrnl(platform, { start: false })] });
 * ```
 *
 * @param {IPlatform} platform The platform (`createPlatform`).
 * @param {IProvideWebKrnlOptions} [options] The token of the router, and whether to start.
 * @returns {EnvironmentProviders} The providers.
 *
 * @public
 */
export function provideWebKrnl(
  platform: IPlatform,
  options: IProvideWebKrnlOptions = {},
): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: WEBKRNL_PLATFORM, useValue: platform },
    provideEnvironmentInitializer(() => {
      if (options.start !== false) {
        void platform.start().catch((error: unknown) => console.error('[webkrnl]', error));
      }
      if (options.router) {
        const stop = createAngularRouterRouteSource(inject(options.router)).subscribe(
          (path) => void platform.kernel.changePage(path),
        );
        inject(DestroyRef).onDestroy(stop);
      }
    }),
  ]);
}
