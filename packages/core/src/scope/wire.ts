/**
 * @fileoverview
 * @summary The Global-scope wire protocol: the versioned JSON form of a packet envelope.
 * @description
 * Implements docs/ARCHITECTURE.md §11.4. This project ships only the protocol
 * (this schema, its documentation and conformance fixtures); servers that
 * carry Global packets implement it. The checks are hand-written (no
 * validation library): each one is a function from a value and its path to a
 * list of {@linkcode WireIssue}s, the same shape `@webkrnl/settings` and
 * `@webkrnl/consent` already use for their own validation.
 *
 * ```json
 * { "v": 1, "eventId": "...", "actionName": "...", "importance": "HIGH",
 *   "payload": {}, "metadata": { "messageId": "...", "...": "..." },
 *   "fingerprints": { "entries": [], "dropped": 0 } }
 * ```
 *
 * Delivery is at least once: receivers deduplicate by `metadata.messageId`.
 * An elevation token (`metadata.authToken`) is never valid on a broadcast.
 *
 * @example
 * Sending a Global packet over a WebSocket
 * ```ts
 * import { encodeWire } from '@webkrnl/core';
 *
 * socket.send(encodeWire(envelope));
 * ```
 *
 * @example
 * Receiving one, rejecting anything malformed
 * ```ts
 * import { WireProtocolError, decodeWire } from '@webkrnl/core';
 *
 * socket.addEventListener('message', ({ data }) => {
 *   try {
 *     deliver(decodeWire(data));
 *   } catch (error) {
 *     if (error instanceof WireProtocolError) console.warn(error.message, error.issues);
 *   }
 * });
 * ```
 *
 * @throws {WireProtocolError} From {@linkcode encodeWire} and {@linkcode decodeWire} for anything that is not a valid version-1 envelope.
 * @see [docs/WIRE-PROTOCOL.md §1](../../../../docs/WIRE-PROTOCOL.md#1-the-envelope) for the same schema in Zod, Yup, `@arrirpc/schema` and Joi, for a server written in TypeScript.
 * @author MathAid
 */
