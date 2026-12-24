# View

A **view** is a read-only value that a unit shows, and that a caller can observe. Every view is an external store, so each framework binds to it without special code.

```ts
interface IView<T> {
  /** The current value. The same reference until the value changes. */
  getSnapshot(): Readonly<T>;
  /** Calls the listener after each change. Returns the function that stops it. */
  subscribe(listener: () => void): () => void;
}
```

Design: [ARCHITECTURE §6.1](../../ARCHITECTURE.md#61-observable-views).

## The rules

- A snapshot does not change. A new value is a new snapshot, and an unchanged value keeps the same reference. So `===` tells a framework whether to render again.
- The notifications of one task come together, so a burst of changes causes one render.
- `subscribe` never starts work, and the function that it returns never stops work that a command started.
- A view gives the latest value, not each value between two notifications. A consumer that needs each item uses a command that pushes items (for example `observe` of the Logger).
- A unit with readable keys has `views.state`: the readable keys of its state.

## In each framework

| Framework | Function                                       | It gives                              |
| --------- | ---------------------------------------------- | ------------------------------------- |
| None      | `view.subscribe(render)`, `view.getSnapshot()` | The value, and the render on a change |
| React     | `useView(view)` of `@webkrnl/react`            | The value (`useSyncExternalStore`)    |
| Vue       | `useView(view)` of `@webkrnl/vue`              | A read-only `ShallowRef`              |
| Svelte    | `viewStore(view)` of `@webkrnl/svelte`         | A `Readable` store (`$store`)         |
| Angular   | `viewSignal(view)` of `@webkrnl/angular`       | A read-only `Signal`                  |

Each adapter also gives the platform, a unit (`undefined` until it runs), `t` of Translation, and a route source for the router of the framework (ARCHITECTURE §26.1).

## Examples that run

| Task                                  | Example                                                                |
| ------------------------------------- | ---------------------------------------------------------------------- |
| Render a view in any framework        | [`core/views`](../../../packages/core/src/state/EXAMPLES.md)           |
| Keep a bounded history                | [`core/ring-and-dedupe`](../../../packages/core/src/state/EXAMPLES.md) |
| A view in React, Svelte, Angular, Vue | The `EXAMPLES.md` of `packages/react`, `svelte`, `angular` and `vue`   |
