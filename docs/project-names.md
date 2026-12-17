# Project names

> **Status:** Draft. Written 2026-12-17. The owner chooses the name.
> **Used by:** CC-14 in [`proposals/CHANGE-CATEGORIES.md`](proposals/CHANGE-CATEGORIES.md).

The repository moves to the `webkrnl` organization on GitHub. The repository needs a name. The name `webkrnl/webkrnl` is not accepted.

## Rules for a name

1. It comes from one of four groups: a subject of computer science, a programming paradigm, a coding convention, or a software architecture pattern.
2. It is lower case. It has one word, or words that a hyphen joins.
3. It is not the name of a package in this repository (`core`, `platform`, `storage`, `network`, and so on).
4. It is easy to say and to type.

## State of the check

- On 2026-12-17 the organization `webkrnl` had no repository. A name cannot clash inside the organization.
- We did not check the names on npm, JSR or in search engines. A repository name does not need to be unique on GitHub. Check a short list before you choose.

## The list

The "Fit" column says how the name relates to WebKrnl: a kernel that runs subsystems (units) and moves packets between them.

### Subjects of computer science

| Name          | Fit                                                               |
| ------------- | ----------------------------------------------------------------- |
| `automata`    | Each unit is a state machine with a defined lifecycle.            |
| `lattice`     | Units form a dependency graph that has a partial order.           |
| `entropy`     | Weak fit. The name suggests disorder.                             |
| `topology`    | Scopes and transports form a network of connections.              |
| `heuristic`   | Weak fit. The platform has few heuristics.                        |
| `recursion`   | Weak fit.                                                         |
| `semantics`   | Weak fit.                                                         |
| `concurrency` | Workers, tabs and locks are the core of the problem. A long word. |
| `cybernetics` | Feedback and control: units, views and commands.                  |
| `ontology`    | Weak fit.                                                         |
| `formalism`   | Weak fit.                                                         |
| `graphs`      | Weak fit. Too general.                                            |

### Programming paradigms

| Name              | Fit                                                       |
| ----------------- | --------------------------------------------------------- |
| `reactive`        | Views are observable values. Taken by many projects.      |
| `dataflow`        | Packets flow from unit to unit.                           |
| `actor`           | Each unit has its own state and communicates by messages. |
| `message-passing` | The central mechanism of the platform. Long.              |
| `event-driven`    | Notification and Queue are event based. Long.             |
| `declarative`     | Subsystems are defined, not scripted.                     |
| `functional`      | Weak fit. The code uses classes.                          |
| `concatenative`   | Weak fit.                                                 |
| `agent`           | The word now means an AI agent. Avoid it.                 |
| `stream`          | Weak fit.                                                 |
| `aspect`          | Weak fit.                                                 |
| `logic`           | Weak fit.                                                 |

### Coding conventions

| Name             | Fit                                                            |
| ---------------- | -------------------------------------------------------------- |
| `idempotence`    | Sync and Network rely on idempotency keys.                     |
| `immutability`   | Frozen constants and snapshots. Long.                          |
| `twelve-factor`  | An app convention, not a library convention.                   |
| `least-surprise` | The principle of least astonishment. A good rule, a weak name. |
| `demeter`        | The law of Demeter: a unit talks to its neighbors only.        |
| `yagni`          | Hard to read.                                                  |
| `kiss`           | Used by many projects.                                         |
| `dry`            | Used by many projects.                                         |
| `semver`         | Taken, and it names a tool.                                    |
| `separation`     | Separation of concerns. Weak as a single word.                 |
| `convention`     | Convention over configuration. Weak.                           |
| `contract`       | The control interface is a contract. A common word.            |

### Software architecture patterns

| Name                | Fit                                                                              |
| ------------------- | -------------------------------------------------------------------------------- |
| `microkernel`       | A small kernel with plug-in subsystems. This is the architecture of the project. |
| `mediator`          | The Notification Center decouples the units.                                     |
| `blackboard`        | Units read and write a shared state through a policy.                            |
| `broker`            | The kernel routes packets between units.                                         |
| `hexagon`           | Ports and adapters. The processors and hosts are adapters.                       |
| `onion`             | Weak fit.                                                                        |
| `pipes-and-filters` | Processors in a chain. Long.                                                     |
| `outbox`            | The Sync outbox is a core pattern. It suggests only one subsystem.               |
| `saga`              | Weak fit.                                                                        |
| `bulkhead`          | The worker budget and the circuit breaker isolate failures.                      |
| `sidecar`           | Weak fit.                                                                        |
| `plugin`            | Too common.                                                                      |
| `observer`          | Views are observers. A common word.                                              |
| `cqrs`              | Commands and views are separate. Hard to read.                                   |

## Suggestion of the agent

This is an opinion. The choice is yours.

| Rank | Name          | Reason                                                                                       |
| ---- | ------------- | -------------------------------------------------------------------------------------------- |
| 1    | `microkernel` | It names the real architecture. The word "kernel" in WebKrnl matches. It is easy to explain. |
| 2    | `mediator`    | It names the role of the bus of the platform.                                                |
| 3    | `dataflow`    | It describes how packets move.                                                               |
| 4    | `blackboard`  | It is short and it is distinctive.                                                           |
| 5    | `automata`    | It is short, and it matches the lifecycle of each unit.                                      |

The address with the first choice is `github.com/webkrnl/microkernel`.
