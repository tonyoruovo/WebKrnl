import type { ISerializedError } from './transport.types';

/**
 * @summary An error thrown on the other side of a port.
 *
 * @description
 * Rebuilt from a {@linkcode ISerializedError}: it keeps the remote `name`,
 * `message` and `stack`, so callers can still branch on `error.name`.
 *
 * @example
 * Example 1: Branching on the remote error's name
 * ```ts
 * try { await endpoint.request('parse', text); }
 * catch (error) { if (error instanceof RemoteError && error.name === 'SyntaxError') showParseError(); }
 * ```
 *
 * @example
 * Example 2: Logging the remote stack
 * ```ts
 * catch (error) { console.error((error as RemoteError).stack); }
 * ```
 *
 * @public
 */
export class RemoteError extends Error {
  /**
   * @summary The name of the error on the other side, for example `'TypeError'`.
   */
  override readonly name: string;

  /**
   * @summary Rebuilds an error that the other side sent.
   * @param {ISerializedError} serialized The error from the other side.
   */
  constructor(serialized: ISerializedError) {
    super(serialized.message);
    this.name = serialized.name;
    if (serialized.stack) this.stack = serialized.stack;
  }
}

/**
 * @summary Thrown when a request gets no reply in time.
 *
 * @example
 * Example 1: A bounded request
 * ```ts
 * await endpoint.request('ping', 1, { timeoutMs: 2_000 }); // RpcTimeoutError after 2 s of silence
 * ```
 *
 * @example
 * Example 2: Treating silence as unavailability
 * ```ts
 * catch (error) { if (error instanceof RpcTimeoutError) markUnavailable(); }
 * ```
 *
 * @public
 */
export class RpcTimeoutError extends Error {
  /**
   * @summary The name of the error class: `'RpcTimeoutError'`.
   */
  override readonly name = 'RpcTimeoutError';
}

/**
 * @summary Thrown for requests made on, or pending in, a closed endpoint.
 *
 * @example
 * Example 1: Closing rejects what is pending
 * ```ts
 * const pending = endpoint.request('slow');
 * endpoint.close();
 * await pending; // rejects with RpcClosedError
 * ```
 *
 * @example
 * Example 2: Requests after close
 * ```ts
 * await endpoint.request('x'); // rejects with RpcClosedError
 * ```
 *
 * @public
 */
export class RpcClosedError extends Error {
  /**
   * @summary The name of the error class: `'RpcClosedError'`.
   */
  override readonly name = 'RpcClosedError';
}

/**
 * @summary A request reached an endpoint or a transport that has no handler for it.
 * @description Register a handler with `handle` or `onEnvelope` before the other side sends. It extends `Error`, so code that catches an `Error` still works.
 * @example
 * Example 1
 * ```ts
 * await endpoint.request('unknown-op', data); // rejects with a RemoteError that wraps NoHandlerError
 * ```
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof NoHandlerError) registerTheHandler(); }
 * ```
 * @public
 */
export class NoHandlerError extends Error {
  /**
   * @summary The name of the error class: `'NoHandlerError'`.
   */
  override readonly name = 'NoHandlerError';

  /**
   * @summary Creates the error.
   * @param {string} message What went wrong, and what the caller can do.
   */
  constructor(message: string) {
    super(message);
  }
}
