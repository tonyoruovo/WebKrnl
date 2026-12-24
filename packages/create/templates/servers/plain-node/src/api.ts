/**
 * The API of the app: GET /health, and the notes of Sync (GET /api/notes,
 * PUT and DELETE /api/notes/<id>). It keeps the notes in memory: replace the
 * map with your database.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';

const notes = new Map<string, unknown>();

/** Answers a request of the API, and `404` for another path. */
export function api(request: IncomingMessage, response: ServerResponse): void {
  const { pathname } = new URL(request.url ?? '/', 'http://localhost');
  const send = (status: number, body?: unknown) => {
    response.statusCode = status;
    if (body !== undefined) response.setHeader('content-type', 'application/json');
    response.end(body === undefined ? undefined : JSON.stringify(body));
  };
  if (pathname === '/health') return send(204);
  if (pathname === '/api/notes' && request.method === 'GET') return send(200, [...notes.keys()]);
  if (!pathname.startsWith('/api/notes/')) return send(404);
  const id = decodeURIComponent(pathname.slice('/api/notes/'.length));
  if (request.method === 'DELETE') {
    notes.delete(id);
    return send(200, { ok: true });
  }
  if (request.method !== 'PUT') return send(405);
  let body = '';
  request.on('data', (chunk: Buffer) => (body += chunk.toString()));
  request.on('end', () => {
    notes.set(id, body ? JSON.parse(body) : null);
    send(200, { ok: true });
  });
}
