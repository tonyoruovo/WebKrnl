/**
 * @fileoverview
 * @module @webkrnl/transport
 * @summary The public API of `@webkrnl/transport`.
 * @description
 * Re-exports the Network subsystem ({@linkcode createNetwork}), its errors,
 * its cache and circuit breakers, and its types (docs/ARCHITECTURE.md §19.1).
 *
 * ```text
 *   @webkrnl/transport
 *   +-- createNetwork      the subsystem: id 'network', featurized, Tab scope, main thread
 *   +-- errors             NetworkError, HttpError, OfflineError, NetworkTimeoutError, RequestAbortedError, CircuitOpenError
 *   +-- ResponseCache      memory LRU, kept in Storage when Storage runs
 *   +-- Breakers           one circuit breaker for each origin
 *   ```
 *
 * @example
 * Registering the Network
 * ```ts
 * import { createNetwork } from '@webkrnl/transport';
 *
 * const kernel = new Kernel([...centralized, createNetwork({ baseUrl: 'https://api.shop.example' })], { router: queue.router });
 * ```
 *
 * @example
 * Using it from another subsystem
 * ```ts
 * import type { INetworkControl } from '@webkrnl/transport';
 *
 * const orders = await ctx.dependency<INetworkControl>('network')?.commands.get('/orders');
 * ```
 *
 * @author MathAid
 */

export { Breakers } from './breaker';
export { ResponseCache, cacheCollectionName } from './cache';
export { NETWORK_ID } from './network.const';
export {
  CircuitOpenError,
  HttpError,
  NetworkError,
  NetworkTimeoutError,
  OfflineError,
  RequestAbortedError,
} from './network.error';
export { createNetwork } from './network';
export { RETRYABLE_STATUSES } from './network.const';
export type {
  IBreakerState,
  ICacheCollection,
  TCacheCollectionFactory,
  ICacheEntry,
  TCachePersistence,
  TCacheStrategy,
  THttpMethod,
  IInterceptor,
  INetworkControl,
  INetworkData,
  INetworkOptions,
  INetworkResponse,
  IPreparedRequest,
  IRequestConfig,
  TResponseType,
} from './network.types';
export {
  isHttpMethod,
  isCacheStrategy,
  isResponseType,
  isRetryableStatus,
  isCacheEntry,
  assertCacheEntry,
} from './network.schema';
export { createCacheEntry } from './network.utils';
