/**
 * @fileoverview
 * @summary The Svelte adapter of WebKrnl: views as stores, the platform in the context, translations, and SvelteKit.
 * @description
 * Implements docs/ARCHITECTURE.md §26.1. Every WebKrnl view is an external
 * store (§6.1), so it becomes a `Readable` of `svelte/store`. A component
 * reads it with `$store`, and runes read it with `fromStore`. The adapter
 * puts the platform in the context of the root component and follows the
 * router of SvelteKit. It adds no behaviour that the core lacks.
 *
 * ```text
 *   root component:   setPlatform(platform, { routes })   setContext, platform.start()
 *                                                          routes.subscribe --> kernel.changePage(path)
 *   any component:    const state = viewStore(getPlatform().unit('state/device')!.views.state)   $state.status
 *                     const settings = unitStore('state/settings')                                     $settings?.commands
 *                     const t = translator()                                                     $t('cart.title')
 *   ```
 *
 * @example
 * A status bar
 * ```ts
 * const state = viewStore(getPlatform().unit('state/device')!.views.state);
 * // <span>{$state.status}</span>
 * ```
 *
 * @author MathAid
 */

import type { IView, IRouteSource } from '@webkrnl/core';
import type { IPlatform, IPlatformControls } from '@webkrnl/platform';
import { getContext, hasContext, onDestroy, setContext } from 'svelte';
import { readable, type Readable } from 'svelte/store';

import { TRANSLATION_ID } from './svelte.const';
import { WebKrnlNotInstalledError } from './svelte.error';
import type {
  IAdapterOptions,
  ISetPlatformOptions,
  ISvelteKitRouting,
  ITranslationLike,
  ITranslatorOptions,
} from './svelte.types';

/**
 * @summary The context key of the platform.
 * @public
 */
export const WEBKRNL_KEY: unique symbol = Symbol('webkrnl');

/**
 * @summary Follows a view as a `Readable` store.
 *
 * @description
 * The store holds the snapshot of the view. It subscribes to the view while
 * it has subscribers, and unsubscribes after the last one. Snapshots are
 * immutable, so Svelte compares them by reference.
 *
 * @example
 * Example 1: The online state, in a component
 * ```ts
 * const state = viewStore(platform.unit('state/device')!.views.state);
 * // {#if !$state.online}<p>Offline</p>{/if}
 * ```
 *
 * @example
 * Example 2: With runes
 * ```ts
 * const theme = fromStore(viewStore(platform.unit('branding/design-system')!.views.theme));
 * // theme.current
 * ```
 *
 * @template T The snapshot.
 * @param {IView<T>} view The view.
 * @returns {Readable<T>} The store.
 *
 * @public
 */
export function viewStore<T>(view: IView<T>): Readable<T> {
  return readable(view.getSnapshot(), (set) => {
    set(view.getSnapshot());
    return view.subscribe(() => set(view.getSnapshot()));
  });
}

/**
 * @summary Puts the platform in the context of the component, starts it, and connects a route source to Page scope.
 *
 * @description
 * Call it while the root component initializes, for example in the root
 * layout of SvelteKit. It starts the platform unless `start` is `false`, and
 * does not wait for the start. With `routes`, each navigation calls
 * `kernel.changePage(path)` until the component is destroyed. Give the
 * platform `routes: null` then.
 *
 * @example
 * Example 1: A SvelteKit root layout
 * ```ts
 * import { afterNavigate } from '$app/navigation';
 * import { page } from '$app/state';
 * setPlatform(platform, { routes: createSvelteKitRouteSource({ afterNavigate, path: () => page.url.pathname }) });
 * ```
 *
 * @example
 * Example 2: A platform that the app starts itself
 * ```ts
 * setPlatform(platform, { start: false });
 * ```
 *
 * @param {IPlatform} platform The platform (`createPlatform`).
 * @param {ISetPlatformOptions} [options] The route source, and whether to start.
 * @returns {IPlatform} The platform.
 *
 * @public
 */
export function setPlatform(platform: IPlatform, options: ISetPlatformOptions = {}): IPlatform {
  setContext(WEBKRNL_KEY, platform);
  if (options.start !== false) {
    void platform.start().catch((error: unknown) => console.error('[webkrnl]', error));
  }
  if (options.routes) {
    onDestroy(options.routes.subscribe((path) => void platform.kernel.changePage(path)));
  }
  return platform;
}

/**
 * @summary Returns the platform that `setPlatform` put in the context.
 *
 * @description Call it while a component initializes, as Svelte requires for the context.
 *
 * @example
 * Example 1: In a component
 * ```ts
 * const platform = getPlatform();
 * ```
 *
 * @example
 * Example 2: A unit of the app
 * ```ts
 * getPlatform().unit<CartControl>('cart')?.commands.add(item);
 * ```
 *
 * @returns {IPlatform} The platform.
 * @throws {WebKrnlNotInstalledError} When no component above called `setPlatform`.
 *
 * @public
 */
