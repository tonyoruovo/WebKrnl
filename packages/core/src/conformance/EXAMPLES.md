# Examples: `@webkrnl/core/conformance`

Suites that check the kernel and any unit against the written rules of `docs/CONFORMANCE.md`. A team that did not write WebKrnl runs them to check a build, a fork or its own unit. Each suite returns a report with one result for each rule id.

## Check a unit of an application

<!-- example id="core/conformance-unit" runtime="any" -->

A team writes a cart for its shop and wants to know if the cart follows the rules of a unit, the sign-out wipe included. The suite boots the cart, puts an item in it through `seed`, signs a test user in and out, and reports each rule.

```ts file=main.ts
import { createControlInterface, defineSubsystem, watchSignOut } from '@webkrnl/core';
import { runUnitConformance } from '@webkrnl/core/conformance';

const cart = defineSubsystem({
  id: 'cart',
  scope: 'tab',
  kind: 'featurized',
  requires: [{ target: 'security/auth', kind: 'optional' }],
  state: {
    initial: { items: [] as string[] },
    policy: { items: { readable: true, persisted: true } },
  },
  init: (ctx) => watchSignOut(ctx, () => ctx.state.update((s) => void (s.items = []))),
  control: (ctx) =>
    createControlInterface(ctx, {
      commands: { add: (item: string) => ctx.state.update((s) => void s.items.push(item)) },
    }),
});
type TCartControl = ReturnType<typeof cart.control>;

const report = await runUnitConformance(cart, {
  seed: (control) => (control as TCartControl).commands.add('book'),
  userData: ['items'],
});
for (const result of report.results) console.log(`${result.id} ${result.outcome}`);
console.log(`passed: ${report.passed}`);
```

```text output
UNIT-01 pass
UNIT-02 pass
UNIT-03 pass
UNIT-04 pass
UNIT-05 pass
UNIT-06 pass
UNIT-07 pass
UNIT-08 pass
UNIT-09 pass
UNIT-10 pass
UNIT-11 pass
UNIT-12 pass
passed: true
```

## Check the kernel of a fork

<!-- example id="core/conformance-kernel" runtime="any" -->

A team keeps a fork of `@webkrnl/core` with a change to the lifecycle. Before a release, it runs the rules of the kernel and stops when a rule of the level `must` fails.

```ts file=main.ts
import { runKernelConformance } from '@webkrnl/core/conformance';

const report = await runKernelConformance();
const failed = report.results.filter((result) => result.outcome === 'fail');
console.log(`suite: ${report.suite}`);
console.log(`failed: ${failed.length}`);
console.log(`passed: ${report.passed}`);
```

```text output
suite: kernel
failed: 0
passed: true
```

## Write rules of your own

<!-- example id="core/conformance-own-rules" runtime="any" -->

A shop has rules for its price list. `runConformanceRules` runs them in the same format as the suites of WebKrnl, so one report tool reads both. A failed rule of the level `should` is a warning, so the report still passes.

```ts file=main.ts
import { assertRule, runConformanceRules } from '@webkrnl/core/conformance';

const prices = new Map([['book', 12]]);

const report = await runConformanceRules('shop', [
  {
    id: 'SHOP-01',
    level: 'must',
    title: 'Each price is positive.',
    run: () =>
      assertRule(
        [...prices.values()].every((p) => p > 0),
        'A price is not positive.',
      ),
  },
  {
    id: 'SHOP-02',
    level: 'should',
    title: 'The pen has a price.',
    run: () => assertRule(prices.has('pen'), 'The pen has no price.'),
  },
]);
for (const r of report.results) {
  console.log(`${r.id} ${r.level} ${r.outcome}${r.detail ? `: ${r.detail}` : ''}`);
}
console.log(`passed: ${report.passed}`);
```

```text output
SHOP-01 must pass
SHOP-02 should fail: The pen has no price.
passed: true
```
