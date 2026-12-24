/**
 * @fileoverview
 * @module @webkrnl/angular
 * @summary The public API of `@webkrnl/angular`.
 * @description
 * Re-exports the Angular adapter: the providers, the inject functions, and
 * the Angular Router route source.
 *
 * ```text
 *   @webkrnl/angular
 *   +-- provideWebKrnl                  the platform, the start, Page scope follows the Router
 *   +-- viewSignal, injectPlatform, injectUnit, injectT
 *   +-- createAngularRouterRouteSource  for a kernel without the platform
 *   +-- WEBKRNL_PLATFORM
 *   ```
 *
 * @example
 * An application
 * ```ts
 * import { provideWebKrnl } from '@webkrnl/angular';
 *
 * bootstrapApplication(App, { providers: [provideRouter(routes), provideWebKrnl(platform, { router: Router })] });
 * ```
 *
 * @example
 * A component
 * ```ts
 * import { injectPlatform, injectT, viewSignal } from '@webkrnl/angular';
 *
 * readonly t = injectT();
 * readonly state = viewSignal(injectPlatform().unit('state/device')!.views.state);
 * ```
 *
 * @author MathAid
 */

export {
  WEBKRNL_PLATFORM,
  createAngularRouterRouteSource,
  injectPlatform,
  injectT,
  injectUnit,
  provideWebKrnl,
  viewSignal,
} from './angular';
export type {
  IAngularRouterLike,
  IInjectTOptions,
  IInjectUnitOptions,
  IProvideWebKrnlOptions,
  IViewSignalOptions,
} from './angular.types';
export { WebKrnlNotInstalledError } from './angular.error';
