/**
 * @fileoverview
 * @summary Route sources: how Page scope learns that the path changed.
 * @description
 * Implements docs/ARCHITECTURE.md §11.2.1. Page scope ends when the path
 * changes. The core stays framework-agnostic by reading the path through a
 * {@linkcode RouteSource}; a router adapter (for example `vue-router`'s
 * `afterEach`) can supply its own.
 *
 * Only the **path** counts: query and hash changes do not end a page.
 *
 * ```text
 *   createBrowserRouteSource()
 *   +-- Navigation API present  --> listen to 'navigatesuccess'
 *   +-- otherwise               --> listen to 'popstate', wrap history.pushState / replaceState
 *                                   (wrappers removed when the last subscriber leaves)
 *   ```
 *
 * @example
 * Following the browser's path
 * ```ts
 * import { createBrowserRouteSource } from '@webkrnl/core';
 *
 * const route = createBrowserRouteSource();
 * const stop = route.subscribe((path) => console.log('page changed to', path));
 * ```
 *
 * @example
 * Feeding a router's navigations instead (vue-router)
 * ```ts
 * import type { RouteSource } from '@webkrnl/core';
 *
 * function vueRouterSource(router: Router): RouteSource {
 *   return {
 *     current: () => router.currentRoute.value.path,
 *     subscribe: (listener) => router.afterEach((to, from) => {
 *       if (to.path !== from.path) listener(to.path);
 *     }),
 *   };
 * }
 * ```
 *
 * @author MathAid
 */
