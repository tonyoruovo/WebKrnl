# Examples: `@webkrnl/express`

`createExpressWebKrnl` gives an Express app the HTTP fallback and the socket of WebKrnl.

## WebKrnl in an Express app

<!-- example id="express/app" runtime="none" -->

The app parses JSON, answers the HTTP fallback of WebKrnl with the middleware, and keeps its own routes. The socket attaches to the server of `app.listen`. The example does not run in the sandbox, because it needs Express and a port. `express` stands for the default export of the package `express`.

```ts file=main.ts
import {
  createExpressWebKrnl,
  type IExpressWebKrnl,
  type TExpressMiddleware,
} from '@webkrnl/express';
import { createServerCore } from '@webkrnl/server-core';

declare const express: {
  (): {
    use(middleware: TExpressMiddleware): void;
    listen(port: number): Parameters<IExpressWebKrnl['attach']>[0];
  };
  json(): TExpressMiddleware;
};

const core = createServerCore({ authenticate: ({ token }) => (token ? { userId: token } : null) });
const webkrnl = createExpressWebKrnl(core);

const app = express();
app.use(express.json()); // the middleware uses the body that express.json() read
app.use(webkrnl.middleware); // the HTTP fallback; other paths go to the next route
webkrnl.attach(app.listen(8080)); // the socket on /socket
```
