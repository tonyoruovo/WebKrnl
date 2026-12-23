/**
 * @fileoverview
 * @summary The types of `@webkrnl/network`.
 * @author MathAid
 */

import type {
  IControlInterface,
  IRetryOptions,
  IUnitDefinition,
  IView,
  TCircuitStatus,
  TImportance,
} from '@webkrnl/core';

import type { HTTP_METHODS, CACHE_STRATEGIES, RESPONSE_TYPES } from './network.const';

/** @internal */
export interface IEntry {
  failures: number;
  openedAt: number | null;
  trial: boolean;
}

/**
 * @summary One cached response.
 * @example
 * Example 1: A fresh entry with an ETag
 * ```ts
 * // { status: 200, headers: { etag: '"v3"' }, data: [...], etag: '"v3"', storedAt: 1700000000000, expiresAt: 1700000060000 }
 * ```
 * @example
 * Example 2: Checking freshness
 * ```ts
 * const fresh = entry.expiresAt > Date.now();
 * ```
 * @public
 */
export interface ICacheEntry {
  /**
   * @summary The HTTP status.
   */
  readonly status: number;
  /**
   * @summary The headers, with lower-case names.
   */
  readonly headers: Readonly<Record<string, string>>;
  /**
   * @summary The parsed body.
   */
  readonly data: unknown;
  /**
   * @summary The `ETag` of the response, or `null`.
   */
  readonly etag: string | null;
  /**
   * @summary When the entry was stored, in Unix milliseconds.
   */
  readonly storedAt: number;
  /**
   * @summary When the entry stops being fresh, in Unix milliseconds.
   */
  readonly expiresAt: number;
}

/**
 * @summary The part of a Storage collection that the cache uses.
 * @description The Network does not import `@webkrnl/storage`. Any object with this shape works.
 * @public
 */
export interface ICacheCollection {
  /**
   * @summary Reads an entry.
   * @example
   * Reading
   * ```ts
   * await collection.get(key);
   * ```
   * @param {string} key The key.
   * @returns {Promise<ICacheEntry | undefined>} The entry, or `undefined`.
   */
  get(key: string): Promise<ICacheEntry | undefined>;
  /**
   * @summary Writes an entry.
   * @example
   * Writing
   * ```ts
   * await collection.set(key, entry);
   * ```
   * @param {string} key The key.
   * @param {ICacheEntry} value The entry.
   * @returns {Promise<void>} Resolves when the entry is stored.
   */
  set(key: string, value: ICacheEntry): Promise<void>;
  /**
   * @summary Deletes an entry.
   * @example
   * Deleting
   * ```ts
   * await collection.delete(key);
   * ```
   * @param {string} key The key.
   * @returns {Promise<void>} Resolves when the entry is deleted.
   */
  delete(key: string): Promise<void>;
  /**
   * @summary Returns all keys.
   * @example
   * Listing
   * ```ts
   * await collection.keys();
   * ```
   * @returns {Promise<string[]>} The keys.
   */
  keys(): Promise<string[]>;
}

/**
 * @summary Opens the Storage collection for one persistence choice.
 * @public
 */
export type TCacheCollectionFactory = (definition: {
  readonly name: string;
  readonly encrypt: boolean;
  readonly compress: boolean;
}) => ICacheCollection;

/**
 * @summary The part of Global State that the Network uses. It does not import the package.
 * @internal
 */
export interface IGlobalStateLike extends IControlInterface {
  readonly commands: {
    beginWork(work: {
      id: string;
      subsystemId: string;
      importance: TImportance;
      label?: string;
    }): boolean;
    endWork(id: string): void;
  };
  readonly views: { readonly state: IView<{ readonly online?: boolean }> };
}

/**
 * @summary The part of Storage that the Network uses.
 * @internal
 */
export interface IStorageLike extends IControlInterface {
  readonly commands: {
    collection(definition: {
      name: string;
      maxEntries?: number;
      encrypt?: boolean;
      compress?: boolean;
    }): ICacheCollection;
  };
}

