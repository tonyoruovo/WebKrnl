/**
 * The API of the dev server of this app.
 *
 * Without a server, it is a small mock of the API of the app, for development
 * and the tests: PUT and DELETE /api/notes/<id>, GET /api/notes. Replace it
 * with your server. With a server (`npm init @webkrnl -- --server`), SERVER is
 * its address, and the dev server sends /api, /health and the paths of
 * WebKrnl (/socket, /global) to it.
 */
import type { Connect, Plugin, ProxyOptions } from 'vite';

/** The address of the server in server/, or '' without one. */
export const SERVER: string = '{{serverUrl}}';

export function devApi(): Plugin {
  if (SERVER) {
    const proxy: Record<string, ProxyOptions> = {
      '/api': { target: SERVER },
      '/health': { target: SERVER },
      '/global': { target: SERVER },
      '/socket': { target: SERVER, ws: true },
    };
    return { name: 'dev-api', config: () => ({ server: { proxy }, preview: { proxy } }) };
  }
  const notes = new Map<string, unknown>();
  const handle: Connect.NextHandleFunction = (request, response, next) => {
    const url = request.url ?? '';
    if (!url.startsWith('/api/notes')) return next();
    let body = '';
    request.on('data', (chunk) => (body += chunk));
    request.on('end', () => {
      const id = decodeURIComponent(url.slice('/api/notes/'.length));
      if (request.method === 'PUT') notes.set(id, body ? JSON.parse(body) : null);
      if (request.method === 'DELETE') notes.delete(id);
      response.setHeader('content-type', 'application/json');
      response.end(JSON.stringify(request.method === 'GET' ? [...notes.keys()] : { ok: true }));
    });
  };
  return {
    name: 'dev-api',
    configureServer: (server) => void server.middlewares.use(handle),
    configurePreviewServer: (server) => void server.middlewares.use(handle),
  };
}
