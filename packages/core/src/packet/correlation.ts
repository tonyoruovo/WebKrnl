/**
 * @fileoverview
 * @summary Keeps a request's callbacks in the sender's realm until its reply arrives.
 * @description
 * Callbacks cannot cross `MessageChannel`, `BroadcastChannel`, `postMessage`
 * or the network. The sender registers them under a correlation id, sends
 * only the envelope, and settles them when the reply carrying the same id
 * comes back.
 *
 * ```text
 *   sender realm                                   other realm
 *   registry.register(id, callbacks)
 *   send({ ..., metadata: { correlationId: id } })  -->  handle
 *   registry.resolve(id, reply)                     <--  reply (same id)
 *   ```
 *
 * @example
 * Correlating requests over a raw port
 * ```ts
 * import { CorrelationRegistry } from '@webkrnl/core';
 *
 * const registry = new CorrelationRegistry();
 * port.onmessage = ({ data }) => registry.resolve(data.correlationId, data.result);
 *
 * function request(envelope: PacketEnvelope) {
 *   return new Promise((onComplete, onError) => {
 *     registry.register(envelope.metadata.correlationId!, { onComplete, onError });
 *     port.postMessage(envelope);
 *   });
 * }
 * ```
 *
 * @example
 * Failing everything when the connection drops
 * ```ts
 * socket.addEventListener('close', () => registry.rejectAll(new Error('Connection lost')));
 * ```
 *
 * @author MathAid
 */
