/**
 * @fileoverview
 * @summary The Auth subsystem: sessions, token refresh, permissions, elevations and status in every tab of the site.
 *
 * @description
 * `createAuth` gives the subsystem `auth` (featurized, Window scope). The app
 * gives handlers that talk to its server. Network is optional, and Storage
 * is late-bound (docs/ARCHITECTURE.md §19.2).
 *
 * ```text
 *   login(credentials) --> handlers.login --> session (memory; encrypted Storage collection 'auth.session')
 *                                         --> refresh timer (refreshBeforeMs before expiry)
 *                                         --> 'auth:changed' to every tab (status, user id; never a token)
 *   Network interceptor  token --> requests to protectedOrigins only
 *                        401   --> refresh (one at a time, Web Lock across tabs) --> send again
 *   another tab: 'auth:changed' --> load the session from Storage, or sign out
 *   ```
 *
 * @example
 * Signing in
 * ```ts
 * const kernel = new Kernel([createNetwork(), createAuth({ handlers })]);
 * await kernel.start();
 * await kernel.unit<IAuthControl<Credentials>>(AUTH_ID).control!.commands.login({ email, password });
 * ```
 *
 * @author MathAid
 */

import {
  computeBackoff,
  defineSubsystem,
  type ISubsystemDefinition,
  type IUnitContext,
  after,
  sleep,
  withFeatures,
} from '@webkrnl/core';
import { UNIT_STATUS, DEPENDENCY_KIND, IMPORTANCE, SCOPE, SUBSYSTEM_KIND } from '@webkrnl/core';

import {
  SKIP,
  AUTH_CHANGED,
  AUTH_ID,
  SESSION_COLLECTION,
  NETWORK_ID,
  STORAGE_ID,
  WINDOW_TRANSPORT_ID,
  REFRESH_LOCK_NAME,
  DEFAULT_REFRESH_RETRIES,
  DEFAULT_REFRESH_RETRY_BASE_MS,
  DEFAULT_REFRESH_RETRY_STRATEGY,
  AUTH_STATUS,
  SESSION_KEY,
} from './auth.const';
import { AuthElevationUnavailableError, AuthLockedError, AuthNotSignedInError } from './auth.error';
import { defaultFetch, withLock, pageOrigin } from './auth.io';
import type {
  IAuthOptions,
  IAuthData,
  IAuthControl,
  IAuthSession,
  IElevation,
  ISessionStore,
  INetworkLike,
  IAuthTools,
  IAuthChanged,
  IStorageLike,
  IAccessRequirement,
  IAuthUser,
} from './auth.types';

function statusOf(error: unknown): number | null {
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === 'number' ? status : null;
}

/**
 * @summary Makes the Auth subsystem.
 *
 * @example
 * Example 1: An app
 * ```ts
 * createAuth({ handlers: { login, refresh, logout }, protectedOrigins: ['https://api.shop.example'] });
 * ```
 *
 * @example
 * Example 2: Memory only, for tests
 * ```ts
 * createAuth({ handlers, persist: false, lockout: false });
 * ```
 *
 * @param {IAuthOptions<C>} options The handlers, origins, refresh timing, lockout and persistence.
 * @returns {ISubsystemDefinition<IAuthData, IAuthControl<C>>} The definition, for the kernel.
 * @template C The type of the credentials.
 * @public
 */