/**
 * @summary The HTTP methods.
 * @public
 */
export type THttpMethod = (typeof HTTP_METHODS)[number];

/**
 * @summary Where a request takes its answer from.
 * @description
 * - `network-only`: always the network. The default.
 * - `network-first`: the network; the cache when the network fails or the platform is offline.
 * - `cache-first`: a fresh cache entry; else the network.
 * - `cache-only`: the cache, fresh or not; else an `OfflineError`.
 * @public
 */
export type TCacheStrategy = (typeof CACHE_STRATEGIES)[number];

/**
 * @summary How cached responses are kept in Storage, or `false` for memory only.
 * @description Encryption keeps private data private at rest. Compression
 * saves space for large responses. Each step costs time, so a call site can
 * turn either off. An encrypted write that is not possible keeps the
 * response in memory only; it is never stored in plain text instead.
 * @example
 * Example 1: The default
 * ```ts
 * const persist: TCachePersistence = { encrypt: true, compress: false };
 * ```
 * @example
 * Example 2: Public, large data: compress, do not encrypt
 * ```ts
 * const persist: TCachePersistence = { encrypt: false, compress: true };
 * ```
 * @public
 */
export type TCachePersistence =
  | {
      /**
       * @summary Encrypts the stored response with the keys of `@webkrnl/crypto`. The default is `true`.
       */
      readonly encrypt?: boolean;
      /**
       * @summary Compresses the stored response with gzip. The default is `false`.
       */
      readonly compress?: boolean;
    }
  | false;

/**
 * @summary How the Network reads the body of a response.
 * @description `auto` reads JSON for a JSON content type, else text.
 * @public
 */
export type TResponseType = (typeof RESPONSE_TYPES)[number];

/**
 * @summary What a caller asks for.
 *
 * @example
 * Example 1: A cached GET
 * ```ts
 * const config: IRequestConfig = { url: '/api/products', cache: 'cache-first', cacheTtlMs: 60_000 };
 * ```
 *
 * @example
 * Example 2: A POST that is safe to retry
 * ```ts
 * const config: IRequestConfig = { url: '/api/orders', method: 'POST', body: order, idempotencyKey: order.id };
 * ```
 *
 * @public
 */
export interface IRequestConfig {
  /**
   * @summary The URL, absolute or relative to `baseUrl`.
   */
  readonly url: string;
  /**
   * @summary The method. The default is `GET`.
   */
  readonly method?: THttpMethod;
  /**
   * @summary The query parameters. `undefined` values are left out.
   */
  readonly query?: Readonly<Record<string, string | number | boolean | undefined>>;
  /**
   * @summary The headers.
   */
  readonly headers?: Readonly<Record<string, string>>;
  /**
   * @summary The body. A plain object or an array is sent as JSON.
   */
  readonly body?: unknown;
  /**
   * @summary The timeout, in milliseconds. The default is the `timeoutMs` option.
   */
  readonly timeoutMs?: number;
  /**
   * @summary The retries of this request. Each key that is not set comes from the `retry` option.
   */
  readonly retry?: IRetryOptions;
  /**
   * @summary The largest number of retries. The default is the `retries` option.
   * @deprecated Use `retry: { retries }` (CC-09). When both are set, `retry.retries` wins. A later release removes it.
   */
  readonly retries?: number;
  /**
   * @summary A key that makes a non-idempotent request safe to retry. It is sent as `Idempotency-Key`.
   */
  readonly idempotencyKey?: string;
  /**
   * @summary The cache strategy. The default is `network-only`.
   */
  readonly cache?: TCacheStrategy;
  /**
   * @summary How long a cached response stays fresh, in milliseconds. The default is the `cacheTtlMs` option.
   */
  readonly cacheTtlMs?: number;
  /**
   * @summary How this response is kept in Storage. The default is the `persistCache` option.
   */
  readonly cachePersist?: TCachePersistence;
  /**
   * @summary How the body of the response is read. The default is `auto`.
   */
  readonly responseType?: TResponseType;
  /**
   * @summary The importance. Higher importance runs first when requests wait. The default is `MEDIUM`.
   */
  readonly importance?: TImportance;
  /**
   * @summary Does not show the request as pending work in Global State.
   */
  readonly background?: boolean;
  /**
   * @summary Returns a response with a failure status instead of throwing an `HttpError`.
   */
  readonly allowErrorStatus?: boolean;
  /**
   * @summary The credentials mode of `fetch`. The default is `same-origin`.
   */
  readonly credentials?: RequestCredentials;
  /**
   * @summary Aborts the request.
   */
  readonly signal?: AbortSignal;
}

