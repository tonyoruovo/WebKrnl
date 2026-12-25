# @webkrnl/transport

> **Release candidate (`0.1.0-rc.2`).** Not published yet. It ships with the next release, and it replaces `@webkrnl/hub`, `@webkrnl/notification`, `@webkrnl/queue`, `@webkrnl/realtime` and `@webkrnl/network`.

The **Transport group** of WebKrnl: one unit, `transport`, with five members (ARCHITECTURE §26.3). Each member is a subsystem with its own scope and its own packets, and the kernel addresses it by its full id. The Queue and the Notification Center are centralized, so the group is centralized: it starts first, and it cannot be disabled or unloaded. The other members can be disabled one by one.

| Member              | Full id                  | Kind        | What it does                                                          |
| ------------------- | ------------------------ | ----------- | --------------------------------------------------------------------- |
| Queue               | `transport/queue`        | centralized | Admission, priority, retry and dead letters: the router of the kernel |
| Notification Center | `transport/notification` | centralized | The fan-out of broadcasts, subscriptions and access control           |
| Hub                 | `transport/window`       | featurized  | Window scope across the subdomains of a site (the Window transport)   |
| Realtime            | `transport/realtime`     | featurized  | Sockets, topics, presence and the Global transport                    |
| Network             | `transport/network`      | featurized  | Requests with retry, deduplication, caching and interceptors          |

