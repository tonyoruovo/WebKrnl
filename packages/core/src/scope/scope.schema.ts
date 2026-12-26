import { isOneOf } from '../shared/shared.schema';

import { RELATION_RANK, RELATIONS, SCOPES, WIRE_PROTOCOL_VERSION } from './scope.const';
import { ScopeViolationError } from './scope.error';
import type {
  IWireIssue,
  IWireParser,
  TCheck,
  TRelation,
  TScope,
  TWireEnvelope,
} from './scope.types';

/** @summary One issue at `path`. @internal */
function issue(path: readonly (string | number)[], message: string): IWireIssue[] {
  return [{ path, message }];
}

/** @summary A non-empty string. @internal */
const nonEmptyString: TCheck = (value, path) =>
  typeof value !== 'string'
    ? issue(path, 'Expected a string.')
    : value.length === 0
      ? issue(path, 'Expected a non-empty string.')
      : [];

/** @summary Any string, including empty. @internal */
const anyString: TCheck = (value, path) =>
  typeof value === 'string' ? [] : issue(path, 'Expected a string.');

/** @summary A finite number that is not negative. @internal */
const nonnegativeNumber: TCheck = (value, path) =>
  typeof value !== 'number' || !Number.isFinite(value)
    ? issue(path, 'Expected a number.')
    : value < 0
      ? issue(path, 'Expected a number that is not negative.')
      : [];

/** @summary A whole, positive number. @internal */
const positiveInt: TCheck = (value, path) =>
  typeof value !== 'number' || !Number.isInteger(value)
    ? issue(path, 'Expected an integer.')
    : value <= 0
      ? issue(path, 'Expected a positive integer.')
      : [];

/** @summary A whole number that is not negative. @internal */
const nonnegativeInt: TCheck = (value, path) =>
  typeof value !== 'number' || !Number.isInteger(value)
    ? issue(path, 'Expected an integer.')
    : value < 0
      ? issue(path, 'Expected an integer that is not negative.')
      : [];

/** @summary Exactly one value, by `===`. @internal */
function literal(expected: unknown): TCheck {
  return (value, path) =>
    value === expected ? [] : issue(path, `Expected ${JSON.stringify(expected)}.`);
}

/** @summary One of a fixed list of strings. @internal */
function oneOf(values: readonly string[]): TCheck {
  return (value, path) =>
    typeof value === 'string' && values.includes(value)
      ? []
      : issue(path, `Expected one of: ${values.join(', ')}.`);
}

/** @summary `check`, or `null`. @internal */
function nullable(check: TCheck): TCheck {
  return (value, path) => (value === null ? [] : check(value, path));
}

/** @summary `check`, or the key absent (`undefined`). A present `null` still fails `check`. @internal */
function optional(check: TCheck): TCheck {
  return (value, path) => (value === undefined ? [] : check(value, path));
}

/** @summary An object whose own keys each pass their own check; anything else at `value` fails as one issue. @internal */
function object(shape: Readonly<Record<string, TCheck>>): TCheck {
  return (value, path) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return issue(path, 'Expected an object.');
    }
    const found: IWireIssue[] = [];
    for (const [key, check] of Object.entries(shape)) {
      found.push(...check((value as Record<string, unknown>)[key], [...path, key]));
    }
    return found;
  };
}

/** @summary An array whose every item passes `item`; anything else at `value` fails as one issue. @internal */
function array(item: TCheck): TCheck {
  return (value, path) => {
    if (!Array.isArray(value)) return issue(path, 'Expected an array.');
    const found: IWireIssue[] = [];
    for (const [index, element] of value.entries()) found.push(...item(element, [...path, index]));
    return found;
  };
}

/**
 * @summary The wire schema of one fingerprint.
 * @description `isFingerprint` of the packet module uses it.
 * @internal
 */
export const fingerprintCheck = object({
  actionName: nonEmptyString,
  valueType: anyString,
  timestamp: nonnegativeNumber,
  subsystemId: nonEmptyString,
  componentId: nullable(anyString),
  counter: nullable(nonnegativeInt),
  level: oneOf(['DEBUG', 'INFO', 'WARN', 'ERROR', 'FATAL']),
  message: nullable(anyString),
});

/** @summary The wire schema of packet metadata. @internal */
const metadataCheck = object({
  messageId: nonEmptyString,
  source: nonEmptyString,
  target: nullable(nonEmptyString),
  scope: oneOf(SCOPES),
  timestamp: nonnegativeNumber,
  ttl: optional(positiveInt),
  correlationId: optional(nonEmptyString),
  traceId: nonEmptyString,
  spanId: nonEmptyString,
  parentSpanId: optional(nonEmptyString),
  orderingKey: optional(nonEmptyString),
  authToken: optional(nonEmptyString),
});

/**
 * @summary The wire schema of a fingerprint trail.
 * @description `isFingerprintTrail` of the packet module uses it.
 * @internal
 */
export const fingerprintTrailCheck = object({
  entries: array(fingerprintCheck),
  dropped: nonnegativeInt,
});

/**
 * @summary The structural check of a packet envelope, without the wire version `v`.
 * @description `isPacketEnvelope` of the packet module uses it. The payload is
 * not checked: it belongs to the schema of its event, not to the wire protocol.
 * @internal
 */
