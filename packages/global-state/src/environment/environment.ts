/**
 * @fileoverview
 * @summary An environment that the program sets by hand, for tests and for runtimes without a browser.
 * @description
 * An {@linkcode IEnvironmentSource} reports whether the device is online and
 * the page visible, and notifies on change. The browser source,
 * `createBrowserEnvironment`, reads the browser, so it is in
 * `global-state.io.ts`. {@linkcode createStaticEnvironment} keeps the values
 * in memory, and `set` changes them.
 *
 * @example
 * Simulating going offline in a test
 * ```ts
 * import { createStaticEnvironment } from '@webkrnl/global-state';
 *
 * const environment = createStaticEnvironment();
 * environment.set({ online: false });
 * ```
 *
 * @author MathAid
 */

import type { IStaticEnvironment } from '../global-state.types';

/**
 * @summary Creates a {@linkcode IStaticEnvironment}.
 *
 * @example
 * Example 1: Online and visible
 * ```ts
 * const environment = createStaticEnvironment();
 * ```
 *
 * @example
 * Example 2: Starting offline
 * ```ts
 * const environment = createStaticEnvironment({ online: false });
 * ```
 *
 * @param {object} [initial] The starting values. Both default to `true`.
 * @returns {IStaticEnvironment} The environment.
 *
 * @public
 */
export function createStaticEnvironment(
  initial: { readonly online?: boolean; readonly visible?: boolean } = {},
): IStaticEnvironment {
  let online = initial.online ?? true;
  let visible = initial.visible ?? true;
  const listeners = new Set<() => void>();
  return {
    online: () => online,
    visible: () => visible,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set(next) {
      online = next.online ?? online;
      visible = next.visible ?? visible;
      for (const listener of [...listeners]) listener();
    },
  };
}
