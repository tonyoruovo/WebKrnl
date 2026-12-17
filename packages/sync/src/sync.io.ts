/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/sync`: Web Locks, timers, microtasks, and the online and visible state of the browser.
 * @description Every effect outside the process is in this file (conventions, C-09).
 * A function that starts something returns the function that stops it.
 * @author MathAid
 */

/**
 * @summary Runs work under a Web Lock, so only one tab does it at a time. Without Web Locks, it runs the work directly.
 * @param {string} name The name of the lock.
 * @param {() => Promise<T>} work The work.
 * @returns {Promise<T>} The result of the work.
 * @template T The result of the work.
 * @internal
 */
export function withLock<T>(name: string, work: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  return locks ? locks.request(name, work) : work();
}

/**
 * @summary Calls a function once after a delay. A Node timer does not keep the process alive.
 * @param {number} ms The delay, in milliseconds.
 * @param {() => void} run The function.
 * @returns {() => void} Cancels the call.
 * @internal
 */
export function after(ms: number, run: () => void): () => void {
  const timer = setTimeout(run, ms);
  (timer as { unref?: () => void }).unref?.();
  return () => clearTimeout(timer);
}

/**
 * @summary Calls a function at a fixed interval. A Node timer does not keep the process alive.
 * @param {number} ms The interval, in milliseconds.
 * @param {() => void} tick The function.
 * @returns {() => void} Stops the interval.
 * @internal
 */
export function every(ms: number, tick: () => void): () => void {
  const timer = setInterval(tick, ms);
  (timer as { unref?: () => void }).unref?.();
  return () => clearInterval(timer);
}

/**
 * @summary Tells whether the browser is online. Outside a browser, `true`.
 * @returns {boolean} `false` only when `navigator.onLine` is `false`.
 * @internal
 */
export function browserOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

/**
 * @summary Tells whether the document is visible. Without a document, `true`.
 * @returns {boolean} `true` when the page is not hidden.
 * @internal
 */
export function documentVisible(): boolean {
  return typeof document === 'undefined' || document.visibilityState !== 'hidden';
}

/**
 * @summary Calls a listener on the `online` and `offline` events of the window.
 * @param {() => void} listener The listener.
 * @returns {() => void} Stops listening. Outside a browser it listens to nothing.
 * @internal
 */
export function watchBrowserOnline(listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function')
    return () => {};
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

/**
 * @summary Calls a function after the current task, as a microtask.
 * @param {() => void} run The function.
 * @returns {void}
 * @internal
 */
export function soon(run: () => void): void {
  queueMicrotask(run);
}
