/**
 * @fileoverview
 * @summary The types of `@webkrnl/security`.
 * @author MathAid
 */

import type { IControlInterface, IRetryOptions, IUnitDefinition, IView } from '@webkrnl/core';

import type { AUTH_STATUSES, AUTH_CHANGE_REASONS, AUTH_PERSIST_MODES } from './auth.const';

/**
 * @summary The parts of the Network that Auth uses. It does not import the package.
 * @internal
 */
export interface INetworkLike extends IControlInterface {
  readonly commands: IAuthNetwork['commands'] & {
    intercept(interceptor: {
      request?(r: { id: string; url: string; headers: Readonly<Record<string, string>> }): {
        id: string;
        url: string;
        headers: Readonly<Record<string, string>>;
      };
      response?(
        response: { status: number },
        request: { id: string; headers: Readonly<Record<string, string>> },
      ): 'retry' | void | Promise<'retry' | void>;
    }): () => void;
  };
}

/**
 * @summary The part of a Storage collection that Auth uses.
 * @internal
 */
export interface ISessionStore {
  get(key: string): Promise<IAuthSession | undefined>;
  set(key: string, value: IAuthSession): Promise<void>;
  delete(key: string): Promise<void>;
}

/**
 * @summary The part of Storage that Auth uses.
 * @internal
 */
export interface IStorageLike extends IControlInterface {
  readonly commands: {
    collection(definition: { name: string; encrypt?: boolean }): ISessionStore;
  };
}

/**
 * @summary The signed-in user.
 * @example
 * Example 1: A user
 * ```ts
 * const user: IAuthUser = { id: 'u1', name: 'Ada', roles: ['USER'], permissions: ['orders:read'], level: 10 };
 * ```
 * @example
 * Example 2: An administrator
 * ```ts
 * const admin: IAuthUser = { id: 'u2', roles: ['ADMIN'], permissions: ['*'], level: 100 };
 * ```
 * @public
 */
export interface IAuthUser {
  /**
   * @summary The id of the user.
   */
  readonly id: string;
  /**
   * @summary The display name.
   */
  readonly name?: string;
  /**
   * @summary The roles, for example `USER` or `ADMIN`.
   */
  readonly roles: readonly string[];
  /**
   * @summary The permissions. `*` grants every permission.
   */
  readonly permissions: readonly string[];
  /**
   * @summary The auth level, from 0 (guest) to 100 (administrator).
   */
  readonly level: number;
}

/**
 * @summary A session: the user and the tokens.
 * @description It never goes into the unit state, which every unit can read.
 * @example
 * Example 1: What a login handler returns
 * ```ts
 * // { user: { id: 'u1', roles: ['USER'], permissions: [], level: 10 }, accessToken: 'eyJ…', refreshToken: 'r1', accessExpiresAt: 1700000900000 }
 * ```
 * @example
 * Example 2: A session without expiry
 * ```ts
 * // { user, accessToken: 'opaque', refreshToken: null, accessExpiresAt: null }
 * ```
 * @public
 */
export interface IAuthSession {
  /**
   * @summary The user.
   */
  readonly user: IAuthUser;
  /**
   * @summary The access token.
   */
  readonly accessToken: string;
  /**
   * @summary The refresh token, or `null`.
   */
  readonly refreshToken: string | null;
  /**
   * @summary When the access token expires, in Unix milliseconds, or `null` for never.
   */
  readonly accessExpiresAt: number | null;
}

/**
 * @summary A temporary grant of more permissions.
 * @public
 */
export interface IElevation {
  /**
   * @summary The token that proves the elevation to the server.
   */
  readonly token: string;
  /**
   * @summary The permissions that it grants.
   */
  readonly permissions: readonly string[];
  /**
   * @summary When it expires, in Unix milliseconds.
   */
  readonly expiresAt: number;
  /**
   * @summary Why it was asked for.
   */
  readonly reason: string;
}

/**
 * @summary The part of the Network control that Auth gives to handlers.
 * @description Auth does not import `@webkrnl/transport`. Requests made through
 * it skip the token refresh of Auth, so a refresh handler cannot loop.
 * @public
 */
