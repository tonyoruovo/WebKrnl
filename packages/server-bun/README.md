# @webkrnl/server-bun

> **Release candidate (`0.1.0-rc.2`).** Not published yet. It ships with the next release (M18).

The **Bun binding** of [`@webkrnl/server-core`](../server-core/README.md). Bun serves web `Request` and `Response` objects, so the binding is small: it gives the sockets of Bun to the core, and the HTTP requests to `core.handleHttp`.

Design: [ARCHITECTURE §25.2](../../docs/ARCHITECTURE.md#252-the-runtime-bindings-cc-24).

## Installation

```json
{
  "dependencies": {
    "@webkrnl/core": "0.1.0-rc.2",
    "@webkrnl/server-core": "0.1.0-rc.2",
    "@webkrnl/server-bun": "0.1.0-rc.2"
  }
}
```

| Peer dependency        | Why                         |
| ---------------------- | --------------------------- |
| `@webkrnl/server-core` | The handler of the protocol |

## Usage

```ts
import { createServerCore } from '@webkrnl/server-core';
import { createBunHandlers } from '@webkrnl/server-bun';

const core = createServerCore({
  authenticate: async ({ token }) => (token ? await userOf(token) : null),
});
Bun.serve({
  port: 8080,
  ...createBunHandlers(core, { fallback: (request) => app.fetch(request) }),
});
```

`createBunHandlers(core, options)` returns `{ fetch, websocket }`:

- A request on `core.socketPath` becomes a socket of the core.
- A request on `core.httpPath` goes to `core.handleHttp` (the HTTP fallback).
- Another request goes to `fallback`, or gets `404`.
- A failed upgrade gets `400`.
- `websocket.maxPayloadLength` is `core.maxFrameBytes`. A binary frame is dropped.
- `ws.data` keeps the upgrade request and the connection of the core (`IBunSocketData`).

The package declares the few types of Bun that it uses, so it builds without the types of Bun.

## Tests

The M18 gate runs in the CI job "Bun smoke tests" (`bun run tests/bun/server.bun.ts`): the conformance runner against `Bun.serve`.
