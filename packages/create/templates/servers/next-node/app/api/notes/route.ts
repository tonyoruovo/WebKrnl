import { notes } from '../../../src/core.ts';

export const dynamic = 'force-dynamic';

/** The ids of the notes. */
export function GET(): Response {
  return Response.json([...notes.keys()]);
}