export function getPlatform(): IPlatform {
  if (!hasContext(WEBKRNL_KEY)) throw new WebKrnlNotInstalledError();
  return getContext<IPlatform>(WEBKRNL_KEY);
}

/**
 * @summary Follows the control interface of a unit as a store: `undefined` while it does not run.
 *
 * @example
 * Example 1: Settings
 * ```ts
 * const settings = unitStore('state/settings');
 * // <button onclick={() => $settings?.commands.set('dataSaver', true)}>Save data</button>
 * ```
 *
 * @example
 * Example 2: A unit of the app, with the platform as an option
 * ```ts
 * const cart = unitStore<CartControl>('cart', { platform });
 * ```
 *
 * @template K The id, for a subsystem of the catalogue.
 * @param {K} id The id.
 * @param {IAdapterOptions} [options] The platform. The default is the platform of `setPlatform`.
 * @returns {Readable<IPlatformControls[K] | undefined>} The store.
 *
 * @public
 */
export function unitStore<K extends keyof IPlatformControls>(
  id: K,
  options?: IAdapterOptions,
): Readable<IPlatformControls[K] | undefined>;

/**
 * @summary Follows the control interface of a unit of the app as a store: `undefined` while it does not run.
 * @template C The control interface.
 * @param {string} id The id.
 * @param {IAdapterOptions} [options] The platform. The default is the platform of `setPlatform`.
 * @returns {Readable<C | undefined>} The store.
 * @public
 */
export function unitStore<C>(id: string, options?: IAdapterOptions): Readable<C | undefined>;

export function unitStore(id: string, options: IAdapterOptions = {}): Readable<unknown> {
  const platform = options.platform ?? getPlatform();
  return viewStore({
    getSnapshot: () => platform.unit<unknown>(id),
    subscribe: (listener: () => void) => platform.kernel.statuses.subscribe(listener),
  } as IView<unknown>);
}

/**
 * @summary Returns a store of `t` of Translation. The store changes on a new catalog or locale, so `$t` renders again.
 *
 * @description
 * Before Translation runs, `t` returns the key. Svelte escapes text itself,
 * so give Translation `escapeParams: false` in a Svelte app.
 *
 * @example
 * Example 1: In a component
 * ```ts
 * const t = translator();
 * // <h1>{$t('cart.title')}</h1>
 * ```
 *
 * @example
 * Example 2: One namespace
 * ```ts
 * const t = translator({ namespace: 'checkout' });
 * ```
 *
 * @param {ITranslatorOptions} [options] A namespace, and the platform (the default is the platform of `setPlatform`).
 * @returns {Readable<(key: string, params?: Readonly<Record<string, unknown>>) => string>} The store.
 *
 * @public
 */
export function translator(
  options: ITranslatorOptions = {},
): Readable<(key: string, params?: Readonly<Record<string, unknown>>) => string> {
  const unit = unitStore<ITranslationLike>(TRANSLATION_ID, { platform: options.platform });
  const make =
    (translation: ITranslationLike | undefined) =>
    (key: string, params?: Readonly<Record<string, unknown>>) =>
      translation ? translation.commands.t(key, params, { namespace: options.namespace }) : key;
  return readable(make(undefined), (set) => {
    let stopState = () => {};
    // Follow the state of the running Translation; a restart gives a new control.
    const stopUnit = unit.subscribe((translation) => {
      stopState();
      stopState = translation?.views.state.subscribe(() => set(make(translation))) ?? (() => {});
      set(make(translation));
    });
    return () => {
      stopState();
      stopUnit();
    };
  });
}

/**
 * @summary A route source that follows the router of SvelteKit.
 *
 * @description
 * Call it while a component initializes, because it calls `afterNavigate`.
 * SvelteKit removes the callback when the component is destroyed. The
 * unsubscribe function stops the listener before that.
 *
 * @example
 * Example 1: In the root layout
 * ```ts
 * import { afterNavigate } from '$app/navigation';
 * import { page } from '$app/state';
 * const routes = createSvelteKitRouteSource({ afterNavigate, path: () => page.url.pathname });
 * ```
 *
 * @example
 * Example 2: A kernel of your own
 * ```ts
 * new Kernel(units, { routes: createSvelteKitRouteSource({ afterNavigate, path }) });
 * ```
 *
 * @param {ISvelteKitRouting} kit `afterNavigate` of `$app/navigation`, and a function that returns the path.
 * @returns {IRouteSource} The route source.
 *
 * @public
 */
export function createSvelteKitRouteSource(kit: ISvelteKitRouting): IRouteSource {
  return {
    current: () => kit.path(),
    subscribe(listener) {
      let active = true;
      let last = kit.path();
      kit.afterNavigate((navigation) => {
        const path = navigation.to?.url.pathname;
        if (!active || path === undefined || path === last) return;
        last = path;
        listener(path);
      });
      return () => {
        active = false;
      };
    },
  };
}
