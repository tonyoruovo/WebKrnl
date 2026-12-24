# Cookbooks

Each task below has code that runs. `pnpm check:examples` runs every example and compares its output with the output block, so the code on these pages does not go stale.

The recipes of this folder join several packages. The examples of one package are in the `EXAMPLES.md` files of the package.

## The recipes of this folder

| Task                                           | Recipe                                 |
| ---------------------------------------------- | -------------------------------------- |
| Add a subsystem of your app to the platform    | [`bible/app-subsystem`](subsystems.md) |
| Keep a change while offline, and send it later | [`bible/offline-change`](offline.md)   |

## Tasks with an example in a package

| Task                                                 | Example                                                                                                                                                                                                                                      |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Boot WebKrnl and use three subsystems                | [`platform/boot`](../../../packages/platform/src/EXAMPLES.md)                                                                                                                                                                                |
| Load, unload, switch off and on, add a feature       | [`core/load-and-unload` and the next ones](../../../packages/core/src/shared/kernel/EXAMPLES.md)                                                                                                                                             |
| Run heavy work in a processor                        | [`core/processor`](../../../packages/core/src/processor/EXAMPLES.md)                                                                                                                                                                         |
| Test a subsystem with the real kernel                | [`core/test-a-subsystem`](../../../packages/core/src/testing/EXAMPLES.md)                                                                                                                                                                    |
| Keep a value encrypted, sign a request               | [`crypto/encrypt-a-value`](../../../packages/crypto/src/EXAMPLES.md)                                                                                                                                                                         |
| Keep the preferences of the user                     | [`storage/preferences`](../../../packages/storage/src/EXAMPLES.md)                                                                                                                                                                           |
| Sign in, and give the token to Network               | [`auth/login-and-permissions`](../../../packages/auth/src/EXAMPLES.md)                                                                                                                                                                       |
| Retry a request, add an interceptor                  | [`network/retries`](../../../packages/network/src/EXAMPLES.md)                                                                                                                                                                               |
| Let the user choose in a conflict of Sync            | [`sync/manual-conflict`](../../../packages/sync/src/EXAMPLES.md)                                                                                                                                                                             |
| Subscribe to topics, and reconnect                   | [`realtime/topics`](../../../packages/realtime/src/EXAMPLES.md)                                                                                                                                                                              |
| Translate with plurals, switch the locale            | [`translation/chain`](../../../packages/translation/src/EXAMPLES.md)                                                                                                                                                                         |
| Switch the theme                                     | [`design-system/appearance`](../../../packages/design-system/src/EXAMPLES.md)                                                                                                                                                                |
| Show a consent banner, and gate Analytics            | [`consent/banner`](../../../packages/consent/src/EXAMPLES.md)                                                                                                                                                                                |
| Retry and keep dead letters                          | [`queue/retry-and-dead-letters`](../../../packages/queue/src/EXAMPLES.md)                                                                                                                                                                    |
| Trace a failure through the Logger                   | [`logger/trace-a-failure`](../../../packages/logger/src/EXAMPLES.md)                                                                                                                                                                         |
| Use WebKrnl in React, Svelte, Angular or Vue         | [`react/status`](../../../packages/react/src/EXAMPLES.md), [`svelte/status`](../../../packages/svelte/src/EXAMPLES.md), [`angular/status`](../../../packages/angular/src/EXAMPLES.md), [`vue/status`](../../../packages/vue/src/EXAMPLES.md) |
| Run the WebKrnl server on Node, Deno, Bun or Workers | [`server-node/server`](../../../packages/server-node/src/EXAMPLES.md) and the other `server-*` packages                                                                                                                                      |
| Start a new app, with or without a server            | [`create/script`](../../../packages/create/src/EXAMPLES.md), and `npm init @webkrnl`                                                                                                                                                         |

## Add a recipe

1. Pick the file of the topic, or make a new `<topic>.md` in this folder.
2. Write the recipe in the format of [`EXAMPLES-FORMAT.md`](../../EXAMPLES-FORMAT.md), with an id that starts with `bible/`.
3. Run `pnpm check:examples --only=bible/`.
4. Add a row to the first table of this page.
