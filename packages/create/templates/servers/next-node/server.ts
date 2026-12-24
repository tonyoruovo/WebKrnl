/**
 * The custom server of {{name}}: Next on the paths of the app, and the
 * WebKrnl socket on /socket. A route handler of Next cannot accept a
 * WebSocket, so Next runs inside the server of @webkrnl/server-node.
 */
import { createNodeServer } from '@webkrnl/server-node';
import next from 'next';

import { core } from './src/core.ts';

const PORT = Number(process.env.PORT ?? 8787);
const app = next({ dev: !process.argv.includes('--production') });
const handle = app.getRequestHandler();
await app.prepare();

const server = createNodeServer(core, {
  fallback: (request, response) => void handle(request, response),
});
server.listen(PORT, () => console.log(`The server listens on http://localhost:${PORT}.`));

// At shutdown, close the sockets of WebKrnl and the HTTP server.
process.once('SIGINT', () => {
  core.close();
  server.close(() => process.exit(0));
});