/**
 * @summary A request after the Network prepared it. Request interceptors receive and return it.
 *
 * @example
 * Example 1: Adding a header in an interceptor
 * ```ts
 * network.commands.intercept({ request: (r) => ({ ...r, headers: { ...r.headers, 'X-App': 'shop' } }) });
 * ```
 *
 * @example
 * Example 2: Checking the origin
 * ```ts
 * if (new URL(request.url).origin === location.origin) addToken(request);
 * ```
 *
 * @public
 */
export interface IPreparedRequest {
  /**
   * @summary The id of the request.
   */
  readonly id: string;
  /**
   * @summary The full URL, with the query.
   */
  readonly url: string;
  /**
   * @summary The method.
   */
  readonly method: THttpMethod;
  /**
   * @summary The headers, with lower-case names.
   */
  readonly headers: Readonly<Record<string, string>>;
  /**
   * @summary The encoded body, or `null`.
   */
  readonly body: BodyInit | null;
  /**
   * @summary The number of the attempt, from 1.
   */
  readonly attempt: number;
}

/**
 * @summary The answer to a request.
 *
 * @example
 * Example 1: From the network
 * ```ts
 * // { id: 'r1', url: 'https://shop.example/api/me', status: 200, ok: true, data: { id: 'u1' }, fromCache: false, attempts: 1, ... }
 * ```
 *
 * @example
 * Example 2: From the cache after a 304
 * ```ts
 * // { status: 200, fromCache: true, revalidated: true, ... }
 * ```
 *
 * @template T The type of the body.
 * @public
 */
export interface INetworkResponse<T = unknown> {
  /**
   * @summary The id of the request.
   */
  readonly id: string;
  /**
   * @summary The full URL.
   */
  readonly url: string;
  /**
   * @summary The HTTP status.
   */
  readonly status: number;
  /**
   * @summary Tells if the status is a success (2xx).
   */
  readonly ok: boolean;
  /**
   * @summary The headers, with lower-case names.
   */
  readonly headers: Readonly<Record<string, string>>;
  /**
   * @summary The parsed body.
   */
  readonly data: T;
  /**
   * @summary Tells if the cache gave the answer.
   */
  readonly fromCache: boolean;
  /**
   * @summary Tells if the server confirmed a cached entry with a `304`.
   */
  readonly revalidated: boolean;
  /**
   * @summary The number of attempts.
   */
  readonly attempts: number;
  /**
   * @summary The time from the first attempt to the answer, in milliseconds.
   */
  readonly durationMs: number;
}

/**
 * @summary Changes requests and reacts to responses. Other subsystems add interceptors, for example Auth.
 *
 * @example
 * Example 1: A token and a refresh on 401
 * ```ts
 * const remove = network.commands.intercept({
 *   request: (r) => ({ ...r, headers: { ...r.headers, authorization: `Bearer ${token}` } }),
 *   response: async (response) => (response.status === 401 && (await refresh()) ? 'retry' : undefined),
 * });
 * ```
 *
 * @example
 * Example 2: Logging slow requests
 * ```ts
 * network.commands.intercept({ response: (r) => void (r.durationMs > 2000 && console.warn('slow', r.url)) });
 * ```
 *
 * @public
 */
