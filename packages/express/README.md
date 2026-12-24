# @webkrnl/express

> **Release candidate (`0.1.0-rc.2`).** Not published yet. It ships with the next release (M18).

The **Express wrapper** of [`@webkrnl/server-core`](../server-core/README.md). It adds only what Express needs to the binding of its runtime.

Design: [ARCHITECTURE §25.3](../../docs/ARCHITECTURE.md#253-the-framework-wrappers-cc-30).

## Installation

```json
{
  "dependencies": {
    "@webkrnl/core": "0.1.0-rc.2",
    "@webkrnl/server-core": "0.1.0-rc.2",
    "@webkrnl/express": "0.1.0-rc.2"
  }
}
```

| Dependency             | Why                                            |
| ---------------------- | ---------------------------------------------- |
| `@webkrnl/server-core` | The handler of the protocol (peer)             |
| `@webkrnl/server-node` | The socket and the HTTP handler of Node (peer) |

## Usage

```ts
import { createServerCore } from '@webkrnl/server-core';
import { createExpressWebKrnl } from '@webkrnl/express';

const core = createServerCore({
  authenticate: async ({ token }) => (token ? await userOf(token) : null),
});
const webkrnl = createExpressWebKrnl(core);
app.use(express.json());
app.use(webkrnl.middleware); // the HTTP fallback; other paths go to the next route
webkrnl.attach(app.listen(8080)); // the socket on /socket
```

- The middleware answers `<httpPath>/publish` and `<httpPath>/poll`, and calls `next()` for another path. An error goes to `next(error)`.
- It uses a body that `express.json()` read already. Put it after the body parser, or before: both work.
- `attach(server)` returns the function that stops accepting sockets. At shutdown, call `core.close()` too.
- The package does not depend on Express: the middleware has the shape that Express (and Connect) calls.

## Tests

CI installs Express beside the repository and runs the conformance runner against a real Express app (job "Framework wrappers").
