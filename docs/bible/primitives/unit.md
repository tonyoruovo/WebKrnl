# Unit

A **unit** is the one building block of WebKrnl. A subsystem is a unit, and a feature is a unit. Both have the same parts, so the kernel runs both with the same code.

```text
Subsystem  = Unit + id + scope + packet port
Feature    = Unit, inside a subsystem (it uses the identity of its parent)
```

Design: [ARCHITECTURE §3 to §7](../../ARCHITECTURE.md#3-the-unit-model).

## The parts of a unit

| Part         | What it is                                                                                      |
| ------------ | ----------------------------------------------------------------------------------------------- |
| `id`         | A stable name. A feature has a full id with its parent: `storage/idb`.                          |
| `state`      | The initial value, and the policy of each key: `private`, `readable` or `persisted`.            |
| `requires`   | The units that must run before this unit can run.                                               |
| `init`       | The "on" switch. It can return a function, the "off" switch, that the kernel calls at teardown. |
| `processors` | The code that does the work (see [Processor](processor.md)).                                    |
| `features`   | The child units.                                                                                |
| `control`    | Builds the [control interface](#the-control-interface): the commands and the views.             |

A unit is a **definition**: data and functions. The kernel makes the state cell, the context and the port. The definition never makes them. Use `defineSubsystem` and `defineUnit` of `@webkrnl/core`, and let them infer the types.

## The state

- Only the unit changes its own state, with `ctx.state.update(fn)`.
- The state survives `structuredClone`: no functions, class instances or DOM nodes.
- A `readable` key is in the view `ctx.state.readable`, and so in the control interface. A `private` key is not.
- A `persisted` key is saved after each change, and comes back at the next start.
- When the user signs out, or another user signs in, each subsystem wipes the data of the user that it keeps (`watchSignOut`).

## The lifecycle

```text
UNINITIALIZED --> INITIALIZING --> READY <--> BUSY
                       |             |
                       v             v
                    FAILED <----- SUSPENDED          READY --(a feature fails)--> DEGRADED
                                                     any status --(disable)--> DISABLED
destroy() --> DESTROYING --> DESTROYED
```

- A unit whose required dependency does not run stays `UNINITIALIZED`, and tells what it is `waitingFor`. It starts when the dependency runs.
- A feature that fails moves its parent to `DEGRADED`, not `FAILED`.
- `kernel.unit(id).disable()` switches a unit off on purpose, and `enable()` switches it on.
- `kernel.load(definition)` adds a subsystem after the start, and `kernel.unload(id)` removes it.
- The centralized subsystems (Device, the Queue, the Notification Center) cannot be disabled or unloaded.

## The control interface

The control interface is the public part of a unit:

- **Commands**: functions that ask the unit to do something. The unit checks the input, then changes its own state.
- **Views**: read-only values that a caller can observe (see [View](view.md)).

`createControlInterface(ctx, { commands, views })` builds it. It adds `views.state` when the policy has a readable key. A caller never gets a reference that can change the state.

## Groups and members (open until pre-alpha)

The pre-made subsystems come in five groups: State, Security, Transport, Diagnostics and Branding (ARCHITECTURE §26.3). Today a group is a subsystem whose features are **members**: features that keep the scope, the kind, the `receive` and the address of a subsystem. A member has a full id, for example `state/device` or `transport/queue`.

| Property                | Subsystem             | Feature           | Member                     |
| ----------------------- | --------------------- | ----------------- | -------------------------- |
| Identity in packets     | its own               | its parent's      | its own (`state/settings`) |
| Scope                   | its own               | its parent's      | its own                    |
| Receives packets        | yes                   | no                | yes                        |
| Other units reach it by | packets, dependencies | dependencies only | packets, dependencies      |
| Can be unloaded         | yes                   | no                | no                         |

Device, the Queue and the Notification Center are centralized members: they cannot be disabled, so State and Transport cannot be disabled or unloaded. Inside a group, a member names a sibling by its short id (`device`). Outside, a unit names it by its full id. The owner will decide the final model during pre-alpha, before 1.0 (PLAN §6, Q14): groups as built, or subsystems with plain features.

## Dependencies

- `requires: [{ target: 'network' }]`: the unit runs only while Network runs.
- `requires: [{ target: 'auth', kind: 'optional' }]`: the unit runs without Auth. It binds to Auth when Auth starts (`ctx.watch`).
- A dependency can name a feature: `'storage/idb'`.
- The kernel refuses a cycle between features.

## Examples that run

| Task                                        | Example                                                                                           |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Boot two subsystems with a dependency       | [`core/boot-with-a-dependency`](../../../packages/core/src/shared/kernel/EXAMPLES.md)             |
| Keep running when a feature fails           | [`core/degraded-feature`](../../../packages/core/src/shared/kernel/EXAMPLES.md)                   |
| Build a control interface                   | [`core/control-constructor`](../../../packages/core/src/shared/kernel/EXAMPLES.md)                |
| Load, unload, switch off and on             | [`core/load-and-unload`, `core/switch-off`](../../../packages/core/src/shared/kernel/EXAMPLES.md) |
| Add a feature to a subsystem                | [`core/extra-feature`](../../../packages/core/src/shared/kernel/EXAMPLES.md)                      |
| Bind to a subsystem that starts later       | [`core/late-binding`](../../../packages/core/src/unit/EXAMPLES.md)                                |
| Add a subsystem of your app to the platform | [`bible/app-subsystem`](../cookbooks/subsystems.md)                                               |
