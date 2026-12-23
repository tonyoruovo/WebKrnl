# Examples: `@webkrnl/server-workers`

The Workers binding sends the paths of WebKrnl from the Worker to a Durable Object, which runs one core.

## A Worker with WebKrnl and an application

<!-- example id="server-workers/worker" runtime="none" -->

The module of a Worker exports the class of the Durable Object and the handler of the Worker. The object reads a secret of the environment to check tokens. Declare the object in the `wrangler` configuration with the binding `WEBKRNL_HUB` and the class `WebKrnlHub`. The example does not run in the sandbox, because it needs the runtime of Workers.

```ts file=main.ts
import { createHubObject, createWorkersHandler } from '@webkrnl/server-workers';

const verify = (token: string | null, secret: string) =>
  token && token.endsWith(secret) ? { userId: token.slice(0, -secret.length) } : null;

export const WebKrnlHub = createHubObject((env) => ({
  authenticate: ({ token }) => verify(token, String(env.TOKEN_SECRET)),
}));

export default createWorkersHandler({
  binding: 'WEBKRNL_HUB',
  fallback: () => new Response('the application'),
});
```