export function createAuth<C = unknown>(
  options: IAuthOptions<C>,
): ISubsystemDefinition<IAuthData, IAuthControl<C>, keyof IAuthData, typeof AUTH_ID> {
  // The `now` option wins. Otherwise `init` binds the clock of the kernel (CC-09).
  let now: () => number = options.now ?? Date.now;
  const handlers = options.handlers;
  const refreshBeforeMs = options.refreshBeforeMs ?? 60_000;
  const lockout =
    options.lockout === false
      ? null
      : {
          maxAttempts: options.lockout?.maxAttempts ?? 5,
          durationMs: options.lockout?.durationMs ?? 300_000,
        };
  const persist = options.persist ?? 'encrypted';
  const restoreOnStart = options.restoreOnStart ?? true;
  const origins = new Set(
    options.protectedOrigins ??
      [pageOrigin()].filter((origin): origin is string => origin !== null),
  );

  let session: IAuthSession | null = null;
  let elevations: IElevation[] = [];
  let store: ISessionStore | null = null;
  let network: INetworkLike | null = null;
  let refreshing: Promise<boolean> | null = null;
  let restoring: Promise<boolean> | null = null;
  // Grows with each sign-out, so a restore that started before it is dropped.
  let signOuts = 0;
  let started = false;
  let cancelTimer: (() => void) | undefined;
  let context: IUnitContext<IAuthData> | null = null;
  const skip = new Set<string>();

  const tools = (): IAuthTools => ({
    network: network
      ? {
          commands: {
            request: (config) =>
              network!.commands.request({ ...config, headers: { ...config.headers, [SKIP]: '1' } }),
            post: (url, body) =>
              network!.commands.request({ url, method: 'POST', body, headers: { [SKIP]: '1' } }),
          },
        }
      : null,
    fetch: options.fetch ?? defaultFetch,
  });

  const announce = (reason: IAuthChanged['reason']) => {
    const ctx = context;
    if (!ctx) return;
    const payload: IAuthChanged = {
      status: ctx.state.get().status,
      userId: session?.user.id ?? null,
      reason,
    };
    ctx.port
      .send({ eventId: AUTH_CHANGED, payload, importance: IMPORTANCE.HIGH })
      .catch((error: unknown) => ctx.report(error));
  };

  const activeElevations = () => {
    const t = now();
    if (elevations.some((e) => e.expiresAt <= t)) {
      elevations = elevations.filter((e) => e.expiresAt > t);
      context?.state.update(
        (s) => void (s.elevations = elevations.map(({ token: _token, ...rest }) => rest)),
      );
    }
    return elevations;
  };

  function schedule() {
    cancelTimer?.();
    cancelTimer = undefined;
    if (!session?.refreshToken || session.accessExpiresAt === null) return;
    const wait = Math.max(0, session.accessExpiresAt - refreshBeforeMs - now());
    cancelTimer = after(wait, () => void refreshNow(), { unref: true });
  }

  /** Adopts a session: memory, state and the refresh timer. Nothing is stored or broadcast. */
  function adopt(next: IAuthSession | null) {
    session = next;
    if (!next) {
      cancelTimer?.();
      elevations = [];
    } else {
      schedule();
    }
    context?.state.update((s) => {
      s.status = next ? AUTH_STATUS.AUTHENTICATED : AUTH_STATUS.UNAUTHENTICATED;
      s.user = next
        ? { ...next.user, roles: [...next.user.roles], permissions: [...next.user.permissions] }
        : null;
      s.expiresAt = next?.accessExpiresAt ?? null;
      if (!next) s.elevations = [];
    });
  }

  async function save(next: IAuthSession | null) {
    if (!store) return;
    try {
      if (next) await store.set(SESSION_KEY, next);
      else await store.delete(SESSION_KEY);
    } catch (error) {
      context?.report(error);
    }
  }

  /** Asks the server for a session with the restore handler. One restore runs at a time. */
  function restoreNow(): Promise<boolean> {
    if (session) return Promise.resolve(true);
    const restore = handlers.restore;
    if (!restore) return Promise.resolve(false);
    restoring ??= (async () => {
      const ctx = context;
      const started = signOuts;
      const before = ctx?.state.get().status;
      if (before === AUTH_STATUS.UNAUTHENTICATED)
        ctx?.state.update((s) => void (s.status = AUTH_STATUS.AUTHENTICATING));
      try {
        const restored = await restore(tools());
        if (session) return true; // a login or a stored session came first
        if (signOuts !== started) return false; // a sign-out came while the server answered
        // Another tab of this origin may have stored a session meanwhile: one origin shares one session.
        const stored = await store?.get(SESSION_KEY).catch(() => undefined);
        if (session) return true;
        if (signOuts !== started) return false;
        if (stored) {
          adopt(stored);
          return true;
        }
        if (!restored) {
          ctx?.state.update((s) => void (s.status = before ?? AUTH_STATUS.UNAUTHENTICATED));
          return false;
        }
        adopt(restored);
        await save(restored);
        announce('restore');
        return true;
      } catch (error) {
        // A failed restore is not a failed login: no lockout count.
        ctx?.report(error);
        if (!session)
          ctx?.state.update((s) => void (s.status = before ?? AUTH_STATUS.UNAUTHENTICATED));
        return false;
      }
    })().finally(() => {
      restoring = null;
    });
    return restoring;
  }

  function refreshNow(): Promise<boolean> {
    if (!session?.refreshToken) return Promise.resolve(false);
    refreshing ??= (async () => {
      const work = async () => {
        // Another tab may have refreshed already: rotating refresh tokens allow one refresh.
        const stored = await store?.get(SESSION_KEY).catch(() => undefined);
        if (
          stored &&
          session &&
          stored.user.id === session.user.id &&
          (stored.accessExpiresAt ?? 0) > (session.accessExpiresAt ?? 0)
        ) {
          adopt(stored);
          return true;
        }
        const current = session;
        if (!current) return false;
        const retries = options.retry?.retries ?? options.refreshRetries ?? DEFAULT_REFRESH_RETRIES;
        for (let attempt = 0; ; attempt++) {
          try {
            const tokens = await handlers.refresh(current, tools());
            const next: IAuthSession = {
              user: tokens.user ?? current.user,
              accessToken: tokens.accessToken,
              refreshToken: tokens.refreshToken,
              accessExpiresAt: tokens.accessExpiresAt,
            };
            adopt(next);
            await save(next);
            announce('refresh');
            return true;
          } catch (error) {
            const status = statusOf(error);
            const definitive = status !== null && status >= 400 && status < 500;
            if (definitive || attempt >= retries) {
              context?.report(error);
              context?.state.update((s) => void (s.status = AUTH_STATUS.EXPIRED));
              announce('expired');
              return false;
            }
            await sleep(
              computeBackoff({
                base: options.retry?.baseMs ?? DEFAULT_REFRESH_RETRY_BASE_MS,
                attempts: attempt,
                strategy: options.retry?.strategy ?? DEFAULT_REFRESH_RETRY_STRATEGY,
              }),
            );
          }
        }
      };
      return withLock(REFRESH_LOCK_NAME, work);
    })().finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  const readable = { readable: true } as const;
  return withFeatures(
    defineSubsystem({
      id: AUTH_ID,
      scope: SCOPE.WINDOW,
      kind: SUBSYSTEM_KIND.FEATURIZED,
      requires: [
        { target: NETWORK_ID, kind: DEPENDENCY_KIND.OPTIONAL },
        { target: STORAGE_ID, kind: DEPENDENCY_KIND.OPTIONAL },
        { target: WINDOW_TRANSPORT_ID, kind: DEPENDENCY_KIND.OPTIONAL },
      ],
      subscribes: [AUTH_CHANGED],
      state: {
        initial: {
          status: AUTH_STATUS.UNAUTHENTICATED,
          user: null,
          expiresAt: null,
          elevations: [],
          failedAttempts: 0,
          lockedUntil: null,
          persistent: false,
        } as IAuthData,
        policy: {
          status: readable,
          user: readable,
          expiresAt: readable,
          elevations: readable,
          failedAttempts: readable,
          lockedUntil: readable,
          persistent: readable,
        },
      },

      init(ctx) {
        now = options.now ?? (() => ctx.now());
        context = ctx;
        // Storage is in the kernel and can still start: wait for it before a restore at start,
        // so a stored session of this origin wins over a new one from the server.
        const storageComing = () => {
          const status = ctx.statuses.getSnapshot()[STORAGE_ID]?.status;
          return (
            persist !== false &&
            status !== undefined &&
            status !== UNIT_STATUS.FAILED &&
            status !== UNIT_STATUS.DISABLED &&
            status !== UNIT_STATUS.DESTROYED
          );
        };
        const stopWaiting = ctx.statuses.subscribe(() => {
          if (started || session || store || !restoreOnStart || storageComing()) return;
          started = true; // Storage will not come: restore now, one time.
          void restoreNow();
        });
        const stopStorage = ctx.watch<IStorageLike>(STORAGE_ID, (storage) => {
          store =
            storage && persist !== false
              ? storage.commands.collection({
                  name: SESSION_COLLECTION,
                  encrypt: persist === 'encrypted',
                })
              : null;
          ctx.state.update((s) => void (s.persistent = store !== null));
          // The start: load the stored session (or restore) one time, not after each restart of Storage.
          if (session || started) return;
          if (store) started = true;
          const at = signOuts;
          if (!store) {
            if (restoreOnStart && !storageComing()) {
              started = true;
              void restoreNow();
            }
            return;
          }
          // A reload: take the stored session back, else ask the server.
          void store
            .get(SESSION_KEY)
            .then(async (stored) => {
              if (session || signOuts !== at) return;
              if (!stored) {
                if (restoreOnStart) await restoreNow();
                return;
              }
              adopt(stored);
              if (stored.accessExpiresAt !== null && stored.accessExpiresAt <= now())
                await refreshNow();
            })
            .catch((error: unknown) => ctx.report(error));
        });
        let stopInterceptor: (() => void) | undefined;
        const stopNetwork = ctx.watch<INetworkLike>(NETWORK_ID, (control) => {
          stopInterceptor?.();
          stopInterceptor = undefined;
          network = control ?? null;
          if (!control) return;
          stopInterceptor = control.commands.intercept({
            request(request) {
              if (request.headers[SKIP] !== undefined) {
                const { [SKIP]: _mark, ...headers } = request.headers;
                skip.add(request.id);
                return { ...request, headers };
              }
              if (!session || !origins.has(new URL(request.url).origin)) return request;
              return {
                ...request,
                headers: { ...request.headers, authorization: `Bearer ${session.accessToken}` },
              };
            },
            async response(response, request) {
              if (skip.delete(request.id)) return undefined;
              if (response.status !== 401 || !session) return undefined;
              const sent = request.headers.authorization;
              if (!sent?.startsWith('Bearer ')) return undefined;
              // The token changed while the request was out: send it again with the new one.
              if (sent !== `Bearer ${session.accessToken}`) return 'retry';
              return (await refreshNow()) ? 'retry' : undefined;
            },
          });
        });
        return () => {
          stopWaiting();
          stopStorage();
          stopNetwork();
          stopInterceptor?.();
          cancelTimer?.();
          // Sensitive data leaves memory with the unit.
          session = null;
          elevations = [];
          store = null;
          network = null;
          context = null;
          started = false;
        };
      },

      receive(packet, ctx) {
        const change = packet.take() as IAuthChanged;
        if (change.status === AUTH_STATUS.UNAUTHENTICATED) {
          signOuts++;
          if (session) {
            adopt(null);
            void save(null);
          }
          return;
        }
        if (change.status !== AUTH_STATUS.AUTHENTICATED) return;
        // Same origin: the session is in Storage. Another subdomain: ask the server (the apex cookie).
        const at = signOuts;
        void (store?.get(SESSION_KEY) ?? Promise.resolve(undefined))
          .then(async (stored) => {
            if (signOuts !== at) return; // a sign-out came while Storage answered
            if (stored && stored.accessToken !== session?.accessToken) adopt(stored);
            else if (!stored && !session) await restoreNow();
          })
          .catch((error: unknown) => ctx.report(error));
      },

      control: (ctx) => {
        const user = () => session?.user ?? null;
        const hasPermission = (permission: string) => {
          const current = user();
          if (!current) return false;
          if (current.permissions.includes('*') || current.permissions.includes(permission))
            return true;
          return activeElevations().some((e) => e.permissions.includes(permission));
        };
        const hasRole = (role: string) => user()?.roles.includes(role) ?? false;
        return {
          commands: {
            async login(credentials: C) {
              const lockedUntil = ctx.state.get().lockedUntil;
              if (lockedUntil !== null && lockedUntil > now())
                throw new AuthLockedError(lockedUntil);
              ctx.state.update((s) => void (s.status = AUTH_STATUS.AUTHENTICATING));
              try {
                const next = await handlers.login(credentials, tools());
                ctx.state.update((s) => {
                  s.failedAttempts = 0;
                  s.lockedUntil = null;
                });
                adopt(next);
                await save(next);
                announce('login');
                return next.user;
              } catch (error) {
                ctx.state.update((s) => {
                  s.status = session ? AUTH_STATUS.AUTHENTICATED : AUTH_STATUS.UNAUTHENTICATED;
                  s.failedAttempts++;
                  if (lockout && s.failedAttempts >= lockout.maxAttempts)
                    s.lockedUntil = now() + lockout.durationMs;
                });
                throw error;
              }
            },
            async logout() {
              signOuts++;
              const current = session;
              if (current && handlers.logout) {
                await handlers
                  .logout(current, tools())
                  .catch((error: unknown) => ctx.report(error));
              }
              adopt(null);
              await save(null);
              announce('logout');
            },
            refresh: () => refreshNow(),
            restore: () => restoreNow(),
            accessToken: () => session?.accessToken ?? null,
            hasPermission,
            hasRole,
            check(requirement: IAccessRequirement) {
              const current = user();
              if (!current) return false;
              if (requirement.level !== undefined && current.level < requirement.level)
                return false;
              if (requirement.roles?.length && !requirement.roles.some(hasRole)) return false;
              return (requirement.permissions ?? []).every(hasPermission);
            },
            async elevate(permissions: readonly string[], durationMs: number, reason: string) {
              const current = session;
              if (!current) throw new AuthNotSignedInError();
              if (!handlers.elevate) throw new AuthElevationUnavailableError();
              const elevation = await handlers.elevate(
                { permissions, durationMs, reason },
                current,
                tools(),
              );
              elevations = [...activeElevations(), elevation];
              const { token: _token, ...visible } = elevation;
              ctx.state.update((s) => void s.elevations.push(visible));
              return visible;
            },
            elevationToken: (permission: string) =>
              activeElevations().find((e) => e.permissions.includes(permission))?.token ?? null,
          },
          views: { state: ctx.state.readable },
        };
      },
    }),
    options.features,
  );
}

/**
 * @summary Tells if a user meets a requirement, without the subsystem. Elevations are not counted.
 * @example
 * In a server-rendered guard
 * ```ts
 * meetsRequirement(user, { roles: ['ADMIN'] });
 * ```
 * @param {IAuthUser | null} user The user.
 * @param {IAccessRequirement} requirement The requirement.
 * @returns {boolean} `true` when every part passes.
 * @public
 */
export function meetsRequirement(user: IAuthUser | null, requirement: IAccessRequirement): boolean {
  if (!user) return false;
  if (requirement.level !== undefined && user.level < requirement.level) return false;
  if (requirement.roles?.length && !requirement.roles.some((role) => user.roles.includes(role)))
    return false;
  const all = user.permissions.includes('*');
  return (requirement.permissions ?? []).every((p) => all || user.permissions.includes(p));
}
