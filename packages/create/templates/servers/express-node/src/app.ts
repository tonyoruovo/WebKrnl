/**
 * The server of {{name}}: an Express app with the WebKrnl handler (the HTTP
 * fallback on /global here, the socket on /socket with `attach`) and the API
 * of the app. It keeps the notes in memory: replace the map with your database.
 */
import { createExpressWebKrnl, type IExpressWebKrnl } from '@webkrnl/express';
import { createServerCore, type IServerCore } from '@webkrnl/server-core';
import express, { type Express } from 'express';

import { demoUserOf } from './auth.ts';

export function createApp(): {
  readonly app: Express;
  readonly core: IServerCore;
  readonly webkrnl: IExpressWebKrnl;
} {
  const core = createServerCore({ authenticate: ({ token }) => demoUserOf(token) });
  const webkrnl = createExpressWebKrnl(core);
  const notes = new Map<string, unknown>();
  const app = express();
  app.use(express.json());
  app.use(webkrnl.middleware);
  app.get('/health', (_request, response) => void response.sendStatus(204));
  app.get('/api/notes', (_request, response) => void response.json([...notes.keys()]));
  app.put('/api/notes/:id', (request, response) => {
    notes.set(request.params.id, request.body);
    response.json({ ok: true });
  });
  app.delete('/api/notes/:id', (request, response) => {
    notes.delete(request.params.id);
    response.json({ ok: true });
  });
  return { app, core, webkrnl };
}