export const packetEnvelopeCheck = object({
  eventId: nonEmptyString,
  actionName: nonEmptyString,
  importance: oneOf(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']),
  payload: () => [],
  metadata: metadataCheck,
  fingerprints: fingerprintTrailCheck,
});

/** @summary The structural check: every field of an {@linkcode IPacketEnvelope} plus `v`. @internal */
const envelopeCheck: TCheck = (value, path) => {
  const issues = packetEnvelopeCheck(value, path);
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    issues.unshift(
      ...literal(WIRE_PROTOCOL_VERSION)((value as Record<string, unknown>).v, [...path, 'v']),
    );
  }
  return issues;
};

/**
 * @summary The schema of a version-1 wire envelope.
 *
 * @description
 * Validates every field of an {@linkcode IPacketEnvelope} plus the version field
 * `v`, and refuses an `authToken` on a broadcast (`target: null`). The payload
 * itself is not validated: it belongs to the event's own schema.
 *
 * Use it on a server, or in a conformance test, to validate envelopes without
 * this package's encode and decode helpers. It is a plain object with one
 * method, `safeParse`, not a dependency on a validation library — see
 * [docs/WIRE-PROTOCOL.md §1](../../../../docs/WIRE-PROTOCOL.md#1-the-envelope)
 * for the same schema written with Zod, Yup, `@arrirpc/schema` or Joi, if
 * your server would rather keep one of those.
 *
 * @example
 * Validating on a Node server
 * ```ts
 * const result = WireEnvelopeSchema.safeParse(JSON.parse(body));
 * if (!result.success) return reply.status(400).send(result.error.issues);
 * ```
 *
 * @public
 */
export const WireEnvelopeSchema: IWireParser = Object.freeze<IWireParser>({
  safeParse(value) {
    const issues = envelopeCheck(value, []);
    if (
      issues.length === 0 &&
      (value as { metadata: { target: unknown; authToken: unknown } }).metadata.target === null &&
      (value as { metadata: { target: unknown; authToken: unknown } }).metadata.authToken !==
        undefined
    ) {
      issues.push({
        path: ['metadata', 'authToken'],
        message: 'An elevation token must never be attached to a broadcast.',
      });
    }
    return issues.length === 0
      ? { success: true, data: value as TWireEnvelope }
      : { success: false, error: { issues } };
  },
});

/**
 * @summary Tells whether a broadcast in `scope` reaches a receiver at `relation`.
 *
 * @description
 * A broadcast reaches a receiver when the receiver is inside the boundary of
 * the broadcast's scope (which is always its sender's scope). Transports call
 * it to decide which subscribers get a copy.
 *
 * @example
 * Example 1: A page broadcast stays on its page
 * ```ts
 * reaches('page', 'same-page'); // true
 * reaches('page', 'same-tab');  // false
 * ```
 *
 * @example
 * Example 2: A global broadcast reaches other devices
 * ```ts
 * reaches('global', 'remote'); // true
 * ```
 *
 * @param {TScope} scope The broadcast's scope.
 * @param {TRelation} relation Where the receiver is, relative to the sender.
 * @returns {boolean} `true` when the receiver is inside the scope's boundary.
 *
 * @public
 */
export function reaches(scope: TScope, relation: TRelation): boolean {
  return RELATION_RANK[relation] <= SCOPES.indexOf(scope);
}

/**
 * @summary Enforces the send rule for one outgoing packet.
 *
 * @description
 * Requests and replies (packets with a `target`) pass unchecked: they may
 * cross scopes. A broadcast (`target: null`) must carry exactly its sender's
 * scope. The kernel calls this for every packet a port sends; a router or
 * transport that accepts envelopes from elsewhere should call it too.
 *
 * @example
 * Example 1: A request may cross scopes
 * ```ts
 * assertSendAllowed({ sender: 'ui', senderScope: 'page', packetScope: 'page', target: 'storage' });
 * ```
 *
 * @example
 * Example 2: Checking an envelope received from another realm
 * ```ts
 * const { source, scope, target } = envelope.metadata;
 * assertSendAllowed({ sender: source, senderScope: scopeOf(source), packetScope: scope, target });
 * ```
 *
 * @param {object} send The sender's id and scope, the packet's scope, and its target (`null` for a broadcast).
 * @throws {ScopeViolationError} When a broadcast's scope differs from its sender's scope.
 *
 * @public
 */
export function assertSendAllowed(send: {
  readonly sender: string;
  readonly senderScope: TScope;
  readonly packetScope: TScope;
  readonly target: string | null;
}): void {
  if (send.target !== null) return; // requests and replies may cross scopes
  if (send.packetScope !== send.senderScope) {
    throw new ScopeViolationError(
      `[${send.sender}] A ${send.senderScope}-scoped subsystem cannot broadcast in ${send.packetScope} scope.`,
    );
  }
}

/**
 * @summary Tells whether a value is a relation ({@linkcode TRelation}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isRelation('same-tab'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isRelation('same-device'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TRelation}.
 * @public
 */
export function isRelation(value: unknown): value is TRelation {
  return isOneOf(RELATIONS, value);
}
