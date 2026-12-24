import { createApp } from './app.ts';

const PORT = Number(process.env.PORT ?? 8787);
const { app, core } = await createApp();
await app.listen(PORT);
console.log(`The server listens on http://localhost:${PORT}.`);

// At shutdown, close the sockets of WebKrnl and the Nest app.
process.once('SIGINT', () => {
  core.close();
  void app.close().then(() => process.exit(0));
});
