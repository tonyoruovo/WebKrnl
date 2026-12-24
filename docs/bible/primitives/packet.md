# Packet

A **packet** is a message between two subsystems. A subsystem never calls the code of another subsystem: it sends a packet, through the kernel, to the id of the other subsystem.

```text
Packet
 ├─ envelope    serializable: it crosses threads, tabs, origins and the network
 │   ├─ eventId, actionName, importance (CRITICAL, HIGH, MEDIUM, LOW)
 │   ├─ payload        read once for each delivery (packet.take())
 │   ├─ metadata       source, target (null for a broadcast), scope, timestamp, ttl,
 │   │                 correlationId, traceId, spanId, parentSpanId, orderingKey
 │   └─ fingerprints   a bounded trail of the steps of the packet
 └─ callbacks   local only: onComplete, onError, onLog
```

Design: [ARCHITECTURE §9 and §10](../../ARCHITECTURE.md#9-packets).

## The two kinds

- **A request** goes to one subsystem, which can be in any scope that the sender reaches. The reply comes back to the sender.
- **A broadcast** goes to every subscriber inside the scope of the sender (see [Scope](scope.md)).

## The rules

- **Read once.** `packet.take()` gives the payload. A second call throws `PayloadConsumedError`. A broadcast in the same realm gives each subscriber its own copy, made only when it reads.
- **Fingerprints.** Each subsystem adds a fingerprint at each step that it handles. The trail keeps the first 16 and the last 48 entries, and counts the others, so the origin and the result stay.
- **Traces.** A receiver in another tab, origin or device starts its own trail with the same `traceId`. The Logger joins the trails.
- **The router.** The kernel delivers packets in the same realm by default. In an application, the Queue routes them, with retries, priorities and dead letters, and it applies the rule of the scopes.
- A subsystem handles the packets for it in `receive(packet, ctx)`. A feature sends packets through the port of its parent.

## Examples that run

| Task                                    | Example                                                                        |
| --------------------------------------- | ------------------------------------------------------------------------------ |
| Ask for data, and announce a change     | [`core/request-and-broadcast`](../../../packages/core/src/packet/EXAMPLES.md)  |
| Check what a subsystem sends, in a test | [`core/test-recorded-packets`](../../../packages/core/src/testing/EXAMPLES.md) |
| Retry and keep dead letters             | The `EXAMPLES.md` of `packages/transport/src/queue`                            |
