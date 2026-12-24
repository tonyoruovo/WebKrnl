/**
 * @fileoverview
 * @summary The React adapter of WebKrnl: views as external stores, the platform in a context, translations, and React Router.
 * @description
 * Implements docs/ARCHITECTURE.md §26.1. Every WebKrnl view is an external
 * store (§6.1), so React reads it with `useSyncExternalStore`. The adapter
 * provides the platform to components and follows a React Router data
 * router. It adds no behaviour that the core lacks.
 *
 * ```text
 *   <WebKrnlProvider platform={platform} router={router}>   context, platform.start()
 *                                                            router.subscribe --> kernel.changePage(path)
 *   function Status() {
 *     const state = useView(usePlatform().unit('state/device')!.views.state)   the snapshot
 *     const settings = useUnit('state/settings')                                   SettingsControl | undefined
 *     const t = useT()                                                         renders again on a new catalog or locale
 *   }
 *   ```
 *
 * @example
 * A status bar
 * ```ts
 * const state = useView(usePlatform().unit('state/device')!.views.state);
 * return createElement('span', null, state.status);
 * ```
 *
 * @author MathAid
 */

import type { IView, IRouteSource } from '@webkrnl/core';
import type { IPlatform, IPlatformControls } from '@webkrnl/platform';
import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
  type Context,
  type ReactElement,
} from 'react';

import { TRANSLATION_ID } from './react.const';
import { WebKrnlNotInstalledError } from './react.error';
import type {
  IReactRouterLike,
  ITranslationLike,
  IUseTOptions,
  IWebKrnlProviderProps,
} from './react.types';

/**
 * @summary The React context of the platform. `WebKrnlProvider` fills it.
 * @public
 */
export const WebKrnlContext: Context<IPlatform | null> = createContext<IPlatform | null>(null);

/**
 * @summary Reads a view, and renders the component again when the view notifies.
 *
 * @description
 * Uses `useSyncExternalStore`, so a render never sees two snapshots of one
 * view. Snapshots are immutable, so React compares them by reference.
 *
 * @example
 * Example 1: The online state
 * ```ts
 * const { online } = useView(platform.unit('state/device')!.views.state);
 * ```
 *
 * @example
 * Example 2: The theme
 * ```ts
 * const theme = useView(platform.unit('branding/design-system')!.views.theme);
 * ```
 *
 * @template T The snapshot.
 * @param {IView<T>} view The view.
 * @returns {T} The current snapshot.
 *
 * @public
 */
