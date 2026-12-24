/**
 * The API of the app: GET /health, and the notes of Sync (GET /api/notes,
 * PUT and DELETE /api/notes/<id>). It keeps the notes in memory: replace the
 * map with your database.
 */
const notes = new Map<string, unknown>();

/** Answers a request of the API, or returns `null` for another path. */
export async function handleApi(request: Request): Promise<Response | null> {
  const { pathname } = new URL(request.url);
  if (pathname === '/health') return new Response(null, { status: 204 });
  if (pathname === '/api/notes' && request.method === 'GET')
    return Response.json([...notes.keys()]);
  if (!pathname.startsWith('/api/notes/')) return null;
  const id = decodeURIComponent(pathname.slice('/api/notes/'.length));
  if (request.method === 'PUT') notes.set(id, await request.json());
  else if (request.method === 'DELETE') notes.delete(id);
  else return new Response(null, { status: 405 });
  return Response.json({ ok: true });
}
