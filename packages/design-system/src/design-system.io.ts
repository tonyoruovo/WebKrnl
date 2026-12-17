/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/design-system`: the defaults that read the browser.
 * @description Every effect outside the process is in this file (conventions, C-09).
 * Each function returns `null` (or does nothing) outside a browser.
 * @author MathAid
 */

import type { IMediaQueryLike, IThemeRoot } from './design-system.types';

/**
 * @summary The root element of the document, or `null` without a DOM.
 * @returns {IThemeRoot | null} The root.
 * @internal
 */
export function defaultRoot(): IThemeRoot | null {
  return typeof document !== 'undefined'
    ? (document.documentElement as unknown as IThemeRoot)
    : null;
}

/**
 * @summary `matchMedia` of the browser, or `null` without it.
 * @param {string} query The media query.
 * @returns {IMediaQueryLike | null} The query list.
 * @internal
 */
export function defaultMatchMedia(query: string): IMediaQueryLike | null {
  return typeof globalThis.matchMedia === 'function'
    ? (globalThis.matchMedia(query) as unknown as IMediaQueryLike)
    : null;
}

/**
 * @summary `localStorage`, or `null` when it is missing or the browser blocks it.
 * @returns {Storage | null} The storage.
 * @internal
 */
export function defaultStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // Storage blocked by the browser.
  }
}

/**
 * @summary Runs a write before the next frame, or soon without frames.
 * @param {() => void} write The write.
 * @returns {void}
 * @internal
 */
export function defaultSchedule(write: () => void): void {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(write);
  else setTimeout(write, 0);
}