export function useView<T>(view: IView<T>): T {
  const subscribe = useCallback((listener: () => void) => view.subscribe(listener), [view]);
  const getSnapshot = useCallback(() => view.getSnapshot(), [view]);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * @summary Returns the platform of the nearest `WebKrnlProvider`.
 *
 * @example
 * Example 1: In a component
 * ```ts
 * const platform = usePlatform();
 * ```
 *
 * @example
 * Example 2: A unit of the app
 * ```ts
 * usePlatform().unit<CartControl>('cart')?.commands.add(item);
 * ```
 *
 * @returns {IPlatform} The platform.
 * @throws {WebKrnlNotInstalledError} When no `WebKrnlProvider` is above the component.
 *
 * @public
 */
export function usePlatform(): IPlatform {
  const platform = useContext(WebKrnlContext);
  if (!platform) throw new WebKrnlNotInstalledError();
  return platform;
}

/**
 * @summary Returns the platform of the argument, or else of the provider.
 * @param {IPlatform | undefined} given The platform of the argument.
 * @returns {IPlatform} The platform.
 * @throws {WebKrnlNotInstalledError} When there is no argument and no provider.
 * @internal
 */
function usePlatformOr(given: IPlatform | undefined): IPlatform {
  const provided = useContext(WebKrnlContext);
  const platform = given ?? provided;
  if (!platform) throw new WebKrnlNotInstalledError();
  return platform;
}

/**
 * @summary Reads the control interface of a unit: `undefined` while it does not run.
 *
 * @example
 * Example 1: Settings
 * ```ts
 * const settings = useUnit('state/settings');
 * const save = () => settings?.commands.set('dataSaver', true);
 * ```
 *
 * @example
 * Example 2: A unit of the app
 * ```ts
 * const cart = useUnit<CartControl>('cart');
 * ```
 *
 * @template K The id, for a subsystem of the catalogue.
 * @param {K} id The id.
 * @param {IPlatform} [platform] The platform. The default is the platform of the provider.
 * @returns {IPlatformControls[K] | undefined} The control interface.
 *
 * @public
 */
export function useUnit<K extends keyof IPlatformControls>(
  id: K,
  platform?: IPlatform,
): IPlatformControls[K] | undefined;

/**
 * @summary Reads the control interface of a unit of the app: `undefined` while it does not run.
 * @template C The control interface.
 * @param {string} id The id.
 * @param {IPlatform} [platform] The platform. The default is the platform of the provider.
 * @returns {C | undefined} The control interface.
 * @public
 */
export function useUnit<C>(id: string, platform?: IPlatform): C | undefined;

export function useUnit(id: string, platform?: IPlatform): unknown {
  const target = usePlatformOr(platform);
  const subscribe = useCallback(
    (listener: () => void) => target.kernel.statuses.subscribe(listener),
    [target],
  );
  const getSnapshot = useCallback(() => target.unit<unknown>(id), [target, id]);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/**
 * @summary Returns `t` of Translation, so the component renders again on a new catalog or locale.
 *
 * @description
 * Before Translation runs, `t` returns the key. React escapes text itself,
 * so give Translation `escapeParams: false` in a React app.
 *
 * @example
 * Example 1: In a component
 * ```ts
 * const t = useT();
 * return createElement('h1', null, t('cart.title'));
 * ```
 *
 * @example
 * Example 2: One namespace
 * ```ts
 * const t = useT({ namespace: 'checkout' });
 * ```
 *
 * @param {IUseTOptions} [options] A namespace, and the platform (the default is the platform of the provider).
 * @returns {(key: string, params?: Readonly<Record<string, unknown>>) => string} The function.
 *
 * @public
 */
export function useT(
  options: IUseTOptions = {},
): (key: string, params?: Readonly<Record<string, unknown>>) => string {
  const translation = useUnit<ITranslationLike>(TRANSLATION_ID, usePlatformOr(options.platform));
  const subscribe = useCallback(
    (listener: () => void) => translation?.views.state.subscribe(listener) ?? (() => {}),
    [translation],
  );
  const getSnapshot = useCallback(() => translation?.views.state.getSnapshot(), [translation]);
  // A new snapshot (catalog or locale) gives a new `t`, so a memoized child renders again.
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const namespace = options.namespace;
  return useCallback(
    (key: string, params?: Readonly<Record<string, unknown>>) =>
      translation ? translation.commands.t(key, params, { namespace }) : key,
    // `state` is a dependency on purpose: it changes when the catalogs or the locale change.
    [translation, namespace, state],
  );
}

/**
 * @summary A route source that follows a React Router data router, for a kernel without the platform.
 *
 * @description
 * A data router calls its listeners on each change of its state, also while
 * a navigation loads. The route source calls its listener only when the path
 * changes.
 *
 * @example
 * Example 1: A kernel of your own
 * ```ts
 * new Kernel(units, { routes: createReactRouterRouteSource(router) });
 * ```
 *
 * @example
 * Example 2: The current path
 * ```ts
 * createReactRouterRouteSource(router).current(); // '/settings'
 * ```
 *
 * @param {IReactRouterLike} router The data router (`createBrowserRouter`).
 * @returns {IRouteSource} The route source.
 *
 * @public
 */
export function createReactRouterRouteSource(router: IReactRouterLike): IRouteSource {
  return {
    current: () => router.state.location.pathname,
    subscribe(listener) {
      let last = router.state.location.pathname;
      return router.subscribe((state) => {
        const path = state.location.pathname;
        if (path === last) return;
        last = path;
        listener(path);
      });
    },
  };
}

/**
 * @summary Provides the platform to the components below, starts it, and connects a data router to Page scope.
 *
 * @description
 * The provider starts the platform when it mounts, unless `start` is
 * `false`. It does not wait for the start: a component reads a unit as
 * `undefined` until the unit runs. With a router, each navigation calls
 * `kernel.changePage(path)`. Give the platform `routes: null` then.
 *
 * @example
 * Example 1: An app
 * ```ts
 * createRoot(element).render(createElement(WebKrnlProvider, { platform, router }, createElement(RouterProvider, { router })));
 * ```
 *
 * @example
 * Example 2: A platform that the app starts itself
 * ```ts
 * await platform.start();
 * root.render(createElement(WebKrnlProvider, { platform, start: false }, createElement(App)));
 * ```
 *
 * @param {IWebKrnlProviderProps} props The platform, the router, `start` and the children.
 * @returns {ReactElement} The provider of the context.
 *
 * @public
 */
export function WebKrnlProvider(props: IWebKrnlProviderProps): ReactElement {
  const { platform, router, start = true, children } = props;
  useEffect(() => {
    if (start) void platform.start().catch((error: unknown) => console.error('[webkrnl]', error));
  }, [platform, start]);
  useEffect(() => {
    if (!router) return undefined;
    return createReactRouterRouteSource(router).subscribe(
      (path) => void platform.kernel.changePage(path),
    );
  }, [platform, router]);
  return createElement(WebKrnlContext.Provider, { value: platform }, children);
}
