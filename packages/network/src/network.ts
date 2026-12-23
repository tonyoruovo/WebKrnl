/**
 * @fileoverview
 * @summary The Network subsystem: requests with timeouts, retries, deduplication, a cache, a circuit breaker and interceptors.
 *
 * @description
 * `createNetwork` gives the subsystem `network` (featurized, Tab scope, no
 * required dependency). It runs on the main thread (docs/ARCHITECTURE.md §19.1).
 *
 * ```text
 *   request(config)
 *     cache-only / cache-first (fresh) --> cache
 *     offline --> stale cache (network-first, cache-first) or OfflineError
 *     identical GET in flight --> share it
 *     wait for a slot (priority) --> breaker --> request interceptors --> fetch (timeout)
 *       network error / 408 425 429 5xx --> backoff (Retry-After) --> retry (idempotent or idempotencyKey)
 *       304 --> cached body
 *       response interceptors --> 'retry' sends it one more time
 *     2xx --> cache (GET, strategy not network-only) --> INetworkResponse
 *     other --> HttpError (or the response, with allowErrorStatus)
 *   ```
 *
 * @example
 * Starting the Network
 * ```ts
 * const kernel = new Kernel([createNetwork({ baseUrl: 'https://api.shop.example' })]);
 * await kernel.start();
 * const { commands } = kernel.unit<INetworkControl>(NETWORK_ID).control!;
 * const { data } = await commands.get('/me');
 * ```
 *
 * @author MathAid
 */

import {
  computeBackoff,
  defineSubsystem,
  watchSignOut,
  type ISubsystemDefinition,
  type IUnitContext,
  after,
  sleep,
  withFeatures,
} from '@webkrnl/core';
import { DEPENDENCY_KIND, IMPORTANCE, SCOPE, SUBSYSTEM_KIND } from '@webkrnl/core';

import { Breakers } from './breaker/breaker';
import { ResponseCache } from './cache/cache';
import {
  AUTH_ID,
  DEFAULT_RETRIES,
  DEFAULT_RETRY_BASE_MS,
  DEFAULT_RETRY_STRATEGY,
  GLOBAL_STATE_ID,
  NETWORK_ID,
  RANK,
  STORAGE_ID,
  HTTP_METHOD,
} from './network.const';
import {
  OfflineError,
  RequestAbortedError,
  CircuitOpenError,
  NetworkTimeoutError,
  NetworkError,
  HttpError,
} from './network.error';
import { browserOnline, defaultFetch, watchBrowserOnline, pageHref } from './network.io';
import { isRawBody, isRetryableStatus } from './network.schema';
import type {
  THttpMethod,
  INetworkOptions,
  INetworkData,
  INetworkControl,
  IInterceptor,
  INetworkResponse,
  ICacheEntry,
  IRequestConfig,
  IGlobalStateLike,
  IPreparedRequest,
  IStorageLike,
} from './network.types';

let idempotentMethods: ReadonlySet<THttpMethod> | undefined;

/**
 * @summary Returns the HTTP methods that are safe to retry.
 * @description Created on first use, then kept (C-06).
 * @returns {ReadonlySet<THttpMethod>} The value.
 */
function idempotent(): ReadonlySet<THttpMethod> {
  return (idempotentMethods ??= new Set([
    HTTP_METHOD.GET,
    HTTP_METHOD.HEAD,
    HTTP_METHOD.PUT,
    HTTP_METHOD.DELETE,
    HTTP_METHOD.OPTIONS,
  ]));
}

function lowerHeaders(headers: Readonly<Record<string, string>> | Headers | undefined) {
  const out: Record<string, string> = {};
  if (!headers) return out;
  if (headers instanceof Headers)
    headers.forEach((value, name) => (out[name.toLowerCase()] = value));
  else for (const [name, value] of Object.entries(headers)) out[name.toLowerCase()] = value;
  return out;
}

function retryAfterMs(header: string | undefined, now: number): number | null {
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(header);
  return Number.isNaN(date) ? null : Math.max(0, date - now);
}

/**
 * @summary Makes the Network subsystem.
 *
 * @example
 * Example 1: An app
 * ```ts
 * const kernel = new Kernel([createGlobalState(), createNetwork({ baseUrl: 'https://api.shop.example' })]);
 * ```
 *
 * @example
 * Example 2: A test with a fake server
 * ```ts
 * createNetwork({ fetch: async (url) => Response.json({ url: String(url) }), retry: { baseMs: 1 } });
 * ```
 *
 * @param {INetworkOptions} [options] The base URL, timeouts, retries, cache, breaker and `fetch`.
 * @returns {ISubsystemDefinition<INetworkData, INetworkControl>} The definition, for the kernel.
 * @public
 */
