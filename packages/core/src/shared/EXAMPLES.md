# Examples: `@webkrnl/core`, the shared helpers

Helpers that every module uses: backoff delays, validators and immutable values. The kernel has its own folder, [`kernel/`](kernel/EXAMPLES.md).

## Retry a failed call with backoff

<!-- example id="core/backoff" runtime="any" -->

`computeBackoff` gives the wait before each retry. Use a jitter strategy in production. This example uses `exponential`, which has no randomness.

```ts file=main.ts
import { computeBackoff } from '@webkrnl/core';

let calls = 0;
async function flakyUpload(): Promise<string> {
  calls += 1;
  if (calls < 3) throw new Error('HTTP 503');
  return 'uploaded';
}

for (let attempts = 1; ; attempts++) {
  try {
    console.log(await flakyUpload(), 'after', attempts, 'attempts');
    break;
  } catch (error) {
    const wait = computeBackoff({ base: 10, attempts, strategy: 'exponential' });
    console.log(`attempt ${attempts} failed (${(error as Error).message}), waiting ${wait} ms`);
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
}
```

```text output
attempt 1 failed (HTTP 503), waiting 20 ms
attempt 2 failed (HTTP 503), waiting 40 ms
uploaded after 3 attempts
```

## Check a value that comes from outside

<!-- example id="core/validators" runtime="any" -->

A settings file sets the log level and the host kind as plain strings. The validators test them at run time before the values reach the kernel. `isOneOf` builds the same check for a list of your own.

```ts file=main.ts
import { isHostKind, isLogLevel, isOneOf } from '@webkrnl/core';

const config: Record<string, unknown> = JSON.parse(
  '{"level":"WARN","host":"service","region":"eu"}',
);

console.log('level valid:', isLogLevel(config.level));
console.log('host valid:', isHostKind(config.host));
console.log('region valid:', isOneOf(['eu', 'us'] as const, config.region));
```

```text output
level valid: true
host valid: false
region valid: true
```

## Turn a failed call into a value

<!-- example id="core/promise-outcome" runtime="any" -->

`toPromiseOutcome` gives `[undefined, result]` when the promise resolves. It gives `[error]` when the promise rejects with one of the errors that you name. Other errors still reject, so a bug does not look like an expected failure.

```ts file=main.ts
import { toPromiseOutcome } from '@webkrnl/core';

class NotFoundError extends Error {}

async function findNote(id: string): Promise<string> {
  if (id === 'n1') return 'Shopping list';
  if (id === 'n2') throw new NotFoundError(id);
  throw new TypeError('the database is closed');
}

const [, title] = await toPromiseOutcome(findNote('n1'), NotFoundError);
console.log('found:', title);

const [error] = await toPromiseOutcome(findNote('n2'), NotFoundError);
console.log('handled:', error?.constructor.name);

await toPromiseOutcome(findNote('n3'), NotFoundError).catch((unexpected: Error) =>
  console.log('rejected:', unexpected.message),
);
```

```text output
found: Shopping list
handled: NotFoundError
rejected: the database is closed
```

## Freeze a configuration

<!-- example id="core/deep-freeze" runtime="any" -->

`deepFreeze` freezes an object and every object in it, so code that shares the configuration cannot change it by mistake.

```ts file=main.ts
import { deepFreeze } from '@webkrnl/core';

const config = deepFreeze({ api: { baseUrl: '/api', retries: 3 }, features: ['sync'] });

console.log('api frozen:', Object.isFrozen(config.api));
console.log('features frozen:', Object.isFrozen(config.features));
```

```text output
api frozen: true
features frozen: true
```
