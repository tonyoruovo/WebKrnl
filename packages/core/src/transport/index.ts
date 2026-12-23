/**
 * @fileoverview
 * @summary The Transport module (ARCHITECTURE §10): messaging topology — in-realm and `MessageChannel` transports, request/reply over a port, and scope relays.
 * @author MathAid
 */

export {
  createChannelTransportPair,
  createInRealmTransportPair,
  createPortTransport,
  RpcEndpoint,
} from './transport';
export { NoHandlerError, RemoteError, RpcClosedError, RpcTimeoutError } from './transport.error';
export type {
  IDeduplicator,
  IPortLike,
  IScopeRelay,
  ISerializedError,
  ITransport,
  ITransportRequestOptions,
  TEnvelopeHandler,
} from './transport.types';
export { createDeduplicator, serializeError } from './transport.utils';
