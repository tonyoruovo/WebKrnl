/**
 * @fileoverview
 * @summary Scope relays: how broadcasts leave this tab, and how repeats are dropped when they come back.
 * @description
 * Page and Tab broadcasts stay in the realm. Window and Global broadcasts
 * also go to a **scope relay** (ARCHITECTURE §11.3, §11.4): the Window
 * client or the Global transport. The NotificationCenter hands each locally
 * sent broadcast of a relayed scope to the relay attached for that scope;
 * envelopes from other tabs come back through the Queue.
 *
 * A broadcast can arrive more than once (through the hub and the relay, or
 * a retried server push), so receivers keep a bounded memory of message ids
 * ({@linkcode createDeduplicator}).
 *
 * ```text
 *   local broadcast (scope window) --> NotificationCenter fan-out --> relay.publish(envelope)
 *   other tab --> relay --> Queue.ingest(envelope) --> deduplicate --> fan-out here
 *   ```
 *
 * @example
 * A relay that logs what leaves the tab
 * ```ts
 * const relay: ScopeRelay = { scope: 'window', publish: (envelope) => console.debug(envelope.eventId) };
 * ```
 *
 * @example
 * Dropping repeats
 * ```ts
 * const dedupe = createDeduplicator(1000);
 * if (!dedupe.seen(envelope.metadata.messageId)) deliver(envelope);
 * ```
 *
 * @author MathAid
 */
