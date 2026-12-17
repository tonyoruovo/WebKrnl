/**
 * @fileoverview
 * @summary The sign-out signal: tells a unit when to wipe the data of the signed-in user.
 * @description
 * Every subsystem wipes the user data that it keeps when the user signs out,
 * or when another user signs in (docs/ARCHITECTURE.md §5.1). Auth only
 * announces. Its broadcast has Window scope, which a Tab-scoped unit cannot
 * subscribe to, so units watch the state of Auth instead. This helper does
 * that once for every unit.
 *
 * ```text
 *   Auth state   AUTHENTICATED (u1) --> UNAUTHENTICATED       --> listener('sign-out')
 *                AUTHENTICATED (u1) --> AUTHENTICATED (u2)    --> listener('user-changed')
 *                EXPIRED (u1)       --> AUTHENTICATED (u2)    --> listener('user-changed')
 *                a refresh of u1, a restore at start, Auth stopping --> nothing
 *   ```
 *
 * The unit must declare `{ target: 'auth', kind: 'optional' }` in `requires`.
 *
 * @example
 * Wiping a cache
 * ```ts
 * init(ctx) {
 *   return watchSignOut(ctx, () => cache.clear());
 * }
 * ```
 *
 * @author MathAid
 */