export interface IInterceptor {
  /**
   * @summary Changes a request before each attempt.
   * @example
   * Adding a header
   * ```ts
   * request: (r) => ({ ...r, headers: { ...r.headers, 'x-trace': traceId } })
   * ```
   * @param {IPreparedRequest} request The request.
   * @returns {IPreparedRequest | Promise<IPreparedRequest>} The request to send.
   */
  request?(request: IPreparedRequest): IPreparedRequest | Promise<IPreparedRequest>;
  /**
   * @summary Sees each response. Returning `retry` sends the request one more time (one time per request).
   * @example
   * Refreshing a token
   * ```ts
   * response: async (r) => (r.status === 401 && (await refresh()) ? 'retry' : undefined)
   * ```
   * @param {INetworkResponse<unknown>} response The response.
   * @param {IPreparedRequest} request The request that got it.
   * @returns {'retry' | void | Promise<'retry' | void>} `retry` to send the request again.
   */
  response?(
    response: INetworkResponse<unknown>,
    request: IPreparedRequest,
  ): 'retry' | void | Promise<'retry' | void>;
}

/**
 * @summary The state of the circuit breaker of one origin.
 * @public
 */
export interface IBreakerState {
  /**
   * @summary `closed` lets requests through. `open` refuses them. `half-open` lets one trial request through.
   */
  readonly state: TCircuitStatus;
  /**
   * @summary The number of failures in a row.
   */
  readonly failures: number;
  /**
   * @summary When the breaker allows a trial request, in Unix milliseconds, or `null`.
   */
  readonly retryAt: number | null;
}

/**
 * @summary The state of the Network subsystem.
 * @example
 * Example 1: Busy and online
 * ```ts
 * // { online: true, inFlight: 2, waiting: 0, breakers: {}, requests: 40, failures: 1, cacheHits: 12, cacheMisses: 5 }
 * ```
 * @example
 * Example 2: An origin is down
 * ```ts
 * // { breakers: { 'https://api.example': { state: 'open', failures: 5, retryAt: 1700000030000 } }, ... }
 * ```
 * @public
 */
export interface INetworkData {
  /**
   * @summary Tells if the platform is online.
   * @description
   * A copy of `IGlobalStateData.online` while Global State runs. Without
   * Global State, Network reads the browser. Global State is the source:
   * an application reads `online` from Global State, and Network keeps its
   * copy only because Global State is an optional dependency (CC-09 item 1.4).
   */
  online: boolean;
  /**
   * @summary The number of requests that run now.
   */
  inFlight: number;
  /**
   * @summary The number of requests that wait for a free slot.
   */
  waiting: number;
  /**
   * @summary The circuit breakers that are not closed, by origin.
   */
  breakers: Record<string, IBreakerState>;
  /**
   * @summary The number of requests.
   */
  requests: number;
  /**
   * @summary The number of requests that failed.
   */
  failures: number;
  /**
   * @summary The number of answers from the cache.
   */
  cacheHits: number;
  /**
   * @summary The number of cache lookups without a usable entry.
   */
  cacheMisses: number;
}

/**
 * @summary Options of {@linkcode createNetwork}.
 * @example
 * Example 1: An API client
 * ```ts
 * createNetwork({ baseUrl: 'https://api.shop.example', timeoutMs: 10_000 });
 * ```
 * @example
 * Example 2: A fake fetch for tests
 * ```ts
 * createNetwork({ fetch: async () => new Response('{}', { headers: { 'content-type': 'application/json' } }) });
 * ```
 * @public
 */
