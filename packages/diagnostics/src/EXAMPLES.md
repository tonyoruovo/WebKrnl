# Examples: `@webkrnl/diagnostics`

The Diagnostics group: the Logger and Analytics as members of one unit. The examples of each member are in its folder: [`logger/`](logger/EXAMPLES.md) and [`analytics/`](analytics/EXAMPLES.md).

## Boot the Diagnostics group, and log an entry

<!-- example id="diagnostics/group" runtime="any" -->

An app boots the Diagnostics group with the Logger only: Analytics needs an endpoint or a `send` function. The Logger keeps the entry, and another part of the app reads it by its full id.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import { createDiagnostics } from '@webkrnl/diagnostics';

const kernel = new Kernel([createDiagnostics({ logger: { sessionId: 's1' } })], { routes: null });
await kernel.start();
console.log(
  'members:',
  kernel.unitIds.filter((id) => /^diagnostics\/[a-z-]+$/.test(id)).join(', '),
);

const logger = kernel.controls['diagnostics/logger'];
logger?.commands.log('WARN', 'The disk is almost full', { subsystemId: 'app' });
const [entry] = logger?.commands.query({ levels: ['WARN'] }) ?? [];
console.log(entry?.level, entry?.subsystemId, entry?.message);
await kernel.stop();
```

```text output
members: diagnostics/logger
WARN app The disk is almost full
```
