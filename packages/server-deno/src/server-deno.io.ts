/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/server-deno`: the `Deno` global.
 * @description Every effect outside the process is in this file (conventions, C-09).
 * @author MathAid
 */

import { DenoRuntimeError } from './server-deno.error';
import type { IDenoRuntime } from './server-deno.types';

/**
 * @summary The `Deno` global.
 * @returns {IDenoRuntime} The part of `Deno` that the binding uses.
 * @throws {DenoRuntimeError} When the code does not run on Deno.
 * @internal
 */
export function denoRuntime(): IDenoRuntime {
  const deno = (globalThis as { Deno?: Partial<IDenoRuntime> }).Deno;
  if (typeof deno?.upgradeWebSocket !== 'function') throw new DenoRuntimeError();
  return deno as IDenoRuntime;
}
