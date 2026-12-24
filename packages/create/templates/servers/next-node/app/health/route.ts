/** The health check: the reachability probe of the app can request it. */
export function GET(): Response {
  return new Response(null, { status: 204 });
}
