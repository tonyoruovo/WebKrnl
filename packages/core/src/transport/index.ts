/**
 * @fileoverview
 * @summary The Transport module (ARCHITECTURE §10): messaging topology — in-realm and `MessageChannel` transports, request/reply over a port, and scope relays.
 * @author MathAid
 */

export { RpcEndpoint } from './transport';
export {
  RemoteError,
  RpcClosedError,
  RpcTimeoutError,
  type SerializedError,
} from './transport.error';
export type {
  IDeduplicator,
  IPortLike,
  IScopeRelay,
  ITransport,
  ITransportRequestOptions,
  TEnvelopeHandler,
} from './transport.types';
export {
  createChannelTransportPair,
  createDeduplicator,
  createInRealmTransportPair,
  createPortTransport,
  serializeError,
} from './transport.utils';
