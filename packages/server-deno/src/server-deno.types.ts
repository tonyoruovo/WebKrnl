/**
 * @fileoverview
 * @summary The types of `@webkrnl/server-deno`, with the few types of Deno that it uses.
 * @author MathAid
 */

/**
 * @summary Options for {@linkcode createDenoHandler}.
 * @example
 * Example 1: An application beside WebKrnl
 * ```ts
 * createDenoHandler(core, { fallback: (request) => app.fetch(request) });
 * ```
 * @example
 * Example 2: Report the errors of the sockets
 * ```ts
 * createDenoHandler(core, { onError: console.error });
 * ```
 * @public
 */
export interface IDenoHandlerOptions {
  /**
   * @summary Answers a request whose path is not of WebKrnl. The default answers `404`.
   */
  readonly fallback?: (request: Request) => Response | Promise<Response>;
  /**
   * @summary Gets the errors of the sockets.
   */
  readonly onError?: (error: unknown) => void;
}

/**
 * @summary The WebSocket of Deno, as the binding uses it.
 * @internal
 */
export interface IDenoWebSocket {
  onopen: ((event: unknown) => void) | null;
  onmessage: ((event: { readonly data: unknown }) => void) | null;
  onclose: ((event: unknown) => void) | null;
  onerror: ((event: unknown) => void) | null;
  send(data: string): void;
  close(code?: number, reason?: string): void;
}

/**
 * @summary The part of the `Deno` global that the binding uses.
 * @internal
 */
export interface IDenoRuntime {
  upgradeWebSocket(request: Request): { socket: IDenoWebSocket; response: Response };
}
