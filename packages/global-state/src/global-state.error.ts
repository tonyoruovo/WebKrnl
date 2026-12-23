/**
 * @fileoverview
 * @summary The errors of `@webkrnl/global-state`.
 * @author MathAid
 */

/**
 * @summary The URL of the reachability probe is not valid.
 * @description
 * {@linkcode createReachabilityProbe} throws it for a value that is not an
 * absolute `http:` or `https:` URL, for a URL with a user name or a password
 * (`fetch` refuses it), for a local host (`localhost`, a name that ends in
 * `.localhost`, `127.0.0.0/8`, `[::1]`, `0.0.0.0`: owner decision, CC-15),
 * and for an `http:` URL in a page served with `https:` (the browser blocks
 * mixed content). It extends `Error`, so code that catches an `Error` still works.
 * @example
 * Example 1
 * ```ts
 * createReachabilityProbe({ url: 'http://localhost:3000/health' }); // throws ProbeUrlError
 * ```
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof ProbeUrlError) console.warn(error.reason); }
 * ```
 * @public
 */
export class ProbeUrlError extends Error {
  /**
   * @summary The name of the error class: `'ProbeUrlError'`.
   */
  override readonly name = 'ProbeUrlError';
  /**
   * @summary The value that was given.
   */
  readonly url: unknown;
  /**
   * @summary Why the value is not valid.
   */
  readonly reason: string;

  /**
   * @summary Creates the error.
   * @param {unknown} url The value that was given.
   * @param {string} reason Why the value is not valid.
   */
  constructor(url: unknown, reason: string) {
    super(`The URL of the reachability probe is not valid: ${reason}`);
    this.url = url;
    this.reason = reason;
  }
}