export interface IAuthNetwork {
  /**
   * @summary The commands of the Network.
   */
  readonly commands: {
    /**
     * @summary Sends a request through the Network.
     * @example
     * A login request
     * ```ts
     * await network.commands.request({ url: '/auth/login', method: 'POST', body: credentials });
     * ```
     * @param config The request.
     * @returns The response of the Network.
     */
    request<T = unknown>(config: {
      url: string;
      method?: string;
      body?: unknown;
      headers?: Record<string, string>;
    }): Promise<{ readonly status: number; readonly data: T }>;
    /**
     * @summary Sends a `POST` request through the Network.
     * @example
     * A refresh request
     * ```ts
     * await network.commands.post('/auth/refresh', { token });
     * ```
     * @param {string} url The URL.
     * @param {unknown} body The body.
     * @returns The response of the Network.
     */
    post<T = unknown>(
      url: string,
      body: unknown,
    ): Promise<{ readonly status: number; readonly data: T }>;
  };
}

/**
 * @summary What a handler gets to talk to the server.
 * @example
 * Example 1: With Network
 * ```ts
 * login: async (credentials, { network }) => (await network!.commands.post<IAuthSession>('/auth/login', credentials)).data
 * ```
 * @example
 * Example 2: Without Network
 * ```ts
 * login: async (credentials, { fetch }) => (await fetch('/auth/login', { method: 'POST', body: JSON.stringify(credentials) })).json()
 * ```
 * @public
 */
export interface IAuthTools {
  /**
   * @summary The Network, when it runs.
   */
  readonly network: IAuthNetwork | null;
  /**
   * @summary The `fetch` function.
   */
  readonly fetch: typeof fetch;
}

/**
 * @summary The functions that talk to the server of the app.
 * @description Auth does not know the shape of the credentials, so MFA,
 * OAuth and passkeys stay in these handlers.
 * @example
 * Example 1: Login and refresh
 * ```ts
 * const handlers: IAuthHandlers<Credentials> = { login: loginWithPassword, refresh: refreshTokens };
 * ```
 * @example
 * Example 2: With logout and elevation
 * ```ts
 * const handlers: IAuthHandlers<Credentials> = { login, refresh, logout: revoke, elevate: askForPin };
 * ```
 * @template C The type of the credentials.
 * @public
 */
