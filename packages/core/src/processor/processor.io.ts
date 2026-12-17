/**
 * @fileoverview
 * @summary The I/O of the processor module: what the device offers.
 * @description Every effect outside the process is in an I/O file (conventions, C-09).
 * The timers of the hosts are in `../shared/io.ts`.
 * @author MathAid
 */

/**
 * @summary The logical cores of the device.
 * @returns {number | undefined} `navigator.hardwareConcurrency`, or `undefined` without it.
 * @internal
 */
export function deviceCores(): number | undefined {
  return globalThis.navigator?.hardwareConcurrency;
}
