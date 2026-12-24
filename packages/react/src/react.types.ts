/**
 * @fileoverview
 * @summary The types of `@webkrnl/react`.
 * @author MathAid
 */

import type { IView } from '@webkrnl/core';
import type { IPlatform } from '@webkrnl/platform';
import type { ReactNode } from 'react';

/**
 * @summary The part of Translation that `useT` reads.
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
 * @summary The location in the state of a React Router data router.
 * @public
 */
export interface IReactRouterState {
  /**
   * @summary The current location. The adapter reads only `pathname`.
   */
  readonly location: {
    /**
     * @summary The path of the URL, without the query and the fragment.
     */
    readonly pathname: string;
  };
}

/**
 * @summary The part of a React Router data router that the adapter uses.
 * @description `createBrowserRouter` of React Router 7 and 8 returns an object
 * of this shape. The adapter does not import React Router.
 * @example
 * Example 1: A data router
 * ```ts
 * const router: IReactRouterLike = createBrowserRouter(routes);
 * ```
 * @example
 * Example 2: A double in a test
 * ```ts
 * const router: IReactRouterLike = { state: { location: { pathname: '/' } }, subscribe: () => () => {} };
 * ```
 * @public
 */
export interface IReactRouterLike {
  /**
   * @summary The current state of the router.
   */
  readonly state: IReactRouterState;
  /**
   * @summary Calls the listener after each change of the state.
   * @param {(state: IReactRouterState) => void} listener Gets the new state.
   * @returns {() => void} Removes the listener.
   */
  subscribe(listener: (state: IReactRouterState) => void): () => void;
}

/**
 * @summary The props of {@linkcode WebKrnlProvider}.
 * @public
 */
export interface IWebKrnlProviderProps {
  /**
   * @summary The platform (`createPlatform`).
   */
  readonly platform: IPlatform;
  /**
   * @summary The data router. Page scope then follows its navigations.
   */
  readonly router?: IReactRouterLike;
  /**
   * @summary Starts the platform when the provider mounts. The default is `true`.
   */
  readonly start?: boolean;
  /**
   * @summary The components that read the platform.
   */
  readonly children?: ReactNode;
}

/**
 * @summary Options of `useT`.
 * @public
 */
export interface IUseTOptions {
  /**
   * @summary The namespace of the keys. The default is the default namespace of Translation.
   */
  readonly namespace?: string;
  /**
   * @summary The platform. The default is the platform of `WebKrnlProvider`.
   */
  readonly platform?: IPlatform;
}
