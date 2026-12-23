/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/translation`: the languages of the browser, `fetch`, a timer and the compile worker.
 * @description Every effect outside the process is in this file (conventions, C-09).
 * @author MathAid
 */

/**
 * @summary The languages of the browser, best first. Outside a browser, none.
 * @returns {readonly string[]} The language tags.
 * @internal
 */
export function browserLanguages(): readonly string[] {
  if (typeof navigator === 'undefined') return [];
  return navigator.languages?.length ? navigator.languages : [navigator.language];
}

/**
 * @summary Gets a catalog with `fetch`.
 * @param {string} url The URL of the catalog.
 * @param {Record<string, string>} headers The headers, for example `If-None-Match`.
 * @returns {Promise<{ status: number; data: unknown; tag: string | undefined }>} The status, the JSON body of a 200 answer, and the `ETag`.
 * @internal
 */
export async function fetchJson(
  url: string,
  headers: Record<string, string>,
): Promise<{ status: number; data: unknown; tag: string | undefined }> {
  const response = await fetch(url, { headers });
  const status = response.status;
  return {
    status,
    data: status === 200 ? await response.json() : null,
    tag: response.headers.get('etag') ?? undefined,
  };
}

/**
 * @summary Waits for a delay, and gives a way to stop waiting.
 * @param {number} ms The delay, in milliseconds.
 * @returns {{ done: Promise<void>; cancel: () => void }} The wait, and its cancel function.
 * @internal
 */
export function wait(ms: number): { done: Promise<void>; cancel: () => void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const done = new Promise<void>((resolve) => (timer = setTimeout(resolve, ms)));
  return { done, cancel: () => clearTimeout(timer) };
}

/**
 * @summary Starts the compile processor in a dedicated Worker.
 * @returns {Worker} The worker.
 * @internal
 */
export function startCompileWorker(): Worker {
  return new Worker(new URL('./compile/compile.worker.ts', import.meta.url), { type: 'module' });
}