export interface IAuthHandlers<C> {
  /**
   * @summary Signs the user in.
   * @example
   * Password login
   * ```ts
   * login: async (c, { network }) => (await network!.commands.post<IAuthSession>('/auth/login', c)).data
   * ```
   * @param {C} credentials The credentials.
   * @param {IAuthTools} tools The Network and `fetch`.
   * @returns {Promise<IAuthSession>} The new session.
   */
  login(credentials: C, tools: IAuthTools): Promise<IAuthSession>;
  /**
   * @summary Gets new tokens. It can return a new user too.
   * @example
   * A refresh
   * ```ts
   * refresh: async (s, { network }) => (await network!.commands.post<IAuthSession>('/auth/refresh', { token: s.refreshToken })).data
   * ```
   * @param {IAuthSession} session The current session.
   * @param {IAuthTools} tools The Network and `fetch`.
   * @returns {Promise<Omit<IAuthSession, 'user'> & { user?: IAuthUser }>} The new tokens.
   */
  refresh(
    session: IAuthSession,
    tools: IAuthTools,
  ): Promise<Omit<IAuthSession, 'user'> & { readonly user?: IAuthUser }>;
  /**
   * @summary Tells the server that the user signs out.
   * @example
   * Revoking the refresh token
   * ```ts
   * logout: async (s, { network }) => void (await network!.commands.post('/auth/logout', { token: s.refreshToken }))
   * ```
   * @param {IAuthSession} session The session.
   * @param {IAuthTools} tools The Network and `fetch`.
   * @returns {Promise<void>} Resolves when the server knows.
   */
  logout?(session: IAuthSession, tools: IAuthTools): Promise<void>;
  /**
   * @summary Asks the server for more permissions for a short time.
   * @example
   * Asking with a PIN
   * ```ts
   * elevate: async (request, session, { network }) => (await network!.commands.post<IElevation>('/auth/elevate', request)).data
   * ```
   * @param request The permissions, the duration and the reason.
   * @param {IAuthSession} session The session.
   * @param {IAuthTools} tools The Network and `fetch`.
   * @returns {Promise<IElevation>} The elevation.
   */
  elevate?(
    request: {
      readonly permissions: readonly string[];
      readonly durationMs: number;
      readonly reason: string;
    },
    session: IAuthSession,
    tools: IAuthTools,
  ): Promise<IElevation>;
  /**
   * @summary Asks the server for a session for this origin, with the session cookie on the apex domain.
   * @description Auth calls it at start when no session is stored, and when
   * another tab announces a sign-in that this tab cannot load from Storage
   * (a tab on another subdomain). The cookie must be `HttpOnly; Secure;
   * SameSite=Lax` with `Domain` set to the apex. Tokens never travel
   * between tabs (docs/ARCHITECTURE.md §19.2).
   * @example
   * A restore endpoint
   * ```ts
   * restore: async ({ network }) => {
   *   const response = await network!.commands.request<IAuthSession>({ url: '/auth/restore', method: 'POST', allowErrorStatus: true });
   *   return response.status === 200 ? response.data : null;
   * }
   * ```
   * @param {IAuthTools} tools The Network and `fetch`.
   * @returns {Promise<IAuthSession | null>} A session, or `null` when the server has no session.
   */
  restore?(tools: IAuthTools): Promise<IAuthSession | null>;
}

/**
 * @summary The status of Auth.
 * @public
 */
export type TAuthStatus = (typeof AUTH_STATUSES)[number];

/**
 * @summary The state of Auth. It has no tokens.
 * @example
 * Example 1: Signed in
 * ```ts
 * // { status: 'AUTHENTICATED', user: { id: 'u1', ... }, expiresAt: 1700000900000, elevations: [], failedAttempts: 0, lockedUntil: null, persistent: true }
 * ```
 * @example
 * Example 2: Locked out
 * ```ts
 * // { status: 'UNAUTHENTICATED', user: null, failedAttempts: 5, lockedUntil: 1700000300000, ... }
 * ```
 * @public
 */
export interface IAuthData {
  /**
   * @summary The status.
   */
  status: TAuthStatus;
  /**
   * @summary The user, or `null`.
   */
  user: IAuthUser | null;
  /**
   * @summary When the access token expires, in Unix milliseconds, or `null`.
   */
  expiresAt: number | null;
  /**
   * @summary The active elevations, without their tokens.
   */
  elevations: Array<Omit<IElevation, 'token'>>;
  /**
   * @summary The failed logins in a row.
   */
  failedAttempts: number;
  /**
   * @summary When login is allowed again, in Unix milliseconds, or `null`.
   */
  lockedUntil: number | null;
  /**
   * @summary Tells if the session is kept in Storage, so it survives a reload.
   */
  persistent: boolean;
}

/**
 * @summary Why the session changed.
 * @public
 */
export type TAuthChangeReason = (typeof AUTH_CHANGE_REASONS)[number];

/**
 * @summary The payload of the Window broadcast `auth:changed`. It has no tokens.
 * @example
 * Example 1: A login in another tab
 * ```ts
 * // { status: 'AUTHENTICATED', userId: 'u1', reason: 'login' }
 * ```
 * @example
 * Example 2: A logout
 * ```ts
 * // { status: 'UNAUTHENTICATED', userId: null, reason: 'logout' }
 * ```
 * @public
 */
export interface IAuthChanged {
  /**
   * @summary The new status.
   */
  readonly status: TAuthStatus;
  /**
   * @summary The id of the user, or `null`.
   */
  readonly userId: string | null;
  /**
   * @summary What happened.
   */
  readonly reason: TAuthChangeReason;
}

