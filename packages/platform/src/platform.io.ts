/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/platform`: what the runtime offers.
 * @description Every effect outside the process is in this file (conventions, C-09).
 * @author MathAid
 */

/**
 * @summary Tells whether the runtime has IndexedDB. Node does not.
 * @returns {boolean} `true` when `indexedDB` exists.
 * @internal
 */
export function hasIndexedDB(): boolean {
  return typeof indexedDB !== 'undefined';
}
