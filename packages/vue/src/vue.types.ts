/**
 * @fileoverview
 * @summary The types of `@webkrnl/vue`.
 * @author MathAid
 */

import type { IView } from '@webkrnl/core';
import type { Router } from 'vue-router';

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
 * @summary Options of {@linkcode createWebKrnl}.
 * @public
 */
export interface IWebKrnlPluginOptions {
  /**
   * @summary The router. Page scope then follows its navigations.
   */
  readonly router?: Router;
  /**
   * @summary Starts the platform when the app uses the plugin. The default is `true`.
   */
  readonly start?: boolean;
}
