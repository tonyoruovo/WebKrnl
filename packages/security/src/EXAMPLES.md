# Examples: `@webkrnl/security`

The Security group: Auth, Crypto and Consent as members of one unit. The examples of each member are in its folder: [`auth/`](auth/EXAMPLES.md), [`crypto/`](crypto/EXAMPLES.md) and [`consent/`](consent/EXAMPLES.md).

## Boot the Security group, and read a member by its full id

<!-- example id="security/group" runtime="any" -->

An app boots the Security group with Consent only. Another subsystem reads the grants of Consent by its full id, `security/consent`. No member is centralized, so the whole group can be unloaded.

```ts file=main.ts
import { Kernel, defineSubsystem } from '@webkrnl/core';
import { createSecurity, type IConsentControl } from '@webkrnl/security';

const reports = defineSubsystem({
  id: 'reports',
  scope: 'tab',
  kind: 'featurized',
  requires: [{ target: 'security/consent' }],
  state: { initial: {} },
  control: (ctx) => ({
    commands: {
      allowed: () =>
        ctx.dependency<IConsentControl>('security/consent')!.commands.isGranted('analytics'),
    },
    views: {},
  }),
});

const kernel = new Kernel([createSecurity({ crypto: false }), reports], { routes: null });
await kernel.start();
console.log('members:', kernel.unitIds.filter((id) => id.startsWith('security/')).join(', '));

kernel.controls['security/consent']?.commands.grant('analytics');
console.log('analytics allowed:', kernel.controls.reports?.commands.allowed());

await kernel.unload('security');
console.log('reports after the unload:', kernel.statuses.getSnapshot().reports?.status);
await kernel.stop();
```

```text output
members: security/consent
analytics allowed: true
reports after the unload: SUSPENDED
```
