# @webkrnl/server-deno

> **Release candidate (`0.1.0-rc.2`).** Not published yet. It ships with the next release (M18).

The **Deno binding** of [`@webkrnl/server-core`](../server-core/README.md). Deno serves web `Request` and `Response` objects, so the binding is small: it gives the sockets of Deno to the core, and the HTTP requests to `core.handleHttp`.

Design: [ARCHITECTURE §25.2](../../docs/ARCHITECTURE.md#252-the-runtime-bindings-cc-24).

## Installation

```json
{
  "dependencies": {
    "@webkrnl/core": "0.1.0-rc.2",
    "@webkrnl/server-core": "0.1.0-rc.2",
    "@webkrnl/server-deno": "0.1.0-rc.2"
  }
}
```

| Peer dependency        | Why                         |
| ---------------------- | --------------------------- |
| `@webkrnl/server-core` | The handler of the protocol |

## Usage

```ts
import { createServerCore } from '@webkrnl/server-core';
import { createDenoHandler } from '@webkrnl/server-deno';

const core = createServerCore({
  authenticate: async ({ token }) => (token ? await userOf(token) : null),
});
Deno.serve({ port: 8080 }, createDenoHandler(core, { fallback: (request) => app.fetch(request) }));
```

`createDenoHandler(core, options)` returns `(request) => Promise<Response>`:

- A request on `core.socketPath` becomes a socket of the core.
- A request on `core.httpPath` goes to `core.handleHttp` (the HTTP fallback).
- Another request goes to `fallback`, or gets `404`.
- A request on `socketPath` without `upgrade: websocket` gets `426`.
- Deno closes the upgrade request, so the binding gives the core a copy of its URL and headers (`authenticate` can still read a cookie).
- Outside Deno, an upgrade throws `DenoRuntimeError`. The HTTP fallback works on any runtime with `Request` and `Response`.

The package declares the few types of Deno that it uses, so it builds without the types of Deno.

## Tests

The M18 gate runs in the CI job "Deno smoke tests" (`tests/deno/server.deno.ts`): the conformance runner against `Deno.serve`.
