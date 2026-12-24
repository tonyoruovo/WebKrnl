/**
 * @fileoverview
 * @summary The types of `@webkrnl/angular`.
 * @author MathAid
 */

import type { DestroyRef, ProviderToken } from '@angular/core';
import type { IView } from '@webkrnl/core';
import type { IPlatform } from '@webkrnl/platform';

/**
 * @summary The part of Translation that `injectT` reads.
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
 * @summary The part of the Angular `Router` that the adapter uses.
 * @description The adapter does not import `@angular/router`. The `Router`
 * of Angular 21 and 22 has this shape.
 * @example
 * Example 1: The router of the application
 * ```ts
 * provideWebKrnl(platform, { router: Router });
 * ```
 * @example
 * Example 2: A double in a test
 * ```ts
 * const router: IAngularRouterLike = { url: '/', events: { subscribe: () => ({ unsubscribe() {} }) } };
 * ```
 * @public
 */
export interface IAngularRouterLike {
  /**
   * @summary The current URL, with the query and the fragment.
   */
  readonly url: string;
  /**
   * @summary The events of the router.
   */
  readonly events: {
    /**
     * @summary Calls the function for each event of the router.
     * @param {(event: unknown) => void} next Gets each event.
     * @returns {{ unsubscribe(): void }} The subscription.
     */
    subscribe(next: (event: unknown) => void): {
      /**
       * @summary Ends the subscription.
       * @returns {void}
       */
      unsubscribe(): void;
    };
  };
}

/**
 * @summary Options of `provideWebKrnl`.
 * @public
 */
export interface IProvideWebKrnlOptions {
  /**
   * @summary The token of the router, usually the `Router` class of `@angular/router`. Page scope then follows its navigations.
   */
  readonly router?: ProviderToken<IAngularRouterLike>;
  /**
   * @summary Starts the platform when the environment injector starts. The default is `true`.
   */
  readonly start?: boolean;
}

/**
 * @summary Options of `viewSignal`.
 * @public
 */
export interface IViewSignalOptions {
  /**
   * @summary Ends the subscription. The default is `inject(DestroyRef)`, which needs an injection context.
   */
  readonly destroyRef?: DestroyRef;
}

/**
 * @summary Options of `injectUnit`.
 * @public
 */
export interface IInjectUnitOptions extends IViewSignalOptions {
  /**
   * @summary The platform. The default is the platform of `provideWebKrnl`.
   */
  readonly platform?: IPlatform;
}

/**
 * @summary Options of `injectT`.
 * @public
 */
export interface IInjectTOptions extends IInjectUnitOptions {
  /**
   * @summary The namespace of the keys. The default is the default namespace of Translation.
   */
  readonly namespace?: string;
}
