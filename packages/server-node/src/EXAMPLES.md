# Examples: `@webkrnl/server-node`

The Node binding gives the sockets and the HTTP requests of a Node server to `@webkrnl/server-core`.

## A server for WebKrnl and an application

<!-- example id="server-node/server" runtime="none" -->

A Node server answers the socket of WebKrnl on `/socket`, its HTTP fallback on `/global`, and the requests of the application on the other paths. The application finds the user from the token. The example does not run in the sandbox, because it listens on a port.

```ts file=main.ts
import { createServerCore } from '@webkrnl/server-core';
import { createNodeServer } from '@webkrnl/server-node';

const sessions = new Map([['token-of-alice', 'alice']]);
const core = createServerCore({
  authenticate: ({ token }) => {
    const userId = token ? sessions.get(token) : undefined;
    return userId ? { userId } : null;
  },
});
const server = createNodeServer(core, {
  fallback: (_req, res) =>
    res.writeHead(200, { 'content-type': 'text/plain' }).end('the application'),
});
server.listen(8080, () => console.log('listening on 8080'));
```
