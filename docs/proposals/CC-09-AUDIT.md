# CC-09 audit: values that hold the same information

Date: 2026-12-17. Status: **done on 2026-12-23.** The owner answered: apply every recommendation of section 1, adopt the rule for derived fields (section 2), and move `TTextDirection` to `core` (item 3.7) (CHANGE-CATEGORIES, CC-09).

This report lists the state fields, options and types that hold the same information as another value. For each pair it gives a recommendation: merge or keep, with the reason. The audit read every `I*Data` (state) and `I*Options` interface of the 16 subsystems, and the code that writes each field.

## How to read the decisions

- **Merge** means: remove one of the two values, or derive it from the other. The public API changes, so the change ships in `1.0.0`.
- **Keep** means: the two values stay. The reason says why the copy is useful or why the two values are different.
- **Owner** means: the choice changes the public API or the design. We give a recommendation, but the owner decides.

## 1. True duplicates (the owner decides)

| #   | Where                                                                                                                                                                            | What is the same                                                                                                                                                                                                                                         | Recommendation                                                                                                                                                                                                                           |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1 | The `now` option of 10 subsystems, `random` of 4, `ids` of 3                                                                                                                     | Each subsystem takes its own clock and id source. The kernel already has `now` and `ids` (`IKernelOptions`, and `IPlatformOptions.kernel`), but `IUnitContext` does not give them to the units. A test must pass the same fake clock to every subsystem. | **Owner. Merge.** Add `ctx.now()` and `ctx.ids()` to `IUnitContext`, from the kernel options. A subsystem uses them when its own option is not set. Keep the subsystem options as overrides for one release, then remove them.           |
| 1.2 | The retry options: `retries` (network), `refreshRetries` (auth), `maxRetries` (queue), `maxAttempts` (realtime), and the `retryBaseMs` of network, queue, realtime, sync and hub | Five names for the same two numbers: how often to try again, and the first delay.                                                                                                                                                                        | **Owner. Merge.** One shape in `core`, for example `IRetryOptions { retries, retryBaseMs, strategy }`, used by every subsystem. This is linked to the open CC-01 question about the shorthand `{ retry }`.                               |
| 1.3 | `TBreakerStatus` (network: `'closed' \| 'open' \| 'half-open'`) and `TCircuitStatus` (notification: `'CLOSED' \| 'OPEN' \| 'HALF_OPEN'`)                                         | The same three states of a circuit breaker, spelled in two cases.                                                                                                                                                                                        | **Owner. Merge.** One type in `core`. We recommend the lower-case spelling, because the other status types of the network layer use it. The other package then changes its values, which breaks code that compares with the old strings. |
| 1.4 | `INetworkData.online` and `IGlobalStateData.online`                                                                                                                              | Network copies the `online` value of Global State when Global State runs, and reads the browser when it does not. This is the "two `online` values" case of the notes app.                                                                               | **Owner. Keep, with a rule.** Global State is optional for Network, so Network needs its own value. Document that Global State is the source when it runs, and that the app reads `online` from Global State.                            |
| 1.5 | The helpers `after`, `every` and `sleep`                                                                                                                                         | The same timer helpers are in the I/O file of `core` (`shared/io.ts`, internal) and of 9 packages (`analytics`, `auth`, `global-state`, `hub`, `network`, `queue`, `realtime`, `storage`, `sync`). This is code, not state, but it has the same cause.   | **Owner. Merge.** Export the helpers from `@webkrnl/core` (they return cleanup functions, as C-09 asks) and delete the copies. This adds public functions to `core`.                                                                     |

## 2. Derived fields (keep)

A derived field is a state field that a pure function computes from other values. The views read it, so the field is useful. The risk is that a second writer changes it. Each field below has one writer.

