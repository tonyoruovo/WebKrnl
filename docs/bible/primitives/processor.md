# Processor

A **processor** is the code that does the work of a unit. It is one module that handles one message at a time. It does not know where it runs: the same module runs in a shared worker, in a dedicated worker, or on the main thread.

```ts
interface IProcessorModule<In, Out> {
  setup?(scope: IProcessorScope): void | Promise<void>;
  handle(message: In, scope: IProcessorScope): Out | Promise<Out>;
  teardown?(): void | Promise<void>;
}
```

Design: [ARCHITECTURE §8](../../ARCHITECTURE.md#8-processors-and-workers).

## The hosts

| Host        | Runs in                                          | Use it for                                          |
| ----------- | ------------------------------------------------ | --------------------------------------------------- |
| `shared`    | A `SharedWorker`, one for all tabs of the origin | Work for the whole origin: the Storage writer, keys |
| `dedicated` | A `Worker` of one tab                            | Work of one tab: compile catalogs, sync, sockets    |
| `virtual`   | The main thread, in slices of 5 ms               | Light work, and the fallback of every processor     |

- The definition of a processor lists its hosts in order. The last host is always `virtual`.
- The definition creates its workers (`new Worker(new URL('./x.worker.ts', import.meta.url), { type: 'module' })`), because bundlers find only this literal form.
- The worker file calls `serveProcessor(module)` of `@webkrnl/core/worker`.

## Failover

The runtime moves a processor to its next host when the host does not exist, the worker fails, the handshake takes more than 5 s, or a shared worker misses its heartbeat. The work that was in progress runs again once on the next host. The view of the processor shows the host and the cause.

## The jobs

| Job         | It does                                                    |
| ----------- | ---------------------------------------------------------- |
| `sink`      | Takes packets and changes its own state. It sends nothing. |
| `scheduler` | Orders work and requests, one to one.                      |
| `notifier`  | Sends broadcasts.                                          |

## Long work

On the main thread, a processor gives the thread back: `if (scope.shouldYield()) await scope.yield()`. Work that often takes more than the slice puts a worker host first.

## Examples that run

| Task                          | Example                                                              |
| ----------------------------- | -------------------------------------------------------------------- |
| Run heavy work in a processor | [`core/processor`](../../../packages/core/src/processor/EXAMPLES.md) |
| Talk to another realm         | [`core/transport`](../../../packages/core/src/transport/EXAMPLES.md) |
