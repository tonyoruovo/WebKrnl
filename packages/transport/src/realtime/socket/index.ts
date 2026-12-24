/**
 * @fileoverview
 * @summary The socket module (ARCHITECTURE §19.4, M7): the socket processor that `realtime.ts` runs on a worker host.
 * @description
 * `socket.worker.ts` is not re-exported here: it is the `@webkrnl/transport/realtime-worker`
 * entry point, imported only from a worker file.
 * @author MathAid
 */

export { JSON_PROTOCOL, createSocketProcessor } from './socket';
export type {
  ISocketConfig,
  ISocketProcessorOptions,
  TSocketNote,
  TSocketRequest,
} from './socket.types';
export { SocketOperationError } from './socket.error';
