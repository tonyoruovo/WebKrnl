# Examples: the sanitizer of `@webkrnl/diagnostics`

`sanitize` copies a log context, replaces the values of sensitive keys, and describes the values that `structuredClone` cannot copy. The Logger runs it on each context.

## Clean data before you log it

<!-- example id="diagnostics/logger-sanitize" runtime="any" -->

`sanitize` is the function that the Logger runs on each context. Use it directly before you send data to an error tracker. Add patterns for the secrets of your app.

```ts file=main.ts
import { DEFAULT_SENSITIVE_PATTERNS, sanitize } from '@webkrnl/diagnostics';

const report = sanitize(
  {
    user: { email: 'ada@example.com', apiKey: 'k-123' },
    card: '4111 1111 1111 1111',
    error: new TypeError('Cannot read properties of undefined'),
    retry: () => {},
  },
  { patterns: [...DEFAULT_SENSITIVE_PATTERNS, 'card', 'email'] },
);
console.log(JSON.stringify(report, null, 2));
```

```text output
{
  "user": {
    "email": "[REDACTED]",
    "apiKey": "[REDACTED]"
  },
  "card": "[REDACTED]",
  "error": {
    "name": "TypeError",
    "message": "Cannot read properties of undefined"
  },
  "retry": "[Function retry]"
}
```
