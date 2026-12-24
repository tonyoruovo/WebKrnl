# @webkrnl/server-workers

> **Release candidate (`0.1.0-rc.2`).** Not published yet. It ships with the next release (M18).

The **Cloudflare Workers binding** of [`@webkrnl/server-core`](../server-core/README.md). An isolate of Workers does not share memory with another isolate, so the sockets of one audience must meet in one place. This binding sends the socket and the HTTP fallback from the Worker to a **Durable Object**, and the object runs one core.

Design: [ARCHITECTURE §25.2](../../docs/ARCHITECTURE.md#252-the-runtime-bindings-cc-24).

## Installation

```json
{
  "dependencies": {
    "@webkrnl/core": "0.1.0-rc.2",
    "@webkrnl/server-core": "0.1.0-rc.2",
    "@webkrnl/server-workers": "0.1.0-rc.2"
  }
}
```

## Usage

The module of the Worker:

```ts
import { createHubObject, createWorkersHandler } from '@webkrnl/server-workers';

export const WebKrnlHub = createHubObject((env) => ({
  authenticate: async ({ token }) => (token ? await verify(token, env.JWT_SECRET) : null),
}));

export default createWorkersHandler({ binding: 'WEBKRNL_HUB' });
```

The `wrangler` configuration:

```toml
[[durable_objects.bindings]]
name = "WEBKRNL_HUB"
class_name = "WebKrnlHub"

[[migrations]]
tag = "v1"
new_classes = ["WebKrnlHub"]
```

| Function                        | Does                                                                                                  |
| ------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `createHubObject(options)`      | The class of the Durable Object. It makes one core from the options (or a function of `env`).         |
| `createWorkersHandler(options)` | The `fetch` of the Worker. The paths of WebKrnl go to the object, other paths to `fallback` or `404`. |

- **Shards.** The default is one object (`'global'`) for every connection. `shard(request)` picks the object by a value that every request of an audience carries, for example the tenant in the host name. Connections of one user on two objects do not see each other.
- **Paths.** Give the same `socketPath` and `httpPath` to the handler and to the core.
- **No hibernation.** The object keeps its sockets and subscriptions in memory, so it does not use the hibernation API of Durable Objects.
- A missing binding throws `WorkersBindingError`. An upgrade outside Workers throws `WorkersRuntimeError`.

## Tests

The tests run the conformance runner of `@webkrnl/transport/conformance` through the `fetch` of the Worker to the object, with stand-ins for `WebSocketPair` and the namespace:

```bash
pnpm exec vitest run --project node packages/server-workers
```

CI also runs the gate on the runtime of Workers: `scripts/workerd-gate.ts` bundles `tests/workers/worker.ts`, runs it in Miniflare (`workerd`) with the Durable Object binding, and runs the conformance runner against it (the job "Workers gate (workerd)").
