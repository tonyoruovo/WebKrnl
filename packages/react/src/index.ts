/**
 * @fileoverview
 * @module @webkrnl/react
 * @summary The public API of `@webkrnl/react`.
 * @description
 * Re-exports the React adapter: the provider, the hooks, and the React
 * Router route source.
 *
 * ```text
 *   @webkrnl/react
 *   +-- WebKrnlProvider               the context, the start, Page scope follows a data router
 *   +-- useView, usePlatform, useUnit, useT
 *   +-- createReactRouterRouteSource  for a kernel without the platform
 *   +-- WebKrnlContext
 *   ```
 *
 * @example
 * An app
 * ```ts
 * import { WebKrnlProvider } from '@webkrnl/react';
 *
 * createRoot(element).render(createElement(WebKrnlProvider, { platform }, createElement(App)));
 * ```
 *
 * @example
 * A component
 * ```ts
 * import { useT, useView, usePlatform } from '@webkrnl/react';
 *
 * const t = useT();
 * const state = useView(usePlatform().unit('global-state')!.views.state);
 * ```
 *
 * @author MathAid
 */

export {
  WebKrnlContext,
  WebKrnlProvider,
  createReactRouterRouteSource,
  usePlatform,
  useT,
  useUnit,
  useView,
} from './react';
export type {
  IReactRouterLike,
  IReactRouterState,
  IUseTOptions,
  IWebKrnlProviderProps,
} from './react.types';
export { WebKrnlNotInstalledError } from './react.error';
