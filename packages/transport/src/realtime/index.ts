/**
 * @fileoverview
 * @module @webkrnl/transport
 * @summary The public API of `@webkrnl/transport`.
 * @description
 * Re-exports the Realtime subsystem ({@linkcode createRealtime}), its socket
 * processor, the default protocol and its types (docs/ARCHITECTURE.md §19.4).
 *
 * ```text
 *   @webkrnl/transport
 *   +-- createRealtime          the subsystem: id 'realtime', featurized, Tab scope
 *   +-- createSocketProcessor   the processor 'socket': dedicated worker, then the main thread
 *   +-- JSON_PROTOCOL           the default frames: one JSON object for each frame
 *   @webkrnl/transport/realtime-worker   the worker entry that serves the processor
 *   ```
 *
 * @example
 * Registering Realtime
 * ```ts
 * import { createRealtime } from '@webkrnl/transport';
 *
 * const kernel = new Kernel([...centralized, createAuth({ handlers }), createRealtime({ url: 'wss://rt.shop.example', auth: 'message' })], { router: queue.router });
 * ```
 *
 * @example
 * Using it from another subsystem
 * ```ts
 * import type { IRealtimeControl } from '@webkrnl/transport';
 *
 * ctx.dependency<IRealtimeControl>('realtime')?.commands.subscribe('orders', (data) => refresh(data));
 * ```
 *
 * @author MathAid
 */

export * from './socket';
export { createGlobalFeature, windowTopic } from './global';
export {
  GLOBAL_OUTBOX,
  GLOBAL_TOPIC,
  REALTIME_CONNECTION_CHANGED,
  REALTIME_ID,
  REALTIME_MESSAGE,
} from './realtime.const';
export { createRealtime } from './realtime';
export type {
  IConnectionChanged,
  IFrame,
  IGlobalControl,
  IGlobalData,
  IGlobalOptions,
  IGlobalWindowRelay,
  IPresence,
  IRealtimeControl,
  IRealtimeData,
  IRealtimeMessage,
  IRealtimeOptions,
  IRealtimeProtocol,
  TRealtimeStatus,
  ISocketBridge,
  TSocketFactory,
  ISocketLike,
  TRealtimeTransport,
  TFrameType,
  TPresenceStatus,
  TSocketAuth,
} from './realtime.types';
export {
  isRealtimeStatus,
  isRealtimeTransport,
  isFrameType,
  isPresenceStatus,
  isSocketAuth,
  isFrame,
  assertFrame,
  isRealtimeMessage,
  assertRealtimeMessage,
  isConnectionChanged,
  assertConnectionChanged,
} from './realtime.schema';
export { createFrame, createRealtimeMessage, createConnectionChanged } from './realtime.utils';
