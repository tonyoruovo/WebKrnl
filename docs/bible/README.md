# The WebKrnl bible

This folder is the reference of WebKrnl for a reader who starts from nothing. It names each primitive once, gives each rule of the code once, and shows each common task with code that runs.

The knowledge of the project is in four places. This folder links them:

| Source                                       | What it holds                                         |
| -------------------------------------------- | ----------------------------------------------------- |
| [`docs/ARCHITECTURE.md`](../ARCHITECTURE.md) | The design, and the reason for each decision          |
| `packages/<name>/README.md`                  | The use of one package: its options and its behaviour |
| The TSDoc blocks of the code                 | The API: each type, function and constant             |
| `packages/<name>/src/**/EXAMPLES.md`         | Examples that run (`pnpm check:examples` runs them)   |

## The parts

1. **Primitives.** The five ideas that every package uses. Read them in this order:
   1. [Unit](primitives/unit.md): a subsystem or a feature, with its state, its lifecycle and its control interface.
   2. [View](primitives/view.md): the read-only, observable value that a unit shows.
   3. [Packet](primitives/packet.md): a message between subsystems.
   4. [Scope](primitives/scope.md): how far a subsystem lives and broadcasts (Page, Tab, Window, Global).
   5. [Processor](primitives/processor.md): the code that does the work of a unit, in a worker or on the main thread.
2. **Conventions.** [The rules of the code](conventions.md): the layout of a package, the names, the files, the errors and the documentation.
3. **Cookbooks.** [Tasks, each with code that runs](cookbooks/README.md).

## The words

| Word                  | Meaning                                                                                        |
| --------------------- | ---------------------------------------------------------------------------------------------- |
| Kernel                | The runtime of `@webkrnl/core`. It starts and stops the units, and delivers the packets.       |
| Platform              | A kernel with the pre-made subsystems, from `createPlatform` of `@webkrnl/platform`.           |
| Subsystem             | A unit with an id, a scope and a packet port. Other subsystems can address it.                 |
| Feature               | A unit inside a subsystem. It uses the identity of its parent.                                 |
| Centralized subsystem | Global State, the Queue and the Notification Center. The others need them, so they always run. |
| Control interface     | The commands and the views of a unit. It is the only public part of a unit.                    |
| Host                  | Where a processor runs: a shared worker, a dedicated worker, or the main thread (`virtual`).   |
| Route source          | The source of the current path. A change of the path ends Page scope.                          |

## The site

The site generator of WebKrnl is a project of the owner, which is in development. It uses WebKrnl itself, so it is finished when WebKrnl is ready for production (ARCHITECTURE §26.4). This folder is plain Markdown, so it does not depend on a generator.
