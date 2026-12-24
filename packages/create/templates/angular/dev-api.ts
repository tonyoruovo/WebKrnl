/**
 * The API of the app for development: a small mock with PUT and DELETE
 * /api/notes/<id> and GET /api/notes, on http://localhost:8787. `npm run api`
 * starts it, and the dev server of Angular sends /api to it
 * (proxy.conf.json). Replace it with your server. A scaffold with a server
 * (`npm init @webkrnl -- --server`) has no mock: the server answers there.
 */
import { createServer } from 'node:http';

const PORT = 8787;
const notes = new Map<string, unknown>();

createServer((request, response) => {
  const url = request.url ?? '';
  if (!url.startsWith('/api/notes')) {
    response.statusCode = 404;
    response.end();
    return;
  }
  let body = '';
  request.on('data', (chunk) => (body += chunk));
  request.on('end', () => {
    const id = decodeURIComponent(url.slice('/api/notes/'.length));
    if (request.method === 'PUT') notes.set(id, body ? JSON.parse(body) : null);
    if (request.method === 'DELETE') notes.delete(id);
    response.setHeader('content-type', 'application/json');
    response.end(JSON.stringify(request.method === 'GET' ? [...notes.keys()] : { ok: true }));
  });
}).listen(PORT, () => console.log(`The mock API answers on http://localhost:${PORT}/api/notes.`));
