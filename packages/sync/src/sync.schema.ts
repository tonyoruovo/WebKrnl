/**
 * @fileoverview
 * @summary The validators of `@webkrnl/sync`.
 * @author MathAid
 */

/**
 * @summary Tells if a push error is permanent: a `status` of 4xx, except 408, 425 and 429.
 * @example
 * Example 1: A validation error
 * ```ts
 * isPermanent({ status: 422 }); // true
 * ```
 * @example
 * Example 2: Offline
 * ```ts
 * isPermanent(new OfflineError('offline', 'r1')); // false
 * ```
 * @param {unknown} error The error.
 * @returns {boolean} `true` when sending the change again cannot work.
 * @public
 */
export function isPermanent(error: unknown): boolean {
  const status = (error as { status?: unknown } | null)?.status;
  return (
    typeof status === 'number' && status >= 400 && status < 500 && ![408, 425, 429].includes(status)
  );
}