export function createNetwork(
  options: INetworkOptions = {},
): ISubsystemDefinition<INetworkData, INetworkControl, keyof INetworkData, typeof NETWORK_ID> {
  // The `now` option wins. Otherwise `init` binds the clock of the kernel (CC-09).
  let now: () => number = options.now ?? Date.now;
  let random: (() => number) | undefined = options.random;
  const base = options.baseUrl ?? pageHref() ?? 'http://localhost/';
  const maxConcurrent = options.maxConcurrent ?? 6;
  const cache = new ResponseCache(options.cacheEntries ?? 200);
  const breakers =
    options.breaker === false
      ? null
      : new Breakers(
          {
            threshold: options.breaker?.threshold ?? 5,
            cooldownMs: options.breaker?.cooldownMs ?? 30_000,
          },
          () => now(),
        );
  const interceptors = new Set<IInterceptor>();
  const controllers = new Map<string, AbortController>();
  const waiting: Array<{
    id: string;
    rank: number;
    resolve: () => void;
    reject: (error: unknown) => void;
  }> = [];
  const shared = new Map<string, Promise<INetworkResponse<unknown>>>();
  let active = 0;
  let counter = 0;
  let online = true;
  let context: IUnitContext<INetworkData> | null = null;

  const doFetch = (input: string, init: RequestInit) =>
    (options.fetch ?? defaultFetch)(input, init);
  const update = (change: (s: INetworkData) => void) => context?.state.update(change);
  const counts = () =>
    update((s) => {
      s.inFlight = active;
      s.waiting = waiting.length;
      s.breakers = breakers?.snapshot() ?? {};
    });

  function acquire(id: string, rank: number, signal: AbortSignal): Promise<void> {
    if (active < maxConcurrent) {
      active++;
      counts();
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const item = { id, rank, resolve, reject };
      const at = waiting.findIndex((w) => w.rank > rank);
      waiting.splice(at < 0 ? waiting.length : at, 0, item);
      counts();
      signal.addEventListener(
        'abort',
        () => {
          const index = waiting.indexOf(item);
          if (index < 0) return;
          waiting.splice(index, 1);
          counts();
          reject(signal.reason);
        },
        { once: true },
      );
    });
  }

  function release() {
    active--;
    const next = waiting.shift();
    if (next) {
      active++;
      next.resolve();
    }
    counts();
  }

  function fromEntry(
    id: string,
    url: string,
    entry: ICacheEntry,
    revalidated: boolean,
    attempts: number,
    started: number,
  ): INetworkResponse<unknown> {
    return {
      id,
      url,
      status: entry.status,
      ok: entry.status >= 200 && entry.status < 300,
      headers: entry.headers,
      data: entry.data,
      fromCache: true,
      revalidated,
      attempts,
      durationMs: now() - started,
    };
  }

  async function parse(
    response: Response,
    method: THttpMethod,
    config: IRequestConfig,
  ): Promise<unknown> {
    if (method === HTTP_METHOD.HEAD || response.status === 204 || response.status === 304)
      return null;
    switch (config.responseType ?? 'auto') {
      case 'json':
        return response.json();
      case 'text':
        return response.text();
      case 'blob':
        return response.blob();
      case 'arrayBuffer':
        return response.arrayBuffer();
      default: {
        const text = await response.text();
        const type = response.headers.get('content-type') ?? '';
        if (!type.includes('json') || text === '') return text === '' ? null : text;
        return JSON.parse(text) as unknown;
      }
    }
  }

  /**
   * @throws {OfflineError} When the platform is offline, and the cache cannot answer.
   */
  async function run<T>(config: IRequestConfig): Promise<INetworkResponse<T>> {
    const id = `req-${++counter}`;
    const method = config.method ?? HTTP_METHOD.GET;
    const target = new URL(config.url, base);
    for (const [name, value] of Object.entries(config.query ?? {})) {
      if (value !== undefined) target.searchParams.set(name, String(value));
    }
    const url = target.href;
    const strategy = config.cache ?? 'network-only';
    const key = ResponseCache.key(method, url);
    const persist = config.cachePersist ?? options.persistCache ?? {};
    const started = now();
    update((s) => void s.requests++);

    const lookup = async () => {
      if (method !== HTTP_METHOD.GET || strategy === 'network-only') return undefined;
      const entry = await cache.get(key, persist);
      update((s) => void (entry ? s.cacheHits++ : s.cacheMisses++));
      return entry;
    };
    const entry = await lookup();
    if (strategy === 'cache-only') {
      if (entry) return fromEntry(id, url, entry, false, 0, started) as INetworkResponse<T>;
      throw new OfflineError(`[network] No cached response for ${url}.`, id);
    }
    if (strategy === 'cache-first' && entry && entry.expiresAt > now()) {
      return fromEntry(id, url, entry, false, 0, started) as INetworkResponse<T>;
    }
    if (!online) {
      if (entry) return fromEntry(id, url, entry, false, 0, started) as INetworkResponse<T>;
      update((s) => void s.failures++);
      throw new OfflineError(`[network] The platform is offline: ${method} ${url}.`, id);
    }

    // Identical GETs share one fetch.
    const dedupe = method === HTTP_METHOD.GET && config.body === undefined && !config.signal;
    if (dedupe) {
      const pending = shared.get(key);
      if (pending) return pending as Promise<INetworkResponse<T>>;
    }
    const promise = send<T>(
      id,
      { ...config, cachePersist: persist },
      method,
      url,
      key,
      strategy,
      entry,
      started,
    );
    if (dedupe) {
      shared.set(key, promise);
      void promise.then(
        () => shared.delete(key),
        () => shared.delete(key),
      );
    }
    return promise;
  }

  async function send<T>(
    id: string,
    config: IRequestConfig,
    method: THttpMethod,
    url: string,
    key: string,
    strategy: IRequestConfig['cache'],
    entry: ICacheEntry | undefined,
    started: number,
  ): Promise<INetworkResponse<T>> {
    const origin = new URL(url).origin;
    const controller = new AbortController();
    controllers.set(id, controller);
    const onCallerAbort = () =>
      controller.abort(new RequestAbortedError('[network] The request was aborted.', id));
    config.signal?.addEventListener('abort', onCallerAbort, { once: true });
    if (config.signal?.aborted) onCallerAbort();

    const globalState = context?.dependency<IGlobalStateLike>(GLOBAL_STATE_ID);
    const tracked =
      !config.background &&
      (globalState?.commands.beginWork({
        id: `network:${id}`,
        subsystemId: NETWORK_ID,
        importance: config.importance ?? IMPORTANCE.MEDIUM,
        label: `${method} ${url}`,
      }) ??
        false);
    const retries =
      config.retry?.retries ??
      config.retries ??
      options.retry?.retries ??
      options.retries ??
      DEFAULT_RETRIES;
    const canRetry = idempotent().has(method) || config.idempotencyKey !== undefined;
    const timeoutMs = config.timeoutMs ?? options.timeoutMs ?? 30_000;
    const stale = () =>
      (strategy === 'network-first' || strategy === 'cache-first') && entry
        ? (fromEntry(id, url, entry, false, attempt, started) as INetworkResponse<T>)
        : null;
    const backoff = (attempt: number) =>
      computeBackoff({
        base:
          config.retry?.baseMs ??
          options.retry?.baseMs ??
          options.retryBaseMs ??
          DEFAULT_RETRY_BASE_MS,
        attempts: attempt - 1,
        strategy: config.retry?.strategy ?? options.retry?.strategy ?? DEFAULT_RETRY_STRATEGY,
        random,
      });
    /**
     * @throws {unknown} The error of a call in this function, passed on.
     */
    const fail = (error: unknown): never => {
      update((s) => void s.failures++);
      throw error;
    };

    let attempt = 0;
    let replayed = false;
    let slot = false;
    try {
      await acquire(id, RANK[config.importance ?? IMPORTANCE.MEDIUM], controller.signal).catch(
        fail,
      );
      slot = true;
      for (;;) {
        attempt++;
        if (breakers && !breakers.allow(origin)) {
          counts();
          return (
            stale() ??
            fail(new CircuitOpenError(id, origin, breakers.state(origin).retryAt ?? now()))
          );
        }
        const headers = lowerHeaders(config.headers);
        let body: BodyInit | null = null;
        if (config.body !== undefined && config.body !== null) {
          if (isRawBody(config.body)) body = config.body;
          else {
            body = JSON.stringify(config.body);
            headers['content-type'] ??= 'application/json';
          }
        }
        if (config.idempotencyKey !== undefined) headers['idempotency-key'] = config.idempotencyKey;
        if (entry?.etag && method === HTTP_METHOD.GET) headers['if-none-match'] = entry.etag;
        let prepared: IPreparedRequest = { id, url, method, headers, body, attempt };
        for (const interceptor of interceptors) {
          if (interceptor.request) prepared = await interceptor.request(prepared);
        }

        let timedOut = false;
        const cancelTimeout = after(timeoutMs, () => {
          timedOut = true;
          controller.abort(
            new NetworkTimeoutError(`[network] No response within ${timeoutMs} ms.`, id),
          );
        });
        let raw: Response;
        try {
          raw = await doFetch(prepared.url, {
            method: prepared.method,
            headers: prepared.headers,
            body: prepared.body,
            signal: controller.signal,
            credentials: config.credentials ?? 'same-origin',
          });
        } catch (cause) {
          cancelTimeout();
          if (controller.signal.aborted && !timedOut) return fail(controller.signal.reason);
          breakers?.failure(origin);
          counts();
          const error = timedOut
            ? (controller.signal.reason as NetworkTimeoutError)
            : new NetworkError(`[network] ${method} ${url} failed.`, id, { cause });
          if (canRetry && attempt <= retries && !timedOut) {
            await sleep(backoff(attempt), controller.signal).catch(fail);
            continue;
          }
          return stale() ?? fail(error);
        }
        cancelTimeout();

        const headersOut = lowerHeaders(raw.headers);
        if (raw.status === 304 && entry) {
          breakers?.success(origin);
          counts();
          const refreshed: ICacheEntry = {
            ...entry,
            storedAt: now(),
            expiresAt: now() + (config.cacheTtlMs ?? options.cacheTtlMs ?? 300_000),
          };
          await cache.set(key, refreshed, config.cachePersist);
          return fromEntry(id, url, refreshed, true, attempt, started) as INetworkResponse<T>;
        }
        const data = await parse(raw, method, config).catch((cause: unknown) =>
          fail(new NetworkError(`[network] The body of ${url} does not parse.`, id, { cause })),
        );
        const response: INetworkResponse<T> = {
          id,
          url,
          status: raw.status,
          ok: raw.ok,
          headers: headersOut,
          data: data as T,
          fromCache: false,
          revalidated: false,
          attempts: attempt,
          durationMs: now() - started,
        };

        let again = false;
        for (const interceptor of interceptors) {
          if (interceptor.response && (await interceptor.response(response, prepared)) === 'retry')
            again = true;
        }
        if (again && !replayed) {
          replayed = true;
          continue;
        }

        if (!raw.ok) {
          if (raw.status >= 500) breakers?.failure(origin);
          else breakers?.success(origin);
          counts();
          if (isRetryableStatus(raw.status) && canRetry && attempt <= retries) {
            const wait = retryAfterMs(headersOut['retry-after'], now()) ?? backoff(attempt);
            await sleep(Math.min(wait, 60_000), controller.signal).catch(fail);
            continue;
          }
          if (raw.status >= 500) {
            const fallback = stale();
            if (fallback) return fallback;
          }
          if (config.allowErrorStatus) return response;
          return fail(new HttpError(response));
        }

        breakers?.success(origin);
        counts();
        if (method === HTTP_METHOD.GET && strategy !== 'network-only') {
          const isCloneable = !(data instanceof Blob) && !(data instanceof ArrayBuffer);
          if (isCloneable) {
            await cache.set(
              key,
              {
                status: raw.status,
                headers: headersOut,
                data,
                etag: headersOut.etag ?? null,
                storedAt: now(),
                expiresAt: now() + (config.cacheTtlMs ?? options.cacheTtlMs ?? 300_000),
              },
              config.cachePersist,
            );
          }
        }
        return response;
      }
    } finally {
      config.signal?.removeEventListener('abort', onCallerAbort);
      controllers.delete(id);
      if (slot) release();
      if (tracked) globalState?.commands.endWork(`network:${id}`);
    }
  }

  const readable = { readable: true } as const;
  return withFeatures(
    defineSubsystem({
      id: NETWORK_ID,
      scope: SCOPE.TAB,
      kind: SUBSYSTEM_KIND.FEATURIZED,
      requires: [
        { target: GLOBAL_STATE_ID, kind: DEPENDENCY_KIND.OPTIONAL },
        { target: STORAGE_ID, kind: DEPENDENCY_KIND.OPTIONAL },
        { target: AUTH_ID, kind: DEPENDENCY_KIND.OPTIONAL },
      ],
      state: {
        initial: {
          online: true,
          inFlight: 0,
          waiting: 0,
          breakers: {},
          requests: 0,
          failures: 0,
          cacheHits: 0,
          cacheMisses: 0,
        } as INetworkData,
        policy: {
          online: readable,
          inFlight: readable,
          waiting: readable,
          breakers: readable,
          requests: readable,
          failures: readable,
          cacheHits: readable,
          cacheMisses: readable,
        },
      },

      init(ctx) {
        now = options.now ?? (() => ctx.now());
        random = options.random ?? (() => ctx.random());
        context = ctx;
        const setOnline = (value: boolean) => {
          online = value;
          ctx.state.update((s) => void (s.online = value));
        };
        // Global State decides when it runs; the browser events decide otherwise.
        let fromGlobal = false;
        let stopView: (() => void) | undefined;
        const stopGlobal = ctx.watch<IGlobalStateLike>(GLOBAL_STATE_ID, (globalState) => {
          stopView?.();
          stopView = undefined;
          fromGlobal = globalState !== undefined;
          if (!globalState) {
            setOnline(browserOnline());
            return;
          }
          const read = () => setOnline(globalState.views.state.getSnapshot().online ?? true);
          stopView = globalState.views.state.subscribe(read);
          read();
        });
        const stopBrowser = watchBrowserOnline(() => {
          if (!fromGlobal) setOnline(browserOnline());
        });
        const stopStorage = ctx.watch<IStorageLike>(STORAGE_ID, (storage) =>
          cache.bind(
            storage
              ? (definition) => storage.commands.collection({ ...definition, maxEntries: 500 })
              : null,
          ),
        );
        // Sign-out (ARCHITECTURE §5.1): stop the requests of the user, then wipe the cache.
        const stopSignOut = watchSignOut(ctx, async () => {
          for (const controller of controllers.values()) {
            controller.abort(new RequestAbortedError('[network] The user signed out.', ''));
          }
          await cache.invalidate();
        });
        return () => {
          stopSignOut();
          stopGlobal();
          stopView?.();
          stopStorage();
          cache.bind(null);
          stopBrowser();
          for (const controller of controllers.values()) {
            controller.abort(new RequestAbortedError('[network] The Network stopped.', ''));
          }
          context = null;
        };
      },

      control: (ctx) => {
        const abortOne = (id: string) => {
          const controller = controllers.get(id);
          if (!controller) return false;
          controller.abort(new RequestAbortedError('[network] The request was aborted.', id));
          return true;
        };
        return {
          commands: {
            request: <T>(config: IRequestConfig) => run<T>(config),
            get: <T>(url: string, config: Omit<IRequestConfig, 'url' | 'method'> = {}) =>
              run<T>({ ...config, url, method: HTTP_METHOD.GET }),
            post: <T>(
              url: string,
              body: unknown,
              config: Omit<IRequestConfig, 'url' | 'method' | 'body'> = {},
            ) => run<T>({ ...config, url, body, method: HTTP_METHOD.POST }),
            put: <T>(
              url: string,
              body: unknown,
              config: Omit<IRequestConfig, 'url' | 'method' | 'body'> = {},
            ) => run<T>({ ...config, url, body, method: HTTP_METHOD.PUT }),
            patch: <T>(
              url: string,
              body: unknown,
              config: Omit<IRequestConfig, 'url' | 'method' | 'body'> = {},
            ) => run<T>({ ...config, url, body, method: HTTP_METHOD.PATCH }),
            delete: <T>(url: string, config: Omit<IRequestConfig, 'url' | 'method'> = {}) =>
              run<T>({ ...config, url, method: HTTP_METHOD.DELETE }),
            abort: abortOne,
            abortAll: () => [...controllers.keys()].filter(abortOne).length,
            requestIds: () => [...controllers.keys()],
            invalidate: (prefix?: string) => cache.invalidate(prefix),
            intercept(interceptor: IInterceptor) {
              interceptors.add(interceptor);
              return () => void interceptors.delete(interceptor);
            },
          },
          views: { state: ctx.state.readable },
        };
      },
    }),
    options.features,
  );
}