/**
 * @summary What `check` asks for. Every part must pass.
 * @example
 * Example 1: A permission and a level
 * ```ts
 * auth.commands.check({ permissions: ['orders:refund'], level: 50 });
 * ```
 * @example
 * Example 2: A role
 * ```ts
 * auth.commands.check({ roles: ['ADMIN'] });
 * ```
 * @public
 */
export interface IAccessRequirement {
  /**
   * @summary Permissions that the user must have, all of them.
   */
  readonly permissions?: readonly string[];
  /**
   * @summary Roles of which the user must have one.
   */
  readonly roles?: readonly string[];
  /**
   * @summary The lowest auth level.
   */
  readonly level?: number;
}

/**
 * @summary How the session is kept across reloads: encrypted by Crypto, or as plain text.
 * @public
 */
export type TAuthPersist = (typeof AUTH_PERSIST_MODES)[number];

/**
 * @summary Options of {@linkcode createAuth}.
 * @example
 * Example 1: An app
 * ```ts
 * createAuth({ handlers, protectedOrigins: ['https://api.shop.example'] });
 * ```
 * @example
 * Example 2: A strict lockout
 * ```ts
 * createAuth({ handlers, lockout: { maxAttempts: 3, durationMs: 15 * 60_000 } });
 * ```
 * @template C The type of the credentials.
 * @public
 */
export interface IAuthOptions<C> {
  /**
   * @summary The functions that talk to the server.
   */
  readonly handlers: IAuthHandlers<C>;
  /**
   * @summary The origins that get the access token. The default is the origin of the page.
   */
  readonly protectedOrigins?: readonly string[];
  /**
   * @summary How long before expiry Auth refreshes the access token, in milliseconds. The default is 60 000.
   */
  readonly refreshBeforeMs?: number;
  /**
   * @summary The retries of a failed refresh (CC-09).
   * @description The defaults are 3 retries, a first wait of 500 milliseconds
   * and the `exponential-jitter` strategy. A 4xx answer stops the retries at once.
   */
  readonly retry?: IRetryOptions;
  /**
   * @summary The retries of a failed refresh. The default is 3.
   * @deprecated Use `retry: { retries }` (CC-09). When both are set, `retry.retries` wins. A later release removes it.
   */
  readonly refreshRetries?: number;
  /**
   * @summary The login lockout, or `false` to turn it off.
   */
  readonly lockout?:
    | {
        /**
         * @summary The failed logins in a row that lock login. The default is 5.
         */
        readonly maxAttempts?: number;
        /**
         * @summary How long login stays locked, in milliseconds. The default is 300 000.
         */
        readonly durationMs?: number;
      }
    | false;
  /**
   * @summary Calls the restore handler at start when no session is stored. The default is `true`.
   */
  readonly restoreOnStart?: boolean;
  /**
   * @summary How the session is kept in Storage: `encrypted` (the default), `plain`, or `false` for memory only.
   */
  readonly persist?: TAuthPersist | false;
  /**
   * @summary The `fetch` function for handlers. The default is the global `fetch`.
   */
  readonly fetch?: typeof fetch;
  /**
   * @summary The clock, in Unix milliseconds. The default is the clock of the kernel (`ctx.now()`).
   * @deprecated Give `now` to the kernel (`IKernelOptions.now`). The unit reads it with `ctx.now()`. This option still wins when it is set. A later release removes it (CC-09).
   */
  readonly now?: () => number;
  /**
   * @summary Extra features of the subsystem (ARCHITECTURE §24.5).
   * @description A feature brings its own state, processors and features. It
   * cannot replace a built-in feature (`FeatureConflictError`). To switch a
   * built-in feature off, use the kernel option `disabled`.
   */
  readonly features?: readonly IUnitDefinition[];
}

/**
 * @summary The control interface of Auth.
 * @template C The type of the credentials.
 * @public
 */