Design: [ARCHITECTURE §26.3](../../docs/ARCHITECTURE.md#263-the-groups-cc-19).

## Installation

```json
{
  "dependencies": {
    "@webkrnl/core": "0.1.0-rc.2",
    "@webkrnl/transport": "0.1.0-rc.2"
  }
}
```

`@webkrnl/core` is a peer dependency.

| Entry point                          | What it is                                  |
| ------------------------------------ | ------------------------------------------- |
| `@webkrnl/transport`                 | The group and every member                  |
| `@webkrnl/transport/realtime-worker` | The worker entry of the socket of Realtime  |
| `@webkrnl/transport/conformance`     | The conformance runner of the wire protocol |

## Usage

`@webkrnl/platform` builds the group with its option `transport` (`{ queue, notification, hub, realtime, network }`) and gives the router to the kernel. Without the platform:

```ts
import { Kernel } from '@webkrnl/core';
import { createTransport } from '@webkrnl/transport';

const transport = createTransport({ network: { baseUrl: 'https://api.example/' } });
const kernel = new Kernel([transport.subsystem], { router: transport.router });
await kernel.start();
await kernel.controls['transport/network']?.commands.get('/feed');
```

| Option         | Default      | Purpose                                                              |
| -------------- | ------------ | -------------------------------------------------------------------- |
| `queue`        | the defaults | The options of the Queue. The Notification Center gives the fan-out. |
| `notification` | the defaults | The options of the Notification Center.                              |
| `hub`          | none         | The options of the hub. Without them, the group has no hub.          |
| `realtime`     | none         | The options of Realtime. Without them, the group has no Realtime.    |
| `network`      | the defaults | The options of Network, or `false` to leave it out.                  |
| `features`     | none         | More members from the application (subsystem definitions).           |

The sections below are the documents of each member.

## Queue (`transport/queue`)

The **Queue**: the platform's packet router. It is a centralized subsystem (id `queue`, Tab scope), and its `router` replaces the kernel's direct router, so every packet a subsystem sends goes through it. The Queue owns **scheduling**:

- **admission**: asks Device (`@webkrnl/state`) whether the packet's importance is accepted now, and registers it as pending work until it settles;
- **priorities**: `CRITICAL` > `HIGH` > `MEDIUM` > `LOW`, first in first out within a tier; `CRITICAL` packets are dispatched at once and never refused for depth;
- **ordering**: packets that share an `orderingKey` are delivered one at a time, in order;
- **retries**: a packet whose target is not running (waiting, starting, suspended or failed) is retried with backoff;
- **dead letters**: packets that run out of retries or expire are kept and can be replayed. When Storage runs, they are also kept in the collection `queue.dead-letters`, so they survive a reload;
- **trails**: every settled packet is recorded with its full fingerprint trail.

The kernel owns delivery, and the Notification Center (`@webkrnl/transport`) owns broadcast fan-out. Design: [ARCHITECTURE §10.1](../../docs/ARCHITECTURE.md#101-how-the-three-centralized-subsystems-fit-together-m3) and the amended [Queue proposal](../../old-docs/proposals/queue_PROPOSAL.md).

### Entry points

| Import               | Contents                                                                                                                            |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `@webkrnl/transport` | `createQueue`, `QUEUE_ID`, `QueueRejectedError`, and the types `IQueueOptions`, `IQueueControl`, `ISettledPacket`, `IDeadLetter`, … |

### Usage

```ts
import { Kernel } from '@webkrnl/core';
import { createDevice } from '@webkrnl/state';
import { createNotificationCenter } from '@webkrnl/transport';
import { createQueue } from '@webkrnl/transport';

const notification = createNotificationCenter();
const queue = createQueue({ fanOut: notification.fanOut });

const kernel = new Kernel(
  [createDevice(), queue.subsystem, notification.subsystem, ...subsystems],
  { router: queue.router },
);
await kernel.start();
```

Subsystems do not talk to the Queue directly; they use their port, and the packet's fields steer scheduling:

```ts
await ctx.port.send({
  eventId: 'chat:message',
  payload,
  target: 'sync',
  importance: 'HIGH',
  orderingKey: `conversation:${id}`, // keeps one conversation's messages in order
  ttl: 10_000, // dead-lettered if not delivered within 10 s
});
```

Application code watches and steers it through the control interface:

```ts
import type { IQueueControl } from '@webkrnl/transport';

const { commands, views } = kernel.unit<IQueueControl>('queue').control!;
views.state.subscribe(() => console.log(views.state.getSnapshot())); // depth, inFlight, ...
await commands.bindDeadLetterSink((letter) => storage.commands.append('dead-letters', letter));
commands.replay(messageId);

// Broadcasts from other tabs (the Window transport calls this): deduplicated, then fanned out here.
await commands.ingest(envelope);

// `views.trails` keeps the last `trailHistory` packets; observe to see every one (the Logger does).
const stop = commands.observe((settled) => archive(settled));
```

### Behaviour

| Situation                                              | Result                                                                           |
| ------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Sign-out, or another user signs in (ARCHITECTURE §5.1) | The dead letters are wiped, in memory, in the late-binding buffer and in Storage |
| A broadcast outside its sender's scope                 | `QueueRejectedError` (`scope`)                                                   |
| Device does not admit the importance                   | `QueueRejectedError` (`admission`)                                               |
| `maxDepth` packets are waiting (not for `CRITICAL`)    | `QueueRejectedError` (`overflow`)                                                |
| The target is waiting, starting, suspended or failed   | Retried with backoff (`retry-scheduled`, WARN); a dead letter at the end         |
| The target is destroyed                                | A dead letter                                                                    |
| The packet's `ttl` has passed                          | A dead letter (`expired`)                                                        |
| The target throws                                      | `failed` (ERROR); the error goes back to the sender; not retried                 |
| The target is unknown, a feature, or has no `receive`  | `failed`; not retried                                                            |
| The Queue is suspended                                 | Packets wait; nothing is dispatched until it resumes                             |
| The Queue is destroyed                                 | Waiting packets, and any sent later, get `QueueRejectedError` (`stopped`)        |
| Storage starts (or the page reloads with Storage)      | Stored dead letters come back into `deadLetters`; new ones are stored            |
| A dead letter is replayed                              | It is also deleted from Storage                                                  |

A completed request's trail reads `sent`, `enqueued`, `dispatched`, `delivered` (by the target), then whatever the target stamped, then `completed`. A broadcast's deliveries are recorded by the Notification Center.

Without Device in the kernel, every packet is admitted. Without a `fanOut`, broadcasts go to the kernel's direct broadcast.

### Options

| Option                 | Default                                                       | Purpose                                                                                                                                                                           |
| ---------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fanOut`               | `kernel.broadcast`                                            | Where broadcasts go (the Notification Center's).                                                                                                                                  |
| `retry`                | `{ retries: 3, baseMs: 100, strategy: 'exponential-jitter' }` | The retries of a packet whose target is not running (`IRetryOptions` of `@webkrnl/core`). The old options `maxRetries`, `retryBaseMs` and `retryStrategy` are deprecated (CC-09). |
| `maxDepth`             | `1000`                                                        | Waiting packets before non-critical ones are refused.                                                                                                                             |
| `maxActive`            | `8`                                                           | Packets dispatched at the same time.                                                                                                                                              |
| `deadLetterCapacity`   | `100`                                                         | Dead letters kept in memory, buffered and stored.                                                                                                                                 |
| `persistDeadLetters`   | `true`                                                        | Keep dead letters in Storage when Storage runs. Set `false` to bind your own sink.                                                                                                |
| `trailHistory`         | `50`                                                          | Settled packets kept in `views.trails`.                                                                                                                                           |
| `scheduler`            | `createScheduler()`                                           | Runs non-critical dispatches.                                                                                                                                                     |
| `now`, `random`, `ids` | the kernel clock, random and id sources                       | Clock, jitter and span ids. Deprecated: give them to the kernel (CC-09).                                                                                                          |

### Testing

```bash
pnpm exec vitest run --project node packages/transport
```

## Notification Center (`transport/notification`)

The **Notification Center**: the platform's broadcast router. It is a centralized subsystem (id `notification`, Tab scope) that owns **routing only** (amendment A10):

- the **event registry**, with access control: who may publish an event, who may receive it;
- **subscriptions**: subsystems that list an event in `subscribes`, plus programmatic subscriptions for adapters and UI code;
- a **circuit breaker** per subscriber, so one that keeps failing stops slowing every broadcast down;
- **history**: the last broadcasts, each with its deliveries and one full fingerprint trail.

It has no queue and no retries: the Queue (`@webkrnl/transport`) schedules every packet and hands broadcasts to `fanOut`. Design: [ARCHITECTURE §10.1](../../docs/ARCHITECTURE.md#101-how-the-three-centralized-subsystems-fit-together-m3) and the amended [Notification proposal](../../old-docs/proposals/notification_PROPOSAL.md).

### Usage

```ts
import { Kernel } from '@webkrnl/core';
import { createNotificationCenter } from '@webkrnl/transport';
import { createQueue } from '@webkrnl/transport';

const notification = createNotificationCenter({
  events: [
    { eventId: 'auth:login', publishers: ['auth'] },
    { eventId: 'ui:page-view', subscribers: ['analytics'] },
  ],
});
const queue = createQueue({ fanOut: notification.fanOut });

const kernel = new Kernel([queue.subsystem, notification.subsystem, ...subsystems], {
  router: queue.router,
});
```

A subsystem receives a broadcast by listing it and handling it in `receive`; each subscriber gets its own copy of the payload:

```ts
defineSubsystem({
  id: 'audit',
  subscribes: ['auth:login'],
  receive: (packet) => record(packet.take()),
  // ...
});
```

Application code subscribes through the control interface:

```ts
import type { INotificationControl } from '@webkrnl/transport';

const { commands, views } = kernel.unit<INotificationControl>('notification').control!;
const stop = commands.subscribe('auth:login', (payload) => showWelcome(payload), {
  subscriber: 'ui',
  maxExecutions: 1,
});
views.history.subscribe(() => console.table(views.history.getSnapshot()));

// Window and Global broadcasts sent from this tab also go to the relay attached for their scope
// (the Window transport attaches itself; see @webkrnl/transport).
const detach = commands.attachRelay({ scope: 'window', publish: (envelope) => send(envelope) });

// The history keeps the last `historySize` records; observe to see every one.
const stopObserving = commands.observe((record) => archive(record));
```

### Behaviour

| Situation                                        | Result                                                                                 |
| ------------------------------------------------ | -------------------------------------------------------------------------------------- |
| The source is not in the event's `publishers`    | `BroadcastRejectedError`; recorded as `rejected`                                       |
| `strict: true` and the event is not registered   | `BroadcastRejectedError`                                                               |
| A subscriber is not in the event's `subscribers` | Not delivered                                                                          |
| A subscriber throws                              | Recorded as `failed`; the broadcast and the sender are unaffected                      |
| `failureThreshold` failures in a row             | The subscriber's circuit opens and it is `skipped` until `resetTimeoutMs` passes       |
| The sender subscribes to its own event           | It does not receive its own broadcast                                                  |
| A broadcast from another tab (`remote: true`)    | Delivered to every subscriber, including one with the sender's id; never relayed again |

Each history record's trail is the sender's fingerprints, then `fanned-out`, then one entry per delivery (`delivered`, `failed` or `skipped`, with the subscriber as `componentId`).

### Options

| Option             | Default                        | Purpose                                              |
| ------------------ | ------------------------------ | ---------------------------------------------------- |
| `events`           | `[]`                           | Events to register up front.                         |
| `strict`           | `false`                        | Refuse broadcasts of unregistered events.            |
| `historySize`      | `100`                          | Broadcasts kept in the history.                      |
| `failureThreshold` | `3`                            | Failures that open a subscriber's circuit.           |
| `resetTimeoutMs`   | `30000`                        | How long a circuit stays open.                       |
| `now`              | the kernel clock (`ctx.now()`) | Clock. Deprecated: give `now` to the kernel (CC-09). |

### Testing

```bash
pnpm exec vitest run --project node packages/transport
```

## Hub (the Window transport) (`transport/window`)

**Window scope**: broadcasts that reach every tab of a site, across its subdomains, in one browser session. `BroadcastChannel` and IndexedDB stop at the origin, and `a.example.com` and `b.example.com` are different origins, so Window scope needs:

- a **hub page** on the apex (`https://example.com/__platform/hub.html`), which every subdomain tab frames, and whose `BroadcastChannel` they share;
- a **relay** where the browser partitions that hub. **WebKit (Safari, and every browser on iOS) does**: its framed hubs are keyed by the top-level origin, so `a.` and `b.` never meet through it ([spike](../../spikes/m5-hub/FINDINGS.md)). The relay is the Global transport of `@webkrnl/transport` (option `global`): when Realtime runs with it, the window transport takes the relay by itself. Without it, Window scope on WebKit reaches the tabs of one origin, and the client says so.

The client detects which case it is in, uses the relay only when needed, and delivers each broadcast once. Design: [ARCHITECTURE §11.3](../../docs/ARCHITECTURE.md#113-window-scope-the-hub-and-the-relay) (amendment A11).

### Entry points

| Import               | Contents                                                                                                                               |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `@webkrnl/transport` | `createWindowTransport`, `createWindowClient`, `renderHubPage`, `iframeLink`, `channelLink`, the window cookie, `originAllowed`, types |

### Usage

Register the Window transport with the kernel, next to the Queue and the NotificationCenter. Subsystems with `scope: 'window'` then broadcast to every tab:

```ts
import { createWindowTransport } from '@webkrnl/transport';

const kernel = new Kernel(
  [
    createDevice(),
    queue.subsystem,
    notification.subsystem,
    createWindowTransport({ hubUrl: 'https://example.com/__platform/hub.html' }),
    createConsent(), // Window scope: decisions are shared by every tab
    ...subsystems,
  ],
  { router: queue.router },
);
```

| Where the app runs        | Option               | Mode                                 |
| ------------------------- | -------------------- | ------------------------------------ |
| On subdomains of one site | `hubUrl` on the apex | `iframe`                             |
| On the apex itself        | the same `hubUrl`    | `direct` (no iframe)                 |
| On a single origin        | no `hubUrl`          | `single-origin` (no hub page needed) |

Reading the state:

```ts
import type { IWindowTransportControl } from '@webkrnl/transport';

const { views } = kernel.unit<IWindowTransportControl>('window').control!;
views.state.getSnapshot();
// { mode: 'iframe', connection: 'connected', hub: 'shared', relay: 'none', reach: 'site', ... }
```

`reach` is `site` when every tab of the site is reached (the hub is shared, the relay is connected, or the app has one origin), `origin` when only this origin's tabs are (a partitioned hub and no relay), and `unknown` until a second origin has connected.

### Deploying the hub page on the apex

1. **Render the page at build time** and publish it on the apex:

   ```ts
   import { writeFile } from 'node:fs/promises';
   import { renderHubPage } from '@webkrnl/transport';

   const page = await renderHubPage({
     allowedOrigins: ['https://example.com', 'https://*.example.com'],
   });
   await writeFile('public/__platform/hub.html', page.html);
   console.log(page.csp); // the header value for step 2
   ```

   `allowedOrigins` lists who may frame the hub and talk to it: exact origins, or `https://*.example.com` for every subdomain.

2. **Serve it with these headers**, on that path only:

   ```text
   Content-Security-Policy: default-src 'none'; script-src 'sha256-…'; frame-ancestors https://example.com https://*.example.com
   ```

   Use `page.csp` as is: it holds the hash of the page's one inline script, so re-render (and update the header) whenever the package or the allowlist changes.

3. **Do not send `X-Frame-Options`** on that path. `SAMEORIGIN` would block every subdomain, because subdomains are different origins; `frame-ancestors` does the job instead.

4. **Keep the path stable** (default `/__platform/hub.html`) and give every client the same `hubUrl` and `channel`.

The client also writes one session cookie, `__platform_window`, for the apex domain (`Domain=example.com; Path=/; SameSite=Lax; Secure`). It holds a random window id and the hub's partition state, nothing personal; it is strictly necessary for Window scope.

### Recommended flow

1. **Never send secrets through Window scope.** Every allowed origin of the site gets a Window broadcast. Auth sends only the status and the user id; each subdomain gets its own tokens from the server, with the session cookie on the apex domain (see the Auth README).
2. **Keep the origin allowlist short**: only your own subdomains. The hub page refuses every other origin.
3. **Serve the hub page with its CSP** (`frame-ancestors` with your subdomains) and without `X-Frame-Options`, on the path that `renderHubPage` expects.

### Behaviour

| Situation                                                | Result                                                                                         |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| A Window broadcast from this tab                         | Sent through the hub; also through the relay while the hub is not known to be `shared`         |
| The same broadcast arrives through the hub and the relay | Delivered once (deduplicated by `messageId`)                                                   |
| A broadcast from another tab                             | Handed to the Queue's `ingest`, then fanned out here, even to a subsystem with the sender's id |
| The hub does not answer (missing page, blocked framing)  | `connection: 'disconnected'`; reconnects with backoff; failure reported                        |
| The hub stops answering heartbeats                       | Reconnects with backoff                                                                        |
| A message from an origin outside the allowlist           | Ignored by the hub; the client accepts messages only from its own hub frame                    |
| Broadcasts sent while connecting                         | Buffered (`bufferSize`), sent once connected                                                   |
| No Queue running                                         | Arrivals are counted as `dropped`                                                              |

### Options (`createWindowTransport`, `createWindowClient`)

| Option        | Default                                                              | Purpose                                                                                                             |
| ------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `hubUrl`      | none                                                                 | The hub page on the apex. Leave it out for a single-origin app.                                                     |
| `channel`     | `__platform_window`                                                  | The `BroadcastChannel` name; must match `renderHubPage`'s.                                                          |
| `relay`       | from Realtime                                                        | The relay for partitioned browsers. By default, the Window relay of Realtime's Global transport, when there is one. |
| `timeoutMs`   | `5000`                                                               | Wait for the hub's `welcome` and for each `pong`.                                                                   |
| `heartbeatMs` | `10000`                                                              | How often the hub is pinged.                                                                                        |
| `retry`       | `{ retries: Infinity, baseMs: 500, strategy: 'exponential-jitter' }` | The reconnections (`IRetryOptions` of `@webkrnl/core`). `retryBaseMs` is deprecated (CC-09).                        |
| `bufferSize`  | `100`                                                                | Broadcasts held while connecting.                                                                                   |

### Testing

```bash
pnpm exec vitest run --project node packages/transport
BROWSERS=chrome,webkit pnpm test:e2e     # real browsers, several origins
```

## Realtime (`transport/realtime`)

The **Realtime** subsystem (id `realtime`, featurized, Tab scope, no required dependency). It keeps one WebSocket for many topics:

- **A worker socket**: the processor `socket` owns the WebSocket in a **dedicated worker**, then on the main thread (failover). Heartbeats stay on time when the page is busy.
- **Reconnects**: a dropped socket reconnects with backoff while the platform is online. Going online reconnects at once. `retry.retries` limits the attempts.
- **Heartbeats**: a `ping` every `heartbeatMs`; no `pong` in time closes the socket and reconnects.
- **Topics**: many topics share one socket. Every topic subscribes again after a reconnect.
- **Publish buffer**: messages published while disconnected go out after the next open (bounded).
- **Presence**: `presence` frames keep a map of peers; peers without news become `offline`.
- **Auth**: with `auth: 'message'` (recommended) or `'query'`, the access token of Auth reaches the server, and a new token reconnects.
- **Pluggable protocol**: JSON frames by default; `protocol: { encode, decode }` for another server (portable functions).
- **The Global transport** (option `global`): Global broadcasts reach the other devices and sessions of the user through your server, and the Window relay carries Window broadcasts where the browser partitions the hub. See [The Global transport](#the-global-transport).

Design: [ARCHITECTURE §19.4](../../docs/ARCHITECTURE.md#194-realtime) and the amended [Realtime proposal](../../old-docs/proposals/realtime_PROPOSAL.md). The Global transport: [ARCHITECTURE §20](../../docs/ARCHITECTURE.md#20-global-scope-m8) and the [wire protocol](../../docs/WIRE-PROTOCOL.md).

### Entry points

| Import                               | Contents                                                                                       |
| ------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `@webkrnl/transport`                 | `createRealtime`, `createSocketProcessor`, `JSON_PROTOCOL`, and the types                      |
| `@webkrnl/transport/realtime-worker` | The worker entry. It serves the socket processor. You do not import it yourself.               |
| `@webkrnl/transport/conformance`     | `runConformance`: checks your server against the [wire protocol](../../docs/WIRE-PROTOCOL.md). |

### Usage

```ts
import { createRealtime, type IRealtimeControl } from '@webkrnl/transport';

const kernel = new Kernel(
  [
    ...centralized,
    createAuth({ handlers }),
    createRealtime({ url: 'wss://rt.shop.example/socket', auth: 'message' }),
  ],
  {
    router: queue.router,
  },
);
await kernel.start();

const { commands, views } = kernel.unit<IRealtimeControl>('realtime').control!;
const stop = commands.subscribe('orders:u1', (data) => refreshOrders(data));
await commands.publish('chat:42', { text: 'hi' });
commands.presence('u2')?.status; // 'online'
```

### The default protocol

```text
  client --> server   {"type":"subscribe","topic":"chat"}   {"type":"unsubscribe","topic":"chat"}
                      {"type":"publish","topic":"chat","data":...}   {"type":"ping"}   {"type":"auth","data":"<token>"}
  server --> client   {"type":"message","topic":"chat","data":...}   {"type":"pong"}   {"type":"ping"}
                      {"type":"presence","data":{"peer":"u2","status":"away"}}
```

### The Global transport

With the option `global`, Realtime adds the feature `realtime/global`. It uses the same socket and two reserved topics: `platform:global` and `platform:window:<windowId>`. Your server forwards them by the rules of [docs/WIRE-PROTOCOL.md](../../docs/WIRE-PROTOCOL.md).

```ts
const realtime = createRealtime({
  url: 'wss://rt.shop.example/socket',
  auth: 'message',
  global: { http: 'https://rt.shop.example/global' }, // the HTTP fallback is optional
});
const kernel = new Kernel(
  [
    ...centralized,
    createAuth({ handlers }),
    createNetwork(),
    realtime,
    createWindowTransport({ hubUrl }),
  ],
  {
    router: queue.router,
  },
);

// A Global broadcast now reaches every device of the user.
await port.send({ eventId: 'settings:changed', payload: { theme: 'dark' } });
```

- **Send**: each Global broadcast goes into an outbox (memory, and Storage `realtime.global-outbox` when Storage runs). It leaves the outbox when the server acknowledges it. Without an ack within `ackTimeoutMs`, or after a reconnect, it goes again.
- **Receive**: each envelope is checked (`decodeWire`) and handed to the Queue's `ingest`, which drops repeats. The envelopes of this tab are dropped.
- **HTTP fallback**: while the socket cannot open, the transport publishes and long-polls through Network (`POST <http>/publish`, `GET <http>/poll`).
- **The Window relay**: the window transport of `@webkrnl/transport` takes `commands.windowRelay()` from Realtime by itself, and uses it where the hub is partitioned (Safari and iOS).

Check your server with the conformance runner:

```ts
import { runConformance } from '@webkrnl/transport/conformance';

const results = await runConformance({ url: 'wss://staging.shop.example/socket', token });
```

### Recommended flow

1. **Use `wss://` only.**
2. **Authenticate with `auth: 'message'`.** The access token goes in the first frame, `{ "type": "auth", "data": "<token>" }`. With `'query'`, the token is in the URL, and URLs end up in the logs of servers and proxies. The server closes a socket that sends no valid `auth` frame within a few seconds.
3. **Let the token rotate.** When Auth refreshes the token, Realtime opens the socket again with the new one. The server should also close sockets whose token expired, and Realtime reconnects.
4. **Check the topic on the server.** A subscription is a request: the server allows only the topics that the user may read (for example, `orders:<own id>`).
5. **Do not cache socket messages.** Use them to refresh data through Network or Sync, which apply the cache and persistence rules.
6. **Keep the defaults for heartbeats** (25 s, with a 10 s timeout). Mobile networks drop idle sockets without a close frame.

### Behaviour

| Situation                                              | Result                                                                                                                                                                            |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sign-out, or another user signs in (ARCHITECTURE §5.1) | The buffered publishes, the presence and the Global outbox (memory and Storage) are wiped. The listeners stay (they belong to the app). The socket opens again with the new token |
| The socket drops                                       | `reconnecting`, backoff, then `open`; every topic subscribes again                                                                                                                |
| No `pong` within `heartbeatTimeoutMs`                  | The socket closes and reconnects                                                                                                                                                  |
| The platform goes offline                              | The socket closes; no reconnect attempts until online                                                                                                                             |
| `publish` while disconnected                           | Buffered; the oldest is dropped when full (`state.dropped`)                                                                                                                       |
| `retry.retries` reached                                | `closed`, `lastError: 'Gave up after N attempts.'` until `connect()`                                                                                                              |
| The Auth token changes                                 | The socket opens again with the new token                                                                                                                                         |
| No `Worker` (or it fails)                              | The socket runs on the main thread                                                                                                                                                |
| Global: no ack in time, or a reconnect                 | The envelope goes again; receivers drop repeats                                                                                                                                   |
| Global: an envelope expires (`ttl`)                    | Dropped from the outbox (`dropped`)                                                                                                                                               |
| Global: the outbox is full (`maxOutbox`)               | The oldest envelope is dropped (`dropped`)                                                                                                                                        |
| Global: an invalid envelope arrives                    | Dropped (`dropped`), never delivered                                                                                                                                              |
| Global: the socket cannot open                         | The HTTP fallback, when `global.http` is set                                                                                                                                      |

### Options

| Option               | Default                                                              | Purpose                                                                                                         |
| -------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `url`                | (required)                                                           | The socket server.                                                                                              |
| `hosts`              | `['dedicated', 'virtual']`                                           | The hosts of the socket processor.                                                                              |
| `socket`             | `WebSocket`                                                          | A socket factory on the main thread (tests).                                                                    |
| `protocol`           | JSON frames                                                          | `{ encode, decode }`, self-contained functions.                                                                 |
| `auth`               | `false`                                                              | `'query'` or `'message'` sends the token of Auth.                                                               |
| `autoConnect`        | `true`                                                               | Connect at start.                                                                                               |
| `heartbeatMs`        | `25_000`                                                             | The time between pings.                                                                                         |
| `heartbeatTimeoutMs` | `10_000`                                                             | The wait for a pong.                                                                                            |
| `retry`              | `{ retries: Infinity, baseMs: 500, strategy: 'exponential-jitter' }` | The reconnections (`IRetryOptions` of `@webkrnl/core`). `maxAttempts` and `retryBaseMs` are deprecated (CC-09). |
| `publishBuffer`      | `100`                                                                | Messages kept while disconnected.                                                                               |
| `presenceTimeoutMs`  | `60_000`                                                             | When a silent peer becomes `offline`.                                                                           |
| `global`             | none                                                                 | Turns on the Global transport: `{ http?, ackTimeoutMs = 10_000, maxOutbox = 500, pollTimeoutMs = 25_000 }`.     |

### Testing

```bash
pnpm exec vitest run --project node packages/transport
BROWSERS=chrome,webkit pnpm exec vitest run --project browser packages/transport
```

The browser tests run the socket in a real dedicated worker against `scripts/test-ws-server.ts`, and run `runConformance` against that server. In Node, `test/global-server.ts` is an in-memory Global server with faults (dropped acks, repeats, refused sockets).

## Network (`transport/network`)

The **Network** subsystem (id `network`, featurized, Tab scope, no required dependency). It sends the HTTP requests of every subsystem and of the app:

- **Timeouts**: each request has one (default 30 s). A timeout is a `NetworkTimeoutError`.
- **Retries**: network errors and `408`, `425`, `429`, `5xx` retry with backoff, and `Retry-After` is honoured. Only idempotent methods retry, or a request with an `idempotencyKey` (sent as `Idempotency-Key`).
- **One fetch for identical requests**: identical `GET` requests in flight share one fetch.
- **Priorities**: at most `maxConcurrent` requests run; the others wait by importance.
- **Cache**: `network-first`, `cache-first` and `cache-only`, with a time to live and `ETag` revalidation. When Storage runs, the cache is also kept there: **encrypted by default**, compressed on request (`persistCache`, or `cachePersist` for one request).
- **Offline**: a request fails at once with `OfflineError`, unless the cache answers. Sync keeps work for later.
- **Circuit breaker**: after repeated failures to one origin, requests to it fail at once for a cool-down.
- **Interceptors**: other subsystems add request and response interceptors. Auth adds its token this way.
- **Pending work**: each request shows in Device while it runs, unless it is `background`.

It runs on the main thread: a response body is a stream that callers need in their own realm. Design: [ARCHITECTURE §19.1](../../docs/ARCHITECTURE.md#191-network) and the amended [Network proposal](../../old-docs/proposals/network_PROPOSAL.md).

### Entry points

| Import               | Contents                                                                |
| -------------------- | ----------------------------------------------------------------------- |
| `@webkrnl/transport` | `createNetwork`, the errors, `ResponseCache`, `Breakers`, and the types |

### Usage

```ts
import { createNetwork, HttpError, type INetworkControl } from '@webkrnl/transport';

const kernel = new Kernel(
  [...centralized, createNetwork({ baseUrl: 'https://api.shop.example/' })],
  {
    router: queue.router,
  },
);
await kernel.start();

const { commands } = kernel.unit<INetworkControl>('network').control!;
const { data } = await commands.get<Product[]>('/products', { cache: 'network-first' });
await commands.post('/orders', order, { idempotencyKey: order.id });

try {
  await commands.get('/missing');
} catch (error) {
  if (error instanceof HttpError) console.warn(error.status, error.response.data);
}
```

From another subsystem, declare `{ target: 'network' }` in `requires` and use `ctx.dependency<INetworkControl>('network')`.

### Recommended flow

**Tokens and transport**

1. Use HTTPS only. Let Auth add the token: it adds `Authorization: Bearer` only for its `protectedOrigins`, and refreshes once on a `401`. Do not add tokens in your own interceptors or in query strings.
2. Keep `credentials: 'same-origin'` (the default). Your API takes the Bearer token, not cookies, so it needs no CSRF protection. Only the auth endpoints of the server use the session cookie (see the Auth README).

**Retries**

3. Give every request that changes data an `idempotencyKey` (Sync does this for you), and keep the keys on the server at least as long as a client can retry: for offline work, days, not minutes. Then a retry never applies a change twice.
4. Send `Retry-After` with `429` and `503`. The Network waits that long.

**Caching**

5. Cache only `GET` responses that are safe to show again: `network-first` for data that should be fresh but must work offline, `cache-first` for data that changes rarely. Send an `ETag`, so a stale entry costs a `304` and no body.
6. Keep the default `persistCache: { encrypt: true }` for anything about the user. Turn encryption off (`cachePersist: { encrypt: false }`) only for public data, and turn compression on for large text responses. Use `cachePersist: false` for data that must not survive a reload.
7. The Network does not read `Cache-Control`: the call site decides. Do not set a cache strategy on responses that the server marks `no-store`.
8. On sign-out, the Network wipes the cached responses of the user and aborts the requests in flight by itself (ARCHITECTURE §5.1). Declare Auth in the kernel; nothing else is needed.

### Behaviour

| Situation                                                                    | Result                                                                                           |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Sign-out, or another user signs in (ARCHITECTURE §5.1)                       | The requests in flight are aborted, and every cached response is wiped, in memory and in Storage |
| A status that is not 2xx                                                     | `HttpError` with the parsed response, or the response with `allowErrorStatus: true`              |
| A retryable failure of an idempotent request                                 | Retried up to `retry.retries` times with backoff                                                 |
| A `POST` or `PATCH` without `idempotencyKey` fails                           | Not retried                                                                                      |
| Offline, `network-only`                                                      | `OfflineError` at once                                                                           |
| Offline, `network-first` or `cache-first`                                    | The cached answer, even when it is stale                                                         |
| A stale `cache-first` entry with an `ETag`                                   | A conditional request; a `304` reuses the body (`revalidated: true`)                             |
| `threshold` failures in a row to one origin                                  | `CircuitOpenError` at once until the cool-down ends; then one trial request                      |
| A response interceptor returns `'retry'`                                     | The request goes out one more time                                                               |
| `abort(id)`, `abortAll()` or the caller's signal                             | `RequestAbortedError`                                                                            |
| The Network stops                                                            | Every running request is aborted                                                                 |
| A cached response with `cachePersist: { encrypt: true }` and no Storage keys | Kept in memory only, never in plain text                                                         |
| `cachePersist: false`                                                        | Kept in memory only                                                                              |

`state.online` is a copy of the `online` field of Device while Device runs. Without Device, Network reads the browser. An application reads `online` from Device, which is the source (CC-09 item 1.4).

### Options

| Option          | Default                                                       | Purpose                                                                                                                                                                      |
| --------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `baseUrl`       | `location.href`                                               | The base of relative URLs.                                                                                                                                                   |
| `timeoutMs`     | `30_000`                                                      | The default timeout.                                                                                                                                                         |
| `retry`         | `{ retries: 3, baseMs: 300, strategy: 'exponential-jitter' }` | The retries of a failed request (`IRetryOptions` of `@webkrnl/core`). A request can set its own `retry`. The old options `retries` and `retryBaseMs` are deprecated (CC-09). |
| `maxConcurrent` | `6`                                                           | Requests at the same time.                                                                                                                                                   |
| `cacheTtlMs`    | `300_000`                                                     | How long a cached response stays fresh.                                                                                                                                      |
| `cacheEntries`  | `200`                                                         | Cached responses in memory.                                                                                                                                                  |
| `persistCache`  | `{ encrypt: true, compress: false }`                          | How cached responses are kept in Storage, or `false`. A request can change it with `cachePersist`.                                                                           |
| `breaker`       | `{ threshold: 5, cooldownMs: 30_000 }`                        | The circuit breaker, or `false`.                                                                                                                                             |
| `fetch`         | the global `fetch`                                            | The fetch function (tests give a fake).                                                                                                                                      |

### Testing

```bash
pnpm exec vitest run --project node packages/transport
```
