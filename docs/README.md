# Documentation

This folder has the current documents of WebKrnl. The documents of the first release line are in [`../old-docs/`](../old-docs).

| Document                                                           | Purpose                                                |
| ------------------------------------------------------------------ | ------------------------------------------------------ |
| [`getting-started.md`](getting-started.md)                         | Make an app, or add the packages to one.               |
| [`bible/`](bible/README.md)                                        | The primitives, the rules of the code, and cookbooks.  |
| [`contributing.md`](contributing.md)                               | Set up, branches, commits, conventions, release.       |
| [`ARCHITECTURE.md`](ARCHITECTURE.md)                               | The design. §23 has the source conventions.            |
| [`PLAN.md`](PLAN.md)                                               | Milestones M0 to M21 with gates, and open questions.   |
| [`proposals/CHANGE-CATEGORIES.md`](proposals/CHANGE-CATEGORIES.md) | The 44 change items, in five levels.                   |
| [`WIRE-PROTOCOL.md`](WIRE-PROTOCOL.md)                             | The contract between the platform and your server.     |
| [`CONFORMANCE.md`](CONFORMANCE.md)                                 | The rules that a kernel and a unit follow, with tests. |
| [`RUNTIMES.md`](RUNTIMES.md)                                       | The runtimes of each package.                          |
| [`CANARY.md`](CANARY.md)                                           | Install the newest build of `staging`.                 |
| [`EXAMPLES-FORMAT.md`](EXAMPLES-FORMAT.md)                         | The format of every `EXAMPLES.md`.                     |
| [`devlog.md`](devlog.md)                                           | Why the project changed.                               |
| [`changelog.md`](changelog.md)                                     | A pointer to `CHANGELOG.md` at the root.               |
| [`project-names.md`](project-names.md)                             | Candidate names for the repository.                    |

Precedence when documents disagree: [`../old-docs/proposals/README.md`](../old-docs/proposals/README.md) > `ARCHITECTURE.md` > the per-subsystem proposals in `../old-docs/proposals/`.

The coding and directory rules for contributors and for LLMs are in the project skill `.claude/skills/webkrnl-conventions/SKILL.md`.
