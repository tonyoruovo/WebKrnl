import { notes } from '../../../../src/core.ts';

interface Context {
  readonly params: Promise<{ readonly id: string }>;
}

/** Keeps a note. */
export async function PUT(request: Request, { params }: Context): Promise<Response> {
  notes.set((await params).id, await request.json());
  return Response.json({ ok: true });
}

/** Removes a note. */
export async function DELETE(_request: Request, { params }: Context): Promise<Response> {
  notes.delete((await params).id);
  return Response.json({ ok: true });
}
