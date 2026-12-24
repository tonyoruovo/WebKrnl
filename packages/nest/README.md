# @webkrnl/nest

> **Release candidate (`0.1.0-rc.2`).** Not published yet. It ships with the next release (M18).

The **Nest wrapper** of [`@webkrnl/server-core`](../server-core/README.md). It adds only what Nest needs to the binding of its runtime.

Design: [ARCHITECTURE §25.3](../../docs/ARCHITECTURE.md#253-the-framework-wrappers-cc-30).

## Installation

```json
{
  "dependencies": {
    "@webkrnl/core": "0.1.0-rc.2",
    "@webkrnl/server-core": "0.1.0-rc.2",
    "@webkrnl/nest": "0.1.0-rc.2"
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
import { attachToNest, webkrnlProvider, WEBKRNL_CORE } from '@webkrnl/nest';

const core = createServerCore({
  authenticate: async ({ token }) => (token ? await userOf(token) : null),
});
const app = await NestFactory.create(AppModule);
attachToNest(app, core); // after create, before listen
await app.listen(3000);
```

- `attachToNest` adds a global middleware for the HTTP fallback (other paths go to the controllers), and attaches the socket to `app.getHttpServer()`. It works with the adapter of Express and with the adapter of Fastify.
- `webkrnlProvider(core)` is a value provider: add it to the `providers` of a module, and inject the core with `@Inject(WEBKRNL_CORE)`.
- The package has no decorator and does not depend on Nest.

## Tests

CI installs Nest beside the repository and runs the conformance runner against a real Nest app, with the adapter of Express and with the adapter of Fastify (job "Framework wrappers").