| #   | Field                        | Derived from                                                                             | Writer                                            | Recommendation                                                                             |
| --- | ---------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| 2.1 | `IStorageData.persistent`    | `backend` is one of `PERSISTENT_BACKENDS`                                                | the coordinator (`status` request)                | Keep. Sync and Auth read `persistent` and do not need to know the list of backends.        |
| 2.2 | `ITranslationData.direction` | `locale` (`textDirection`)                                                               | `translation.ts`, when the locale changes         | Keep. Design System reads the direction without the locale rules.                          |
| 2.3 | `ITranslationData.chain`     | `locale` and the `supportedLocales` option (`resolveLocaleChain`)                        | `translation.ts`                                  | Keep. The lookups use the chain on every call.                                             |
| 2.4 | `IGlobalStateData.status`    | `units`, the length of `pending` and the `busyThreshold` option (`derivePlatformStatus`) | `global-state.ts`, two call sites of one function | Keep. Add a test that the two call sites agree after each change of `units` and `pending`. |
| 2.5 | `IAnalyticsData.collecting`  | the consent for `analytics` and `sampled`                                                | `analytics.ts`                                    | Keep. It tells the app in one field why nothing is sent.                                   |
| 2.6 | `IStorageData.encryption`    | the `keys` option is not `null`                                                          | `storage.ts`, at the start                        | Keep. The views must not see the key source (ARCHITECTURE §18.3).                          |

Rule for the conventions (adopted by the owner on 2026-12-23): a derived field has a TSDoc line `Derived from <fields>`, and only one function writes it. The six fields above have the line, and a test checks `IGlobalStateData.status` after every change.

## 3. Same name or shape, different information (keep)

| #   | Values                                                                             | Why they are different                                                                                                                                 |
| --- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 3.1 | `ILoggerOptions.minLevel` and `ILoggerData.minLevel`; the same for `sessionId`     | The option is the first value. The state field is the current value, which a command can change.                                                       |
| 3.2 | The `persistent` field of Auth, Crypto, Storage and Sync                           | Each one tells if the data of its own subsystem lives after a reload. The answers can differ.                                                          |
| 3.3 | `IQueueData.failed` and `IQueueData.deadLetters`                                   | `failed` counts every failed delivery since the start. `deadLetters` is the length of the dead-letter list, which the app can clear.                   |
| 3.4 | `IRealtimeData.dropped` and `IGlobalData.dropped`                                  | Two units with two buffers: the socket publish buffer, and the outbox of the Global scope.                                                             |
| 3.5 | The `hosts` option of Crypto, Storage, Realtime and Translation                    | The same type (`readonly THostKind[]`), but each subsystem has its own processor and its own host order.                                               |
| 3.6 | The `channel` option of the Window client, the channel link and the hub page       | One name that must match in three places. The three functions run in different pages. They share the default name `DEFAULT_CHANNEL` of `hub.const.ts`. |
| 3.7 | `TTextDirection` in `design-system` and in `translation`                           | The same values. Design System does not depend on Translation, so it keeps its own type. Move it to `core` if 1.3 or 1.1 adds shared types there.      |
| 3.8 | The 40 copies of subsystem ids (CC-08)                                             | A package without a dependency on the owner package keeps a copy. `packages/platform/test/peer-ids.spec.ts` checks every copy.                         |
| 3.9 | `TStateStoreKind` (`'indexeddb' \| 'localstorage' \| 'memory'`) and `TBackendKind` | The state persistence adapter uses only three of the six backends, without the coordinator. A subset type is correct.                                  |

## 4. Already merged in M15

- The op kinds of the four storage backends (`TCacheOpKind`, `TIDBOpKind`, `TWALOpKind`, `TWebStorageOpKind`) had the values of `TTransactionOpKind`. They are now aliases of it (CC-08). The accepted values did not change.
- `IItem.timer` of Queue became `cancelRetry`, a cleanup function (CC-21, C-09).

## Result (2026-12-23)

| #   | Done                                                                                                                                            |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 1.1 | `ctx.now()`, `ctx.ids()`, `ctx.random()`, and the kernel option `random`. The subsystem options are deprecated and still win when they are set. |
| 1.2 | `IRetryOptions` (`retries`, `baseMs`, `strategy`) in `core`, and a `retry` option in six subsystems. The old options are deprecated.            |
| 1.3 | `TCircuitStatus` and `isCircuitStatus` in `core`, lower case. Breaking for the Notification Center.                                             |
| 1.4 | Kept. The TSDoc of both fields and the READMEs say that Global State is the source.                                                             |
| 1.5 | `after`, `every` and `sleep` are public in `core`. Nine packages deleted their copies.                                                          |

Also done on 2026-12-23: the rule for derived fields (section 2), and item 3.7: `TTextDirection`, `isTextDirection` and `TEXT_DIRECTION` are in `core`. The Design System and Translation deleted their copies.
