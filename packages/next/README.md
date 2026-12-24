# @webkrnl/next

> **Release candidate (`0.1.0-rc.2`).** Not published yet. It ships with the next release (M18).

The **Next wrapper** of [`@webkrnl/server-core`](../server-core/README.md). It adds only what Next needs to the binding of its runtime.

Design: [ARCHITECTURE §25.3](../../docs/ARCHITECTURE.md#253-the-framework-wrappers-cc-30).

## Installation

```json
{
  "dependencies": {
    "@webkrnl/core": "0.1.0-rc.2",
    "@webkrnl/server-core": "0.1.0-rc.2",
    "@webkrnl/next": "0.1.0-rc.2"
  }
}
```

| Dependency             | Why                                |
| ---------------------- | ---------------------------------- |
| `@webkrnl/server-core` | The handler of the protocol (peer) |

## Usage

```ts
import { createServerCore } from '@webkrnl/server-core';
import { createNextHandlers } from '@webkrnl/next';

const core = createServerCore({
  authenticate: async ({ token }) => (token ? await userOf(token) : null),
});
// app/global/[...webkrnl]/route.ts
export const dynamic = 'force-dynamic'; // a poll must not be cached
export const { GET, POST } = createNextHandlers(core);
```

- `GET` and `POST` call `core.handleHttp`, and answer `404` for another path.
- **The socket.** A route handler of Next cannot accept a WebSocket. Run Next in a custom server with `@webkrnl/server-node` (`createNodeServer(core, { fallback: nextRequestHandler })`), or use the HTTP fallback alone.
- **Development.** Next loads the module again on each change. Keep one core on `globalThis`: `(globalThis as { webkrnl?: IServerCore }).webkrnl ??= createServerCore(options)`.
- **Serverless.** Each instance has its own core. Give the core a bus (Redis or similar), and keep the polls of a client on one instance.
- The package does not depend on Next.

## Tests

The tests serve the HTTP endpoints of the conformance runner with `GET` and `POST`, with the sockets on the same core in the process. A run inside a real Next app is not in CI.
