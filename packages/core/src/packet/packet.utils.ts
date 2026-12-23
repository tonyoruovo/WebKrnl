import type { TScope } from '../scope/scope.types';
import type { TArray, TIdFactory } from '../shared/shared.types';

import { DEFAULT_TRAIL_LIMITS, EMPTY_TRAIL, IMPORTANCE, LOG_LEVEL } from './packet.const';
import type {
  IFingerprint,
  IFingerprintTrail,
  IOutgoingPacket,
  IPacketEnvelope,
  IPacketMetadata,
  ITrailLimits,
} from './packet.types';

export function makeTrailLimits(head: number, tail: number): ITrailLimits {
  return { head, tail };
}

export function makeFingerprintTrail(
  entries: TArray<IFingerprint>,
  dropped: number = 0,
): IFingerprintTrail {
  return { entries, dropped };
}

/**
 * @summary Returns a new trail with `fingerprint` appended, keeping the head and the tail.
 *
 * @description
 * Never mutates `trail`. When the trail would exceed `head + tail` entries,
 * the oldest entry of the tail section is removed and `dropped` grows by one.
 *
 * ```text
 *   head=2, tail=3, appending a9:
 *   [a0 a1 | a6 a7 a8]  -->  [a0 a1 | a7 a8 a9]  dropped + 1
 *   ```
 *
 * @example
 * Example 1: Appending to an envelope's trail
 * ```ts
 * const next = { ...envelope, fingerprints: appendFingerprint(envelope.fingerprints, fingerprint) };
 * ```
 *
 * @example
 * Example 2: Custom limits
 * ```ts
 * const trail = appendFingerprint(EMPTY_TRAIL, fingerprint, { head: 2, tail: 2 });
 * ```
 *
 * @param {IFingerprintTrail} trail The current trail.
 * @param {IFingerprint} fingerprint The new entry.
 * @param {ITrailLimits} [limits=DEFAULT_TRAIL_LIMITS] How many entries to keep.
 * @returns {IFingerprintTrail} The new trail.
 *
 * @public
 */
export function appendFingerprint(
  trail: IFingerprintTrail,
  fingerprint: IFingerprint,
  limits: ITrailLimits = DEFAULT_TRAIL_LIMITS,
): IFingerprintTrail {
  const entries = [...trail.entries, fingerprint];
  let dropped = trail.dropped;
  if (entries.length > limits.head + limits.tail) {
    entries.splice(limits.head, 1); // the oldest entry of the tail section
    dropped += 1;
  }
  return { entries, dropped };
}

/**
 * @summary Creates a {@linkcode IFingerprint}, filling unspecified fields with defaults.
 *
 * @description
 * Defaults: `valueType` `'undefined'`, `timestamp` `Date.now()`, `componentId`
 * and `counter` and `message` `null`, `level` `'INFO'`.
 *
 * @example
 * Example 1: A delivery fingerprint
 * ```ts
 * packet.stamp(makeFingerprint('storage', 'delivered'));
 * ```
 *
 * @example
 * Example 2: A failure with details
 * ```ts
 * makeFingerprint('sync', 'failed', { level: 'ERROR', message: 'HTTP 503', componentId: 'pull' });
 * ```
 *
 * @param {string} subsystemId The subsystem that acted.
 * @param {string} actionName What happened.
 * @param {object} [options] Overrides for the other fields.
 * @returns {IFingerprint} The fingerprint.
 *
 * @public
 */
export function makeFingerprint(
  subsystemId: string,
  actionName: string,
  options: Partial<Omit<IFingerprint, 'subsystemId' | 'actionName'>> = {},
): IFingerprint {
  return {
    actionName,
    valueType: options.valueType ?? 'undefined',
    timestamp: options.timestamp ?? Date.now(),
    subsystemId,
    componentId: options.componentId ?? null,
    counter: options.counter ?? null,
    level: options.level ?? LOG_LEVEL.INFO,
    message: options.message ?? null,
  };
}

/**
 * @summary Builds a complete {@linkcode IPacketEnvelope} from an {@linkcode IOutgoingPacket}.
 *
 * @description
 * Assigns a new `messageId` and `spanId`, sets `source`, `scope` and
 * `timestamp` from `context`, and continues the trace of `draft.causedBy`
 * (same `traceId`, `parentSpanId` set to its `spanId`) or starts a new one.
 * Optional fields are only present when given. The trail starts empty.
 *
 * The kernel calls it for every packet a port sends. Call it directly to
 * build envelopes for transports or tests.
 *
 * @example
 * Example 1: A request envelope
 * ```ts
 * const envelope = createEnvelope(
 *   { eventId: 'storage:get', payload: { key: 'theme' }, target: 'storage' },
 *   { source: 'settings', scope: 'window', correlationId: crypto.randomUUID() },
 * );
 * ```
 *
 * @example
 * Example 2: Deterministic ids and time in a test
 * ```ts
 * let n = 0;
 * createEnvelope(draft, { source: 'a', scope: 'tab', ids: () => `id-${++n}`, now: () => 1_000 });
 * ```
 *
 * @template P The payload type.
 * @param {IOutgoingPacket<P>} draft What the sender provided.
 * @param {object} context The sender and its scope, an optional correlation id, and optional id and clock sources.
 * @returns {IPacketEnvelope<P>} The envelope.
 *
 * @public
 */
export function createEnvelope<P>(
  draft: IOutgoingPacket<P>,
  context: {
    readonly source: string;
    readonly scope: TScope;
    readonly ids?: TIdFactory;
    readonly now?: () => number;
    readonly correlationId?: string;
  },
): IPacketEnvelope<P> {
  const ids = context.ids ?? (() => crypto.randomUUID());
  const parent = draft.causedBy?.metadata;
  const metadata: IPacketMetadata = {
    messageId: ids(),
    source: context.source,
    target: draft.target ?? null,
    scope: context.scope,
    timestamp: (context.now ?? Date.now)(),
    traceId: parent?.traceId ?? ids(),
    spanId: ids(),
    ...(parent ? { parentSpanId: parent.spanId } : {}),
    ...(context.correlationId !== undefined ? { correlationId: context.correlationId } : {}),
    ...(draft.ttl !== undefined ? { ttl: draft.ttl } : {}),
    ...(draft.orderingKey !== undefined ? { orderingKey: draft.orderingKey } : {}),
    ...(draft.authToken !== undefined ? { authToken: draft.authToken } : {}),
  };
  return {
    eventId: draft.eventId,
    actionName: draft.actionName ?? draft.eventId,
    payload: draft.payload,
    importance: draft.importance ?? IMPORTANCE.MEDIUM,
    metadata,
    fingerprints: EMPTY_TRAIL,
  };
}
