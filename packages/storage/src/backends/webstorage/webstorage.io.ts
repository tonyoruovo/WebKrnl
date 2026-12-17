/**
 * @fileoverview
 * @summary The I/O of the Web Storage backends: the `localStorage` and `sessionStorage` areas.
 * @description Every access to the global Web Storage areas is in this file (conventions, C-09).
 * `WebStorageBackend` works only on the area that its subclass gives it.
 * @author MathAid
 */

/**
 * @summary The `localStorage` area of the window.
 * @returns {Storage} `window.localStorage`.
 * @throws {DOMException} `SecurityError` if the browser blocks the access (for example, Firefox private mode).
 * @internal
 */
export function localStorageArea(): Storage {
  return window.localStorage;
}

/**
 * @summary The `sessionStorage` area of the window.
 * @returns {Storage} `window.sessionStorage`.
 * @throws {DOMException} `SecurityError` if the browser blocks the access (for example, a sandboxed iframe).
 * @internal
 */
export function sessionStorageArea(): Storage {
  return window.sessionStorage;
}
