/**
 * @fileoverview
 * @summary The types of `@webkrnl/next`.
 * @author MathAid
 */

/**
 * @summary The route handlers of the HTTP fallback, for the App Router of Next.
 * @description Export them from `app/global/[...webkrnl]/route.ts` (the path of `httpPath`).
 * @example
 * Example 1: route.ts
 * ```ts
 * export const { GET, POST } = createNextHandlers(core);
 * ```
 * @example
 * Example 2: A call in a test
 * ```ts
 * const response = await handlers.GET(new Request('https://app.example/global/poll?channels=platform:global'));
 * ```
 * @public
 */
export interface INextHandlers {
  /**
   * @summary Answers `GET <httpPath>/poll`.
   * @param {Request} request The request.
   * @returns {Promise<Response>} The answer of the core, or `404`.
   */
  GET(request: Request): Promise<Response>;
  /**
   * @summary Answers `POST <httpPath>/publish`.
   * @param {Request} request The request.
   * @returns {Promise<Response>} The answer of the core, or `404`.
   */
  POST(request: Request): Promise<Response>;
}
