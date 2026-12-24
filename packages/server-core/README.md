# @webkrnl/server-core

> **Release candidate (`0.1.0-rc.2`).** Not published yet. It ships with the next release (M18).

The **server handler** of the Global wire protocol ([`docs/WIRE-PROTOCOL.md`](../../docs/WIRE-PROTOCOL.md)). It is runtime neutral: it uses `Request`, `Response` and timers, and no module of a runtime. A binding gives it the sockets and the HTTP requests of its runtime:

| Binding                   | Runtime            |
| ------------------------- | ------------------ |
| `@webkrnl/server-node`    | Node               |
| `@webkrnl/server-deno`    | Deno               |
| `@webkrnl/server-bun`     | Bun                |
| `@webkrnl/server-workers` | Cloudflare Workers |

The handler does two jobs of the protocol:

- **Global scope.** A broadcast on `platform:global` goes to the other connections of the same user.
- **The Window relay.** An envelope on `platform:window:<id>` goes to the other connections of the same user on the same window id.

Design: [ARCHITECTURE §25.1](../../docs/ARCHITECTURE.md#251-webkrnlserver-core-cc-23).

## Installation

```json
{
  "dependencies": {
    "@webkrnl/core": "0.1.0-rc.2",
    "@webkrnl/server-core": "0.1.0-rc.2"
  }
}
```

| Peer dependency | Why                                              |
| --------------- | ------------------------------------------------ |
| `@webkrnl/core` | The check of the envelope (`decodeWire`), timers |

## Usage

```ts
import { createServerCore } from '@webkrnl/server-core';

const core = createServerCore({
  // The handler has no fixed scheme: your code finds the user.
  authenticate: async ({ token, request }) => {
    if (!token) return null; // or read a cookie of `request`
    const user = await verifyAccessToken(token);
    return user ? { userId: user.id } : null;
  },
});
```

Then give the core to the binding of your runtime, for example `attachWebKrnl(httpServer, core)` of `@webkrnl/server-node`.

## Authentication

The handler finds the token in this order: the `Authorization: Bearer` header, the `access_token` query parameter, and the first `auth` frame of the socket (the default of `@webkrnl/transport`). Without a token, `authenticate` gets `token: null` and the request, so you can read a cookie or allow an anonymous session.

| Case                                      | Result                                                          |
| ----------------------------------------- | --------------------------------------------------------------- |
| `authenticate` returns `{ userId }`       | The socket works. The frames before it run in order.            |
| It returns `null`, or throws, for a token | The socket closes with code `4401`. An error goes to `onError`. |
| No identity after `authTimeoutMs` (5 s)   | The socket closes with code `4408`.                             |
| A second `auth` frame of another user     | The socket closes with code `4401`.                             |
| An HTTP request without an identity       | `401`                                                           |

A socket can send `ping` before it has an identity. It gets `pong`.

## The audience

| Topic                      | Goes to                                                                  |
| -------------------------- | ------------------------------------------------------------------------ |
| `platform:global`          | The other connections of the same user that subscribed                   |
| `platform:window:<id>`     | The other connections of the same user that subscribed to the same id    |
| Another topic (your topic) | The other subscribers with the same audience key: the user id by default |

The handler never sends a message back to its sender. The `audience` option changes the key of your topics, for example a room that many users share:

```ts
createServerCore({
  authenticate,
  audience: ({ topic, identity }) =>
    topic.startsWith('room:') && isMember(identity.userId, topic) ? topic : null,
});
```

`null` refuses the topic. A reserved topic always uses the user id.

## Reserved topics

For each `publish` on a reserved topic, the handler checks the envelope with `decodeWire` of `@webkrnl/core`, and checks that `metadata.scope` fits the topic. It refuses an envelope that fails: no forward, and no acknowledgement. It forwards the data exactly as it came, and it sends `{ "type": "ack", "data": "<messageId>" }` to the sender. A repeat is forwarded and acknowledged again, because receivers drop repeats.

## HTTP fallback

`core.handleHttp(request)` answers `POST /global/publish` and `GET /global/poll` (the paths of `httpPath`). It returns `null` for another path, so your framework can answer it:

```ts
const response = (await core.handleHttp(request)) ?? (await app(request));
```

The poll log keeps the last 1 000 envelopes for 60 s, in memory. A cursor is a number of the process. With many processes, use sticky sessions for the HTTP fallback.

## Many processes: the bus

Each core sends each accepted message to its bus, and delivers to its own connections what the bus gives back. The default bus is in memory, for one core. `createMemoryBus()` shares one bus between cores of one process. For many processes, implement `IServerBus` with your message broker:

```ts
import type { IServerBus } from '@webkrnl/server-core';

const bus: IServerBus = {
  publish: (message) => void publisher.publish('webkrnl', JSON.stringify(message)),
  subscribe: (listener) => {
    const handler = (_channel: string, text: string) => listener(JSON.parse(text));
    subscriber.on('message', handler);
    return () => subscriber.off('message', handler);
  },
};
const core = createServerCore({ authenticate, bus });
```

When `publish` rejects, the handler does not acknowledge the envelope, so the client sends it again.

## Options

| Option          | Default     | Purpose                                                       |
| --------------- | ----------- | ------------------------------------------------------------- |
| `authenticate`  | (required)  | Finds `{ userId }` for a token and a request, or `null`.      |
| `audience`      | the user id | The audience key of your topics, or `null` to refuse a topic. |
| `bus`           | in memory   | Carries messages between processes.                           |
| `socketPath`    | `/socket`   | The path of the socket, for the bindings.                     |
| `httpPath`      | `/global`   | The base path of the HTTP fallback.                           |
| `authTimeoutMs` | `5000`      | The time that a socket has to authenticate.                   |
| `pollTimeoutMs` | `25000`     | The longest wait of a poll.                                   |
| `maxFrameBytes` | `1048576`   | The largest frame. A larger frame closes the socket (`1009`). |
| `maxLog`        | `1000`      | The envelopes that the poll log keeps.                        |
| `logTtlMs`      | `60000`     | How long the poll log keeps an envelope.                      |
| `onError`       | none        | Gets the errors of your code, of the bus and of a socket.     |
| `now`           | `Date.now`  | The clock of the poll log.                                    |

## Conformance

The tests of this package run the conformance runner of `@webkrnl/transport/conformance` against the handler. Each binding runs it again on its own runtime.

```bash
pnpm exec vitest run --project node packages/server-core
```
