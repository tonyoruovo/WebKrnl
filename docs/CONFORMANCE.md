# Conformance rules

> **Status:** Started on 2026-12-26 (M21, CC-35). The rules of the kernel and of any unit are written and tested. The rules of the major subsystems come next, one group at a time. The design is in [ARCHITECTURE §28](ARCHITECTURE.md#28-conformance-rules-m21).

These rules say what a conforming kernel and a conforming unit do. A team that did not write WebKrnl can check a build, a fork or its own unit against them, without the authors.

## How to use the rules

Each rule has an id, a level, the text of the rule, the section of [ARCHITECTURE](ARCHITECTURE.md) that it comes from, and a procedure with the expected result. A suite of the package carries out each procedure and reports the rule id.

| Rule set | Prefix | Suite                                                                     | Runs in               |
| -------- | ------ | ------------------------------------------------------------------------- | --------------------- |
| Kernel   | `KRN`  | `runKernelConformance(options?)` of `@webkrnl/core/conformance`           | Node and the browsers |
| Any unit | `UNIT` | `runUnitConformance(definition, options?)` of `@webkrnl/core/conformance` | Node and the browsers |

```ts
import { runKernelConformance, runUnitConformance } from '@webkrnl/core/conformance';

const kernel = await runKernelConformance();
const cart = await runUnitConformance(myCart, { seed, userData: ['items'] });
for (const result of [...kernel.results, ...cart.results]) {
  console.log(result.id, result.outcome, result.detail);
}
```

- **Levels.** "must" and "should" have the meaning of RFC 2119. A conforming build passes every "must" rule. A failed "should" rule is a warning.
- **Outcomes.** `pass`, `fail` or `skip`. A rule reports `skip` when it needs an option that the caller did not give. `report.passed` is `false` when a "must" rule failed.
- **Ids.** An id never changes. The id of a removed rule is not used again.
- **Traceability.** `pnpm check:conformance` checks that each rule of this document has an entry in a suite, with the same level, and that each entry of a suite is in this document.
- **Your own rules.** `runConformanceRules(suite, rules, options?)` runs rules of your own in the same format, and `assertRule(condition, message)` fails a rule.

## The kernel (`KRN`)

The suite boots small units of its own with `createTestPlatform`. It needs no browser.

### Lifecycle

#### KRN-01 (must)

A unit with a missing required dependency stays `UNINITIALIZED`, and its `waitingFor` names the dependency.

- **Source:** ARCHITECTURE §3.3, §7.1.
- **Procedure:** Start a kernel with a unit that requires `missing`. No unit has that id.
- **Expected:** The status of the unit is `UNINITIALIZED`, and `waitingFor` has `missing`.

#### KRN-02 (must)

A unit whose dependencies are met is `READY` after the start.

- **Source:** ARCHITECTURE §4.
- **Procedure:** Start a kernel with `base`, and with `user`, which requires `base`.
- **Expected:** Both units are `READY`.

#### KRN-03 (must)

A unit whose `init` throws is `FAILED`, and the kernel reports the error.

- **Source:** ARCHITECTURE §4.
- **Procedure:** Start a kernel with a unit whose `init` throws.
- **Expected:** The unit is `FAILED`, and the error handler of the kernel got an error for the unit.

#### KRN-04 (must)

A failed feature makes its parent `DEGRADED`, not `FAILED`, and the parent lists the feature in `offFeatures`.

- **Source:** ARCHITECTURE §3.1, §4.
- **Procedure:** Start a kernel with a subsystem that has two features. The `init` of one feature throws.
- **Expected:** The parent is `DEGRADED`, its `offFeatures` has the failed feature, and the other feature is `READY`.

#### KRN-05 (must)

The kernel calls the disposers in the reverse order of the initialization.

- **Source:** ARCHITECTURE §3.2.
- **Procedure:** Start a kernel with a subsystem `a` that has a feature, and a subsystem `b` that requires `a`. Each `init` records its id and returns a disposer that records its id. Stop the kernel.
- **Expected:** The disposers ran in the reverse order of the `init` calls.

#### KRN-06 (must)

`suspend` moves a running unit to `SUSPENDED` and keeps its state, and `resume` makes it `READY` again.

- **Source:** ARCHITECTURE §4.
- **Procedure:** Start a counter, set it to 5, suspend it, then resume it.
- **Expected:** The status is `SUSPENDED` after `suspend` and `READY` after `resume`. The counter is still 5.

#### KRN-07 (must)

A centralized subsystem refuses `disable`, `destroy` and `unload` on request.

- **Source:** ARCHITECTURE §4, §24.1, §24.2.
- **Procedure:** Start a centralized subsystem. Call `disable` and `destroy` on its handle, and `unload` on the kernel.
- **Expected:** `disable` throws `CentralizedDisableError`. `destroy` and `unload` throw `CentralizedDestroyError`. The subsystem is still `READY`.

#### KRN-08 (must)

Centralized subsystems start before featurized subsystems.

- **Source:** ARCHITECTURE §10.1, §12.
- **Procedure:** Register a featurized subsystem, a centralized subsystem and another featurized subsystem, in this order. Start the kernel.
- **Expected:** The centralized subsystem starts first.

### State and views

#### KRN-09 (must)

A caller cannot change the state of a unit through a snapshot.

- **Source:** ARCHITECTURE §5 (owned state), §6.
- **Procedure:** Start a counter with a list. Read a snapshot of its state view, and change a field and the list of the snapshot. Then make the unit change its state with a command.
- **Expected:** The new snapshot does not have the changes of the caller.

#### KRN-10 (must)

The readable view shows only the keys that the policy marks readable.

- **Source:** ARCHITECTURE §5, §24.3.
- **Procedure:** Start a unit with three keys. The policy marks two of them readable.
- **Expected:** The state view has the two readable keys only.

#### KRN-11 (must)

A snapshot keeps its identity while the value does not change, and gets a new identity after a change.

- **Source:** ARCHITECTURE §6.1.
- **Procedure:** Read the state view twice. Change the state, and read it again.
- **Expected:** The first two reads give the same object. The read after the change gives a new object with the new value.

#### KRN-12 (must)

A view notifies its listeners once for the changes of one task.

- **Source:** ARCHITECTURE §6.1.
- **Procedure:** Subscribe to the state view. Make three changes in one task.
- **Expected:** The listener runs once.

#### KRN-13 (must)

Subscribing to a view calls no listener and changes no state.

- **Source:** ARCHITECTURE §6.1.
- **Procedure:** Subscribe to the state view, and wait until the kernel settles.
- **Expected:** The listener did not run, and the snapshot is the same object.

### Persistence

#### KRN-14 (must)

The kernel saves the persisted keys after a change and at the stop, and only those keys.

- **Source:** ARCHITECTURE §5.
- **Procedure:** Start a unit with one persisted key and two keys that are not persisted, and an in-memory persistence. Change the persisted key and a private key, and wait one task. Then stop the kernel.
- **Expected:** The persistence has the new value before the stop and after the stop. The saved data has the persisted key only.

#### KRN-15 (must)

The kernel restores the persisted keys of the same version, and ignores the data of another version.

- **Source:** ARCHITECTURE §5 (restoration).
- **Procedure:** Start the unit with saved data of version 1, the version of its definition. Then start it with saved data of version 2.
- **Expected:** The first unit shows the saved value. The second unit shows the initial value.

### Control interface

#### KRN-16 (must)

`createControlInterface` adds `views.state` when the policy has a readable key, and no state view when it has none.

- **Source:** ARCHITECTURE §24.4.
- **Procedure:** Start a unit with a readable key and a unit without one. Both build their control with `createControlInterface(ctx, {})` or with commands only.
- **Expected:** The first control has `views.state`. The second control has no `state` view.

#### KRN-17 (must)

`assertControlInterface` refuses a command that is not a function and a view that is not a view.

- **Source:** ARCHITECTURE §24.4.
- **Procedure:** Call `assertControlInterface` with a command that is a number, then with a view that has no `subscribe`. Call `isControlInterface(NO_CONTROL)`.
- **Expected:** Both calls throw `ValidationError`. `NO_CONTROL` is a control interface.

### Dependencies

#### KRN-18 (must)

The kernel refuses a cycle of required dependencies.

- **Source:** ARCHITECTURE §7.1.
- **Procedure:** Construct a kernel with `a`, which requires `b`, and `b`, which requires `a`.
- **Expected:** The constructor throws `DependencyCycleError`.

#### KRN-19 (must)

Two subsystems can need each other when their features have no cycle.

- **Source:** ARCHITECTURE §7.1 (rule 1).
- **Procedure:** Start `net`, whose feature `interceptor` requires `auth`, and `auth`, which requires `net`.
- **Expected:** `net`, `net/interceptor` and `auth` are `READY`.

#### KRN-20 (must)

A dependency that becomes `READY` starts the unit that waits for it. A dependency that leaves `READY` suspends the units that need it.

- **Source:** ARCHITECTURE §7.1 (rule 3).
- **Procedure:** Start `user`, which requires `cache`. Load `cache`. Suspend `cache`, then resume it.
- **Expected:** `user` is `READY` after the load, `SUSPENDED` after the suspend of `cache`, and `READY` after the resume.

#### KRN-21 (must)

A missing required dependency of a feature turns off that feature only, and its parent is `DEGRADED`.

- **Source:** ARCHITECTURE §7.1 (rule 2).
- **Procedure:** Start a subsystem with two features. One feature requires `missing`.
- **Expected:** The parent is `DEGRADED`, that feature is `UNINITIALIZED`, and the other feature is `READY`.

#### KRN-22 (must)

`ctx.watch` tells a unit when an optional dependency starts and when it stops.

- **Source:** ARCHITECTURE §7.2.
- **Procedure:** Start a unit that watches `dep`, an optional dependency. Load `dep`, then unload it.
- **Expected:** The listener got a control after the load, and `undefined` last.

#### KRN-23 (must)

`LateBinding` keeps the writes until `bind`, gives them in order, and drops the oldest write when it is full.

- **Source:** ARCHITECTURE §7.2.
- **Procedure:** Make a `LateBinding` with a capacity of 2. Write 1, 2 and 3. Bind a sink, then write 4.
- **Expected:** The sink got 2, 3 and 4, in this order, and `dropped` is 1.

### Switch off, load and unload

#### KRN-24 (must)

`disable` makes a unit `DISABLED` and suspends the units that need it, and `enable` starts both again.

- **Source:** ARCHITECTURE §24.1.
- **Procedure:** Start `base`, and `user`, which requires `base`. Disable `base`, then enable it.
- **Expected:** After `disable`, `base` is `DISABLED` and `user` is `SUSPENDED`. After `enable`, both are `READY`.

#### KRN-25 (must)

A disabled feature does not make its parent `DEGRADED`, and it is not in `offFeatures`.

- **Source:** ARCHITECTURE §24.1.
- **Procedure:** Start a subsystem with a feature, and disable the feature.
- **Expected:** The parent is `READY`, and its `offFeatures` is empty.

#### KRN-26 (must)

A unit in the kernel option `disabled` does not start.

- **Source:** ARCHITECTURE §24.1.
- **Procedure:** Start a kernel with the option `disabled: ['off']` and a unit `off`.
- **Expected:** The unit is `DISABLED`, and its `init` did not run.

#### KRN-27 (must)

`load` starts a subsystem in a running kernel. A load with an id in use throws `DuplicateUnitError` and changes nothing.

- **Source:** ARCHITECTURE §24.2.
- **Procedure:** Start a kernel with `first`. Load `late`. Then load a second `first`.
- **Expected:** `late` is `READY`. The second load throws `DuplicateUnitError`, and the kernel has the same units as before it.

#### KRN-28 (must)

`unload` destroys a subsystem and frees its id for a new load.

- **Source:** ARCHITECTURE §24.2.
- **Procedure:** Start a kernel with `temp`. Unload it, then load a new `temp`.
- **Expected:** After the unload, the kernel does not have `temp`. The new `temp` is `READY`.

#### KRN-29 (must)

`load` after `stop` throws `KernelStoppedError`.

- **Source:** ARCHITECTURE §24.2.
- **Procedure:** Start a kernel and stop it. Then load a subsystem.
- **Expected:** The load throws `KernelStoppedError`.

#### KRN-30 (must)

`withFeatures` refuses a feature with the id of a feature that the subsystem has.

- **Source:** ARCHITECTURE §24.5.
- **Procedure:** Call `withFeatures` on a subsystem with the feature `x`, and give another feature `x`.
- **Expected:** The call throws `FeatureConflictError`.

### Packets

#### KRN-31 (must)

A payload is read once for each delivery. A second `take` throws `PayloadConsumedError`.

- **Source:** ARCHITECTURE §9.2.
- **Procedure:** Make a packet, and call `take` two times.
- **Expected:** The first call gives the payload. The second call throws `PayloadConsumedError`.

#### KRN-32 (must)

A trail keeps the first and the last fingerprints, and counts the others in `dropped`.

- **Source:** ARCHITECTURE §9.3.
- **Procedure:** Add 10 fingerprints to an empty trail, with the limits `head: 2` and `tail: 3`.
- **Expected:** The trail has the fingerprints 0, 1, 7, 8 and 9, and `dropped` is 5.

#### KRN-33 (must)

A broadcast reaches each running subscriber of its event, and each subscriber reads its own copy of the payload.

- **Source:** ARCHITECTURE §9.2, §11.2.
- **Procedure:** Start two subsystems that subscribe to `e`. Each one reads the payload `{ n: 1 }` and then changes it. Broadcast `e`.
- **Expected:** Both subscribers read `n = 1`.

#### KRN-34 (must)

A request to one subsystem returns the reply of its `receive`.

- **Source:** ARCHITECTURE §3, §11.2.
- **Procedure:** Start a subsystem whose `receive` returns a text made from the payload. Deliver an envelope with this subsystem as the target.
- **Expected:** The delivery resolves with the text.

### Sign-out

#### KRN-35 (must)

`watchSignOut` reports a sign-out and a change of user, and nothing for a refresh of the same user.

- **Source:** ARCHITECTURE §5.1.
- **Procedure:** Start the test Auth unit and a unit that calls `watchSignOut`. Sign in `u1`, sign in `u1` again (a refresh), sign in `u2`, then sign out.
- **Expected:** The listener got `user-changed`, then `sign-out`, and nothing else.

### Processors

#### KRN-36 (must)

The kernel refuses a processor whose hosts do not end with `virtual`.

- **Source:** ARCHITECTURE §8.3.
- **Procedure:** Construct a kernel with a unit whose processor has the hosts `['dedicated']`.
- **Expected:** The constructor throws `ProcessorDefinitionError`.

#### KRN-37 (must)

A processor whose worker cannot start runs on the virtual host, and its view records the failover.

- **Source:** ARCHITECTURE §8.3.
- **Procedure:** Start a unit with a processor on `['dedicated', 'virtual']`. The worker factory throws.
- **Expected:** The processor runs on `virtual`, and its failovers have the trigger `unavailable`.

## Any unit (`UNIT`)

`runUnitConformance(definition, options?)` checks one subsystem definition: a subsystem of WebKrnl, a unit of a template, or a unit of a third party. To check a feature, put it in a subsystem of its own.

| Option     | What it gives                                                     | Rules that need it                       |
| ---------- | ----------------------------------------------------------------- | ---------------------------------------- |
| `with`     | The other subsystems that the unit needs, started with it         | Any rule, when the unit has dependencies |
| `seed`     | A function that puts data into the unit through its commands      | UNIT-10, UNIT-11, UNIT-12                |
| `userData` | The readable keys that hold the data of the signed-in user (§5.1) | UNIT-11, UNIT-12                         |

For the sign-out rules, the suite adds the test Auth unit of `@webkrnl/core/testing`, unless `with` has a security group. The unit must watch Auth with `watchSignOut` and an optional dependency on `security/auth`.

#### UNIT-01 (must)

The kernel accepts the definition.

- **Source:** ARCHITECTURE §3, §8.3, §24.2.
- **Procedure:** Construct a kernel with the units of `with` and the definition.
- **Expected:** The constructor does not throw.

#### UNIT-02 (must)

The initial state survives `structuredClone` with the same value.

- **Source:** ARCHITECTURE §5 (serializable).
- **Procedure:** Clone the initial state with `structuredClone`, and compare the copy with the original.
- **Expected:** The clone does not throw, and the copy has the same content.

#### UNIT-03 (must)

After the start, the unit is `READY`, or `DEGRADED` with a list of the features that are off.

- **Source:** ARCHITECTURE §3.1, §4.
- **Procedure:** Start the unit with the units of `with`.
- **Expected:** The status is `READY`, or `DEGRADED` with a list in `offFeatures` that is not empty. The report gives the features that are off.

#### UNIT-04 (must)

The control of the unit is a control interface.

- **Source:** ARCHITECTURE §6, §24.4.
- **Procedure:** Start the unit, and check its control with `isControlInterface`.
- **Expected:** The result is `true`.

#### UNIT-05 (must)

Each view keeps the identity of its snapshot while nothing changes.

- **Source:** ARCHITECTURE §6.1.
- **Procedure:** Start the unit, and wait until it settles. Read each view twice.
- **Expected:** Each view gives the same object both times.

#### UNIT-06 (must)

The state view shows no key of the state that the policy does not mark readable.

- **Source:** ARCHITECTURE §5 (exposure policy).
- **Procedure:** Start the unit. Compare the keys of the snapshot of `views.state` with the keys of the initial state and the readable keys of the policy.
- **Expected:** No key of the initial state that is not readable is in the snapshot. A key that is not in the state, for example a value that the view computes, is allowed.

#### UNIT-07 (must)

Subscribing to a view calls no listener and changes no snapshot.

- **Source:** ARCHITECTURE §6.1.
- **Procedure:** Start the unit, and wait until it settles. Subscribe to each view, and wait again.
- **Expected:** `subscribe` returns a function, no listener ran, and each snapshot is the same object.

#### UNIT-08 (must)

After the stop, the unit is `DESTROYED`, and the kernel saved its persisted state without an error.

- **Source:** ARCHITECTURE §4, §5.
- **Procedure:** Start the unit with an in-memory persistence, then stop it.
- **Expected:** The status is `DESTROYED`. The stop reported no error for the unit. When the policy has a persisted key, the persistence has the state of the unit, with the version of its definition.

#### UNIT-09 (must)

A featurized unit can be disabled and enabled. A centralized unit refuses `disable`.

- **Source:** ARCHITECTURE §24.1.
- **Procedure:** Start the unit. For a featurized unit, disable it, then enable it. For a centralized unit, call `disable`.
- **Expected:** A featurized unit is `DISABLED` after `disable`, and `READY` or `DEGRADED` after `enable`. For a centralized unit, `disable` throws `CentralizedDisableError`.

#### UNIT-10 (should)

The persisted keys come back after a restart.

- **Source:** ARCHITECTURE §5 (restoration).
- **Procedure:** Start the unit with an in-memory persistence, call `seed`, and stop it. Start it again with the same persistence.
- **Expected:** The keys that are readable and persisted have the values from before the stop. The rule reports `skip` without `seed`, or when no key is both readable and persisted.

#### UNIT-11 (must)

On sign-out, the unit puts its user data back to the initial values, in its state and in its persisted state.

- **Source:** ARCHITECTURE §5.1.
- **Procedure:** Start the unit with the test Auth unit and an in-memory persistence. Sign a user in, call `seed`, then sign the user out.
- **Expected:** `seed` changed the keys of `userData`. After the sign-out, these keys have their initial values in the state view, and the persisted ones have their initial values in the persistence. The rule reports `skip` without `seed` and `userData`.

#### UNIT-12 (must)

When another user signs in, the unit puts the user data of the first user back to the initial values.

- **Source:** ARCHITECTURE §5.1.
- **Procedure:** Start the unit with the test Auth unit. Sign in a user, call `seed`, then sign in another user.
- **Expected:** The keys of `userData` have their initial values. The rule reports `skip` without `seed` and `userData`.

## The major subsystems (to come)

The major subsystems are the five groups of CC-19, with `core` (owner decision, 2026-12-23). Each group gets a rule set and a suite at `@webkrnl/<group>/conformance`, one group at a time:

| Group                  | Prefix | The first rule areas                                                                   |
| ---------------------- | ------ | -------------------------------------------------------------------------------------- |
| `@webkrnl/state`       | `STA`  | Device (Global State), the Queue, the Notification Center, Storage, Settings           |
| `@webkrnl/security`    | `SEC`  | Crypto (keys, sign and verify, `forget`), Auth (session, refresh, elevation), Consent  |
| `@webkrnl/transport`   | `TRN`  | Network, Sync (the outbox), Realtime, and ids for the rules of the wire runner (§20.3) |
| `@webkrnl/diagnostics` | `DGN`  | The Logger, Analytics                                                                  |
| `@webkrnl/branding`    | `BRD`  | Translation, the Design System                                                         |

Each subsystem of a group also passes the rules of any unit (`UNIT`). The rules for storage backends that the caller supplies wait for CC-17.

## Design patterns (`PAT`)

A conforming unit uses these patterns. A pattern is advice, not a rule, so it has no test.

### PAT-01: Define a subsystem with `defineSubsystem`

- **When:** each subsystem of a package or an application.
- **How:** give the definition to `defineSubsystem`, and let it infer the types. The readable keys come from the policy literal (ARCHITECTURE §24.3).
- **Anti-pattern:** explicit type arguments on `defineSubsystem`. They lose the readable keys, so `views.state` gets a wider type.

### PAT-02: Build the control with `createControlInterface`

- **When:** every `control(ctx)`.
- **How:** `createControlInterface(ctx, { commands })`. It adds `views.state` from the policy, and it checks the parts (ARCHITECTURE §24.4).
- **Anti-pattern:** a control whose state view returns `ctx.state.get()`. It shows the private keys (UNIT-06 fails).

### PAT-03: Bind late with `ctx.watch`

- **When:** a unit uses a subsystem that can start after it, or stop before it.
- **How:** declare the dependency as `optional`, keep the writes in a `LateBinding`, and bind in the listener of `ctx.watch` (ARCHITECTURE §7.2).
- **Anti-pattern:** a required dependency on a subsystem that the unit can work without. The unit then stays off while that subsystem is off.

### PAT-04: Wipe the user data with `watchSignOut`

- **When:** the unit keeps any data of the signed-in user.
- **How:** an optional dependency on `security/auth`, and `watchSignOut(ctx, wipe)` in `init`. The wipe resets the state keys, clears the collections, and empties the memory and the processors (ARCHITECTURE §5.1).
- **Anti-pattern:** a wipe that the application does for the unit. Only the unit knows all that it keeps.

### PAT-05: Keep the I/O in `*.io.ts`

- **When:** code calls a browser API, the network, storage or a timer that the runtime owns.
- **How:** put that code in `<module>.io.ts`, and return a cleanup function where you can (ARCHITECTURE §23.1).
- **Anti-pattern:** a `fetch` or an `indexedDB.open` in a utility file. Tests then need the real API.

### PAT-06: Throw typed errors

- **When:** any failure.
- **How:** an error class in `<module>.error.ts` that extends `Error` and has a readonly `name`. The function has a `@throws` tag (CHANGE-CATEGORIES, decision 6).
- **Anti-pattern:** a returned `Result` object, or a thrown string. The library throws, and the application chooses its own style.

### PAT-07: Check values at the boundary

- **When:** a value comes from outside the unit: a packet, the wire, storage, or the arguments of a public command.
- **How:** a validator `isX` or `assertX` in `<module>.schema.ts`, used where the value enters.
- **Anti-pattern:** a cast (`as IX`) of a value from outside. A wrong value then fails far from its source.

### PAT-08: Extend a subsystem with `withFeatures`

- **When:** an application adds state, processors or behavior to a subsystem of WebKrnl.
- **How:** give features to the `features` option of `createX`, which calls `withFeatures`. A feature changes the state of its parent only through the commands of the parent (ARCHITECTURE §24.5).
- **Anti-pattern:** a feature with the id of a built-in feature. `withFeatures` refuses it (KRN-30). To remove a built-in feature, disable it.