export interface INetworkOptions {
  /**
   * @summary The base of relative URLs. The default is `location.href`, or `http://localhost/` without a location.
   */
  readonly baseUrl?: string;
  /**
   * @summary The default timeout, in milliseconds. The default is 30 000.
   */
  readonly timeoutMs?: number;
  /**
   * @summary The retries of a failed request (CC-09).
   * @description The defaults are 3 retries, a first wait of 300 milliseconds
   * and the `exponential-jitter` strategy. Network retries only an idempotent
   * request or a request with an `idempotencyKey`.
   */
  readonly retry?: IRetryOptions;
  /**
   * @summary The default largest number of retries. The default is 3.
   * @deprecated Use `retry: { retries }` (CC-09). When both are set, `retry.retries` wins. A later release removes it.
   */
  readonly retries?: number;
  /**
   * @summary The base wait of the backoff, in milliseconds. The default is 300.
   * @deprecated Use `retry: { baseMs }` (CC-09). When both are set, `retry.baseMs` wins. A later release removes it.
   */
  readonly retryBaseMs?: number;
  /**
   * @summary The largest number of requests at the same time. The default is 6.
   */
  readonly maxConcurrent?: number;
  /**
   * @summary The default time to live of cached responses, in milliseconds. The default is 300 000.
   */
  readonly cacheTtlMs?: number;
  /**
   * @summary The largest number of cached responses in memory. The default is 200.
   */
  readonly cacheEntries?: number;
  /**
   * @summary How cached responses are kept in Storage when it runs. The default is `{ encrypt: true, compress: false }`.
   */
  readonly persistCache?: TCachePersistence;
  /**
   * @summary The circuit breaker, or `false` to turn it off.
   */
  readonly breaker?:
    | {
        /**
         * @summary The failures in a row that open the breaker. The default is 5.
         */
        readonly threshold?: number;
        /**
         * @summary How long the breaker stays open, in milliseconds. The default is 30 000.
         */
        readonly cooldownMs?: number;
      }
    | false;
  /**
   * @summary The `fetch` function. The default is the global `fetch`.
   */
  readonly fetch?: typeof fetch;
  /**
   * @summary The clock, in Unix milliseconds. The default is the clock of the kernel (`ctx.now()`).
   * @deprecated Give `now` to the kernel (`IKernelOptions.now`). The unit reads it with `ctx.now()`. This option still wins when it is set. A later release removes it (CC-09).
   */
  readonly now?: () => number;
  /**
   * @summary The random source of the backoff jitter. The default is the random source of the kernel (`ctx.random()`).
   * @deprecated Give `random` to the kernel (`IKernelOptions.random`). The unit reads it with `ctx.random()`. This option still wins when it is set. A later release removes it (CC-09).
   */
  readonly random?: () => number;
  /**
   * @summary Extra features of the subsystem (ARCHITECTURE §24.5).
   * @description A feature brings its own state, processors and features. It
   * cannot replace a built-in feature (`FeatureConflictError`). To switch a
   * built-in feature off, use the kernel option `disabled`.
   */
  readonly features?: readonly IUnitDefinition[];
}

/**
 * @summary The control interface of the Network subsystem.
 * @public
 */
