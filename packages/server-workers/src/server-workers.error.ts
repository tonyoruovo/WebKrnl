/**
 * @fileoverview
 * @summary The errors of `@webkrnl/server-workers`.
 * @author MathAid
 */

/**
 * @summary The environment of the Worker has no Durable Object binding with the given name.
 * @description Add the binding to the `wrangler` configuration, or give the
 * right name to `createWorkersHandler`. It extends `Error`, so code that
 * catches an `Error` still works.
 * @example
 * Example 1
 * ```ts
 * await worker.fetch(request, {}); // throws WorkersBindingError
 * ```
 * @example
 * Example 2: The name
 * ```ts
 * catch (error) { if (error instanceof WorkersBindingError) console.error(error.binding); }
 * ```
 * @public
 */
export class WorkersBindingError extends Error {
  /**
   * @summary The name of the error class: `'WorkersBindingError'`.
   */
  override readonly name = 'WorkersBindingError';
  /**
   * @summary The name of the binding that is missing.
   */
  readonly binding: string;

  /**
   * @summary Creates the error.
   * @param {string} binding The name of the binding.
   */
  constructor(binding: string) {
    super(
      `The environment has no Durable Object binding "${binding}". Add it to the wrangler configuration.`,
    );
    this.binding = binding;
  }
}

/**
 * @summary The code runs outside Cloudflare Workers: `WebSocketPair` does not exist.
 * @description Give a stand-in runtime in a test (`runtime` of `createHubObject`).
 * It extends `Error`, so code that catches an `Error` still works.
 * @example
 * Example 1
 * ```ts
 * await new WebKrnlHub(state, env).fetch(upgradeRequest); // throws WorkersRuntimeError in Node
 * ```
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof WorkersRuntimeError) useTheNodeBinding(); }
 * ```
 * @public
 */
export class WorkersRuntimeError extends Error {
  /**
   * @summary The name of the error class: `'WorkersRuntimeError'`.
   */
  override readonly name = 'WorkersRuntimeError';

  /**
   * @summary Creates the error.
   */
  constructor() {
    super('WebSocketPair does not exist: run @webkrnl/server-workers on Cloudflare Workers.');
  }
}
