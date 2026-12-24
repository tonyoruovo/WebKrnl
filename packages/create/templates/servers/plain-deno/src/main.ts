import { createApp } from './app.ts';

const PORT = Number(Deno.env.get('PORT') ?? 8787);
const { core, handler } = createApp();
const server = Deno.serve({ port: PORT }, handler);

// At shutdown, close the sockets of WebKrnl and the HTTP server.
Deno.addSignalListener('SIGINT', () => {
  core.close();
  void server.shutdown().then(() => Deno.exit(0));
});
