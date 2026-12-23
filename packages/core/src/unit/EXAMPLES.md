# Examples: `@webkrnl/core`, the unit module

The building blocks of the kernel: the lifecycle of a unit, the dependency graph, and the binding to a unit that starts later. The kernel itself is in [`shared/kernel/`](../shared/kernel/EXAMPLES.md).

## Bind to a subsystem that starts later

<!-- example id="core/late-binding" runtime="any" -->

An audit log starts before the storage it writes to. It buffers entries in a `LateBinding`, and `ctx.watch` binds the buffer when storage starts.

```ts file=main.ts
import { Kernel, LateBinding, defineSubsystem } from '@webkrnl/core';

const written: string[] = [];
const buffer = new LateBinding<string>({ capacity: 100 });

const storage = defineSubsystem({
  id: 'storage',
  scope: 'tab',
  kind: 'featurized',
  state: { initial: {} },
  control: () => ({ commands: { append: (line: string) => void written.push(line) }, views: {} }),
});
type StorageControl = ReturnType<typeof storage.control>;

const audit = defineSubsystem({
  id: 'audit',
  scope: 'tab',
  kind: 'featurized',
  requires: [{ target: 'storage', kind: 'optional' }],
  state: { initial: {} },
  init: (ctx) => {
    ctx.watch<StorageControl>('storage', (storage) => {
      if (storage) void buffer.bind((line) => storage.commands.append(line));
      else buffer.unbind();
    });
  },
  control: () => ({ commands: { record: (line: string) => void buffer.write(line) }, views: {} }),
});
type AuditControl = ReturnType<typeof audit.control>;

const kernel = new Kernel([audit, storage]);
await kernel.start();
await kernel.unit('storage').suspend(); // storage stops for a moment

const log = kernel.unit<AuditControl>('audit').control!;
log.commands.record('user signed in');
console.log('written while storage is suspended:', written.length);

await kernel.unit('storage').resume();
await new Promise((resolve) => setTimeout(resolve, 0));
console.log('written after it resumed:', JSON.stringify(written));
await kernel.stop();
```

```text output
written while storage is suspended: 0
written after it resumed: ["user signed in"]
```

## Check a configuration before it boots

<!-- example id="core/dependency-graph" runtime="any" -->

A build script checks the list of subsystems of an app. It prints the boot order, finds a dependency that is not installed, and finds a cycle, without starting a kernel.

```ts file=main.ts
import { DependencyGraph } from '@webkrnl/core';

const graph = new DependencyGraph([
  { id: 'storage', requires: [] },
  { id: 'auth', requires: [{ target: 'storage' }] },
  { id: 'analytics', requires: [{ target: 'consent' }] },
]);
console.log('boot order:', graph.order().join(' -> '));
console.log('analytics misses:', graph.missing('analytics').join(', '));

const cyclic = new DependencyGraph([
  { id: 'a', requires: [{ target: 'b' }] },
  { id: 'b', requires: [{ target: 'a' }] },
]);
try {
  cyclic.validate();
} catch (error) {
  console.log((error as Error).name);
}
```

```text output
boot order: storage -> auth -> analytics
analytics misses: consent
DependencyCycleError
```

## Know which status changes are allowed

<!-- example id="core/transitions" runtime="any" -->

A debug panel shows a unit's status. `canTransition` tells which next status is possible, with the same table that the kernel uses.

```ts file=main.ts
import { canTransition, isDependencyKind, TRANSITIONS } from '@webkrnl/core';

console.log('READY -> BUSY:', canTransition('READY', 'BUSY'));
console.log('DESTROYED -> READY:', canTransition('DESTROYED', 'READY'));
console.log('from FAILED:', TRANSITIONS.FAILED.join(', '));
console.log('"optional" is a dependency kind:', isDependencyKind('optional'));
```

```text output
READY -> BUSY: true
DESTROYED -> READY: false
from FAILED: INITIALIZING, DISABLED, DESTROYING
"optional" is a dependency kind: true
```
