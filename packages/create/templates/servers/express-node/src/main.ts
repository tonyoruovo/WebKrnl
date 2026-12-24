import { createApp } from './app.ts';

const PORT = Number(process.env.PORT ?? 8787);
const { app, core, webkrnl } = createApp();
const server = app.listen(PORT, () =>
  console.log(`The server listens on http://localhost:${PORT}.`),
);
webkrnl.attach(server); // the socket on /socket

// At shutdown, close the sockets of WebKrnl and the HTTP server.
process.once('SIGINT', () => {
  core.close();
  server.close(() => process.exit(0));
});
