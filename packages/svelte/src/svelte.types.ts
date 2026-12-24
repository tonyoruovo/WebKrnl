/**
 * @fileoverview
 * @summary The types of `@webkrnl/svelte`.
 * @author MathAid
 */

import type { IRouteSource, IView } from '@webkrnl/core';
import type { IPlatform } from '@webkrnl/platform';

/**
 * @summary The part of Translation that `translator` reads.
 * @internal
 */
export interface ITranslationLike {
  readonly commands: {
    t(
      key: string,
      params?: Readonly<Record<string, unknown>>,
      options?: { namespace?: string },
    ): string;
  };
  readonly views: {
    readonly state: IView<{ readonly revision?: number; readonly locale?: string }>;
  };
}

/**
 * @summary Options of `setPlatform`.
 * @public
 */
export interface ISetPlatformOptions {
  /**
   * @summary The route source. Page scope then follows its navigations.
   * @description In SvelteKit, give `createSvelteKitRouteSource({ afterNavigate, path })`.
   */
  readonly routes?: IRouteSource;
  /**
   * @summary Starts the platform. The default is `true`.
   */
  readonly start?: boolean;
}

/**
 * @summary A navigation, as SvelteKit gives it to `afterNavigate`. The adapter reads only `to.url.pathname`.
 * @public
 */
export interface ISvelteKitNavigation {
  /**
   * @summary The target of the navigation, or `null` when the user leaves the app.
   */
  readonly to: {
    /**
     * @summary The URL of the target.
     */
    readonly url: URL;
  } | null;
}

/**
 * @summary The SvelteKit functions that the route source needs.
 * @description `$app/navigation` exists only inside a SvelteKit build, so the
 * application gives `afterNavigate`, and a function that returns the path
 * (for example `() => page.url.pathname` with `page` of `$app/state`).
 * @example
 * Example 1: In the root layout
 * ```ts
 * const kit: ISvelteKitRouting = { afterNavigate, path: () => page.url.pathname };
 * ```
 * @example
 * Example 2: A double in a test
 * ```ts
 * const kit: ISvelteKitRouting = { afterNavigate: (callback) => callbacks.push(callback), path: () => '/' };
 * ```
 * @public
 */
export interface ISvelteKitRouting {
  /**
   * @summary `afterNavigate` of `$app/navigation`. Call it while a component initializes.
   * @param {(navigation: ISvelteKitNavigation) => void} callback Runs after each navigation.
   * @returns {void}
   */
  afterNavigate(callback: (navigation: ISvelteKitNavigation) => void): void;
  /**
   * @summary Returns the current path.
   * @returns {string} The path.
   */
  path(): string;
}

/**
 * @summary Options of `unitStore` and `translator`.
 * @public
 */
export interface IAdapterOptions {
  /**
   * @summary The platform. The default is the platform of `setPlatform`, read while the component initializes.
   */
  readonly platform?: IPlatform;
}

/**
 * @summary Options of `translator`.
 * @public
 */
export interface ITranslatorOptions extends IAdapterOptions {
  /**
   * @summary The namespace of the keys. The default is the default namespace of Translation.
   */
  readonly namespace?: string;
}
