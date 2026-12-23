/**
 * @fileoverview
 * @summary The Packet module (ARCHITECTURE §9): the envelope, fingerprints and traces, and correlation of replies to requests.
 * @author MathAid
 */

export { CorrelationRegistry, Packet } from './packet';
export { DEFAULT_TRAIL_LIMITS, EMPTY_TRAIL, IMPORTANCE, LOG_LEVEL } from './packet.const';
export {
  DuplicateCorrelationError,
  PacketExpiredError,
  PayloadConsumedError,
} from './packet.error';
export type {
  IFingerprint,
  IFingerprintTrail,
  IOutgoingPacket,
  IPacketEnvelope,
  IPacketMetadata,
  IPacketPort,
  IPendingCallbacks,
  ITrailLimits,
  TImportance,
  TLogLevel,
  TPacketHeader,
} from './packet.types';
export {
  appendFingerprint,
  createEnvelope,
  makeFingerprint,
  makeFingerprintTrail,
  makeTrailLimits,
} from './packet.utils';
export {
  assertFingerprint,
  assertFingerprintTrail,
  assertPacketEnvelope,
  isFingerprint,
  isFingerprintTrail,
  isImportance,
  isLogLevel,
  isPacketEnvelope,
} from './packet.schema';