export interface IAuthControl<C = unknown> {
  /**
   * @summary The commands.
   */
  readonly commands: {
    /**
     * @summary Signs the user in with the login handler.
     * @example
     * Signing in
     * ```ts
     * const user = await commands.login({ email, password });
     * ```
     * @param {C} credentials The credentials.
     * @returns {Promise<IAuthUser>} The user.
     * @throws {AuthLockedError} When too many logins failed.
     * @throws {Error} What the login handler throws.
     */
    login(credentials: C): Promise<IAuthUser>;
    /**
     * @summary Signs the user out in every tab of the site.
     * @example
     * Signing out
     * ```ts
     * await commands.logout();
     * ```
     * @returns {Promise<void>} Resolves when the session is gone.
     */
    logout(): Promise<void>;
    /**
     * @summary Asks the server for a session with the restore handler (the cookie on the apex domain).
     * @description Auth calls it by itself at start and after a sign-in in
     * another tab. Call it after the server set the cookie in another way,
     * for example after an OAuth redirect.
     * @example
     * After an OAuth redirect
     * ```ts
     * if (await commands.restore()) router.push('/home');
     * ```
     * @returns {Promise<boolean>} `true` when a user is signed in afterwards.
     */
    restore(): Promise<boolean>;
    /**
     * @summary Refreshes the access token now.
     * @example
     * Before a long upload
     * ```ts
     * await commands.refresh();
     * ```
     * @returns {Promise<boolean>} `true` when the refresh worked.
     */
    refresh(): Promise<boolean>;
    /**
     * @summary Returns the access token, or `null` when no user is signed in.
     * @description Realtime and handlers of other subsystems use it. Never put it in state or logs.
     * @example
     * For a socket URL
     * ```ts
     * const token = commands.accessToken();
     * ```
     * @returns {string | null} The token.
     */
    accessToken(): string | null;
    /**
     * @summary Tells if the user has a permission, also through an active elevation.
     * @example
     * Showing a button
     * ```ts
     * if (commands.hasPermission('orders:refund')) showRefund();
     * ```
     * @param {string} permission The permission.
     * @returns {boolean} `true` when the user has it.
     */
    hasPermission(permission: string): boolean;
    /**
     * @summary Tells if the user has a role.
     * @example
     * An admin menu
     * ```ts
     * commands.hasRole('ADMIN');
     * ```
     * @param {string} role The role.
     * @returns {boolean} `true` when the user has it.
     */
    hasRole(role: string): boolean;
    /**
     * @summary Tells if the user meets a requirement: all permissions, one of the roles, and the level.
     * @example
     * A route guard
     * ```ts
     * if (!commands.check({ roles: ['ADMIN'], level: 50 })) redirect('/');
     * ```
     * @param {IAccessRequirement} requirement The requirement.
     * @returns {boolean} `true` when every part passes. Without a user, `false`.
     */
    check(requirement: IAccessRequirement): boolean;
    /**
     * @summary Asks for more permissions for a short time, with the elevate handler.
     * @example
     * Before a refund
     * ```ts
     * await commands.elevate(['orders:refund'], 5 * 60_000, 'Refund for order 42');
     * ```
     * @param {readonly string[]} permissions The permissions.
     * @param {number} durationMs How long, in milliseconds.
     * @param {string} reason Why.
     * @returns {Promise<Omit<IElevation, 'token'>>} The elevation, without its token.
     * @throws {AuthNotSignedInError} When no user is signed in.
     * @throws {AuthElevationUnavailableError} When the app gave no elevate handler.
     */
    elevate(
      permissions: readonly string[],
      durationMs: number,
      reason: string,
    ): Promise<Omit<IElevation, 'token'>>;
    /**
     * @summary Returns the token of an active elevation that grants a permission, or `null`.
     * @example
     * Proving the elevation
     * ```ts
     * headers['x-elevation'] = commands.elevationToken('orders:refund') ?? '';
     * ```
     * @param {string} permission The permission.
     * @returns {string | null} The token.
     */
    elevationToken(permission: string): string | null;
  };
  /**
   * @summary The views.
   */
  readonly views: {
    /**
     * @summary The state of Auth. It has no tokens.
     */
    readonly state: IView<IAuthData>;
  };
}
