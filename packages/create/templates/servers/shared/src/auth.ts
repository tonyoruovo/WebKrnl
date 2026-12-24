/**
 * Finds the user of a request to the WebKrnl server.
 *
 * DEMO ONLY: this accepts any token, and the token is the id of its user. A
 * client without a token is refused. Replace this function with the check of
 * your sign-in, for example the verification of a JWT, or a session cookie
 * (`request.headers.get('cookie')`).
 */
export function demoUserOf(token: string | null): { userId: string } | null {
  return token ? { userId: token } : null;
}
