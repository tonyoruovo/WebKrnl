# Examples: the circuit breakers of `@webkrnl/transport`

Each subscriber has a circuit breaker. After a number of failures in a row, the broadcasts skip the subscriber until a cool-down ends. Then one trial delivery decides.

## Stop calling a subscriber that keeps failing

<!-- example id="transport/notification-circuit-breaker" runtime="any" -->

A chat widget throws while its server is down. After two failures in a row, its circuit opens and the center skips it, so each broadcast does not wait for a broken subscriber. After the reset time, the center tries it again.

```ts file=main.ts
import { Kernel, NO_CONTROL, defineSubsystem, type IPacketPort } from '@webkrnl/core';
import {
  NOTIFICATION_ID,
  createNotificationCenter,
  type INotificationControl,
} from '@webkrnl/transport';
import { createQueue } from '@webkrnl/transport';

let now = 0;
let serverDown = true;
let presencePort: IPacketPort | undefined;
const presence = defineSubsystem({
  id: 'presence',
  scope: 'tab',
  kind: 'featurized',
  state: { initial: {} },
  init: (ctx) => void (presencePort = ctx.port),
  control: () => NO_CONTROL,
});

const notification = createNotificationCenter({
  failureThreshold: 2,
  resetTimeoutMs: 30_000,
  now: () => now,
});
const queue = createQueue({ fanOut: notification.fanOut });
const kernel = new Kernel([queue.subsystem, notification.subsystem, presence], {
  router: queue.router,
});
await kernel.start();
const { commands, views } = kernel.unit<INotificationControl>(NOTIFICATION_ID).control!;

commands.subscribe(
  'presence:changed',
  () => {
    if (serverDown) throw new Error('chat server unreachable');
  },
  { subscriber: 'chat-widget' },
);

const announce = () => presencePort!.send({ eventId: 'presence:changed', payload: { online: 12 } });
await announce();
await announce();
await announce(); // the circuit is open: skipped
now += 30_000;
serverDown = false;
await announce(); // a trial delivery succeeds and closes the circuit

for (const record of views.history.getSnapshot()) {
  const [delivery] = record.deliveries;
  console.log(delivery.outcome, delivery.reason ?? '');
}
await kernel.stop();
```

```text output
failed chat server unreachable
failed chat server unreachable
skipped circuit open
delivered
```
