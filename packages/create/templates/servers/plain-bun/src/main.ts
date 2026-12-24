import { createApp } from './app.ts';

const PORT = Number(process.env.PORT ?? 8787);
const { core, handlers } = createApp();
const server = Bun.serve({ port: PORT, ...handlers });
console.log(`The server listens on http://localhost:${server.port}.`);

// At shutdown, close the sockets of WebKrnl and the HTTP server.
process.once('SIGINT', () => {
  core.close();
  void server.stop().then(() => process.exit(0));
});
