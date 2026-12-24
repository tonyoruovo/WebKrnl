# @webkrnl/server-node

> **Release candidate (`0.1.0-rc.2`).** Not published yet. It ships with the next release (M18).

The **Node binding** of [`@webkrnl/server-core`](../server-core/README.md). It gives the sockets and the HTTP requests of a Node `http` or `https` server to the core. Node has no WebSocket server, so this package uses [`ws`](https://github.com/websockets/ws).

Design: [ARCHITECTURE §25.2](../../docs/ARCHITECTURE.md#252-the-runtime-bindings-cc-24).

## Installation

```json
{
  "dependencies": {
    "@webkrnl/core": "0.1.0-rc.2",
    "@webkrnl/server-core": "0.1.0-rc.2",
    "@webkrnl/server-node": "0.1.0-rc.2"
  }
}
```

| Dependency             | Why                                 |
| ---------------------- | ----------------------------------- |
| `@webkrnl/server-core` | The handler of the protocol (peer)  |
| `ws`                   | The WebSocket server (a dependency) |

## Usage

A server for WebKrnl, with your application on the other paths:

```ts
import { createServerCore } from '@webkrnl/server-core';
import { createNodeServer } from '@webkrnl/server-node';

const core = createServerCore({
  authenticate: async ({ token }) => (token ? await userOf(token) : null),
});
createNodeServer(core, { fallback: app }).listen(8080);
```

On a server that you made:

```ts
import { createServer } from 'node:http';
import { attachWebKrnl, createNodeHttpHandler } from '@webkrnl/server-node';

const handle = createNodeHttpHandler(core);
const server = createServer(async (req, res) => {
  if (!(await handle(req, res))) app(req, res);
});
const detach = attachWebKrnl(server, core);
server.listen(8080);
```

| Function                       | Does                                                                                         |
| ------------------------------ | -------------------------------------------------------------------------------------------- |
| `attachWebKrnl(server, core)`  | Accepts sockets on `core.socketPath` (the `upgrade` event). Returns the function that stops. |
| `createNodeHttpHandler(core)`  | `(req, res) => Promise<boolean>`: answers `core.httpPath/*`, and `false` for another path.   |
| `createNodeServer(core, opts)` | An `http` server with both. Another path goes to `fallback`, or gets `404`.                  |

- An upgrade on another path is left to the other listeners of `upgrade`, for example the hot reload of a dev server. Without another listener, it gets `404`.
- The largest frame and the largest HTTP body are `core.maxFrameBytes`. A larger body gets `413`.
- A body that a framework parsed already (`req.body`, for example from `express.json()`) is used as JSON.
- A poll stops when the client goes.
- `server.close()` does not close the core. At shutdown, call `core.close()` too.

## Tests

The tests run the conformance runner of `@webkrnl/transport/conformance` against a real server with real sockets (the M18 gate):

```bash
pnpm exec vitest run --project node packages/server-node
```
