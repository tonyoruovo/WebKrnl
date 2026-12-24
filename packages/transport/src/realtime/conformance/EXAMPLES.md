# Examples: the conformance runner of `@webkrnl/transport`

`runConformance` checks a server against the Global wire protocol (docs/WIRE-PROTOCOL.md). A backend team runs it in its own tests. `testEnvelope` makes the envelope that the runner sends, so a server test can send the same one.

## Make the envelope that the runner sends

<!-- example id="transport/realtime-conformance" runtime="any" -->

A server test checks that the server forwards a valid Global envelope. It builds the envelope with `testEnvelope`, so the test and the runner send the same shape.

```ts file=main.ts
import { testEnvelope } from '@webkrnl/transport/conformance';

const envelope = testEnvelope('global', 'chat:message') as {
  eventId: string;
  metadata: { scope: string; source: string; target: null };
};
console.log(envelope.eventId);
console.log(envelope.metadata.scope);
console.log(envelope.metadata.source);
console.log(String(envelope.metadata.target));
```

```text output
chat:message
global
conformance
null
```