export interface INetworkControl {
  /**
   * @summary The commands.
   */
  readonly commands: {
    /**
     * @summary Sends a request.
     * @example
     * A request
     * ```ts
     * const { data } = await commands.request<Order[]>({ url: '/api/orders' });
     * ```
     * @param {IRequestConfig} config The request.
     * @returns {Promise<INetworkResponse<T>>} The response.
     * @throws {NetworkError} When the request fails: `HttpError`, `OfflineError`, `NetworkTimeoutError`, `RequestAbortedError` or `CircuitOpenError`.
     */
    request<T = unknown>(config: IRequestConfig): Promise<INetworkResponse<T>>;
    /**
     * @summary Sends a `GET` request.
     * @example
     * Reading
     * ```ts
     * const me = (await commands.get<User>('/api/me')).data;
     * ```
     * @param {string} url The URL.
     * @param {Omit<IRequestConfig, 'url' | 'method'>} [config] More options.
     * @returns {Promise<INetworkResponse<T>>} The response.
     * @throws {NetworkError} When the request fails.
     */
    get<T = unknown>(
      url: string,
      config?: Omit<IRequestConfig, 'url' | 'method'>,
    ): Promise<INetworkResponse<T>>;
    /**
     * @summary Sends a `POST` request.
     * @example
     * Creating
     * ```ts
     * await commands.post('/api/orders', order, { idempotencyKey: order.id });
     * ```
     * @param {string} url The URL.
     * @param {unknown} body The body.
     * @param {Omit<IRequestConfig, 'url' | 'method' | 'body'>} [config] More options.
     * @returns {Promise<INetworkResponse<T>>} The response.
     * @throws {NetworkError} When the request fails.
     */
    post<T = unknown>(
      url: string,
      body: unknown,
      config?: Omit<IRequestConfig, 'url' | 'method' | 'body'>,
    ): Promise<INetworkResponse<T>>;
    /**
     * @summary Sends a `PUT` request.
     * @example
     * Replacing
     * ```ts
     * await commands.put(`/api/orders/${id}`, order);
     * ```
     * @param {string} url The URL.
     * @param {unknown} body The body.
     * @param {Omit<IRequestConfig, 'url' | 'method' | 'body'>} [config] More options.
     * @returns {Promise<INetworkResponse<T>>} The response.
     * @throws {NetworkError} When the request fails.
     */
    put<T = unknown>(
      url: string,
      body: unknown,
      config?: Omit<IRequestConfig, 'url' | 'method' | 'body'>,
    ): Promise<INetworkResponse<T>>;
    /**
     * @summary Sends a `PATCH` request.
     * @example
     * Changing a field
     * ```ts
     * await commands.patch(`/api/orders/${id}`, { status: 'paid' });
     * ```
     * @param {string} url The URL.
     * @param {unknown} body The body.
     * @param {Omit<IRequestConfig, 'url' | 'method' | 'body'>} [config] More options.
     * @returns {Promise<INetworkResponse<T>>} The response.
     * @throws {NetworkError} When the request fails.
     */
    patch<T = unknown>(
      url: string,
      body: unknown,
      config?: Omit<IRequestConfig, 'url' | 'method' | 'body'>,
    ): Promise<INetworkResponse<T>>;
    /**
     * @summary Sends a `DELETE` request.
     * @example
     * Deleting
     * ```ts
     * await commands.delete(`/api/orders/${id}`);
     * ```
     * @param {string} url The URL.
     * @param {Omit<IRequestConfig, 'url' | 'method'>} [config] More options.
     * @returns {Promise<INetworkResponse<T>>} The response.
     * @throws {NetworkError} When the request fails.
     */
    delete<T = unknown>(
      url: string,
      config?: Omit<IRequestConfig, 'url' | 'method'>,
    ): Promise<INetworkResponse<T>>;
    /**
     * @summary Aborts one request.
     * @example
     * Cancelling a search
     * ```ts
     * commands.abort(searchId);
     * ```
     * @param {string} requestId The id of the request (from `INetworkResponse.id` or `requestIds()`).
     * @returns {boolean} `true` when a running or waiting request was aborted.
     */
    abort(requestId: string): boolean;
    /**
     * @summary Aborts every running and waiting request.
     * @example
     * At sign-out
     * ```ts
     * commands.abortAll();
     * ```
     * @returns {number} The number of requests aborted.
     */
    abortAll(): number;
    /**
     * @summary Returns the ids of the running and waiting requests.
     * @example
     * Listing
     * ```ts
     * commands.requestIds(); // ['r7', 'r8']
     * ```
     * @returns {string[]} The ids.
     */
    requestIds(): string[];
    /**
     * @summary Deletes cached responses whose URL starts with a prefix, or all cached responses.
     * @example
     * After an order is placed
     * ```ts
     * await commands.invalidate('https://shop.example/api/orders');
     * ```
     * @param {string} [prefix] The prefix of the full URL.
     * @returns {Promise<number>} The number of entries deleted from memory.
     */
    invalidate(prefix?: string): Promise<number>;
    /**
     * @summary Adds an interceptor.
     * @example
     * A header on every request
     * ```ts
     * const remove = commands.intercept({ request: (r) => ({ ...r, headers: { ...r.headers, 'x-app': 'shop' } }) });
     * ```
     * @param {IInterceptor} interceptor The interceptor.
     * @returns {() => void} Removes the interceptor.
     */
    intercept(interceptor: IInterceptor): () => void;
  };
  /**
   * @summary The views.
   */
  readonly views: {
    /**
     * @summary The state of the subsystem.
     */
    readonly state: IView<INetworkData>;
  };
}
