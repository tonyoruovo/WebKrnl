import { createApp } from './app.ts';

const PORT = Number(process.env.PORT ?? 8787);
const { core, server } = createApp();
server.listen(PORT, () => console.log(`The server listens on http://localhost:${PORT}.`));

// At shutdown, close the sockets of WebKrnl and the HTTP server.
process.once('SIGINT', () => {
  core.close();
  server.close(() => process.exit(0));
});
