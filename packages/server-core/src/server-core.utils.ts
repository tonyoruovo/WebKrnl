/**
 * @fileoverview
 * @summary The pure helpers of `@webkrnl/server-core`: tokens, frame sizes and the poll log.
 * @author MathAid
 */

import type { IPollEntry, IPollLog } from './server-core.types';

/**
 * @summary The token of a request: the `Authorization: Bearer` header, then the `access_token` query parameter.
 * @example
 * Example 1: A header
 * ```ts
 * tokenOf(new Request('https://x/global/poll', { headers: { authorization: 'Bearer t1' } })); // 't1'
 * ```
 * @example
 * Example 2: No token
 * ```ts
 * tokenOf(new Request('https://x/socket')); // null
 * ```
 * @param {Request} request The request.
 * @returns {string | null} The token, or `null`.
 * @public
 */
export function tokenOf(request: Request): string | null {
  const header = request.headers.get('authorization');
  const match = header ? /^Bearer\s+(.+)$/i.exec(header.trim()) : null;
  if (match) return match[1]!;
  return new URL(request.url).searchParams.get('access_token') || null;
}

/**
 * @summary Tells whether a text frame is larger than a number of bytes (UTF-8).
 * @description It counts the bytes only when the length of the text cannot decide.
 * @param {string} text The frame.
 * @param {number} max The largest size, in bytes.
 * @returns {boolean} `true` when the frame is too large.
 * @internal
 */
export function isTooLarge(text: string, max: number): boolean {
  if (text.length * 3 <= max) return false; // a UTF-16 unit is at most 3 bytes of UTF-8
  if (text.length > max) return true;
  return new TextEncoder().encode(text).length > max;
}

/**
 * @summary Creates a poll log.
 * @param {object} limits The number of envelopes, the age in milliseconds, and the clock.
 * @returns {IPollLog} The log.
 * @internal
 */
export function createPollLog(limits: {
  readonly maxLog: number;
  readonly ttlMs: number;
  readonly now: () => number;
}): IPollLog {
  const entries: IPollEntry[] = [];
  let last = 0;
  const trim = () => {
    const oldest = limits.now() - limits.ttlMs;
    while (entries.length > limits.maxLog || (entries[0] && entries[0].at < oldest)) {
      entries.shift();
    }
  };
  return {
    get last() {
      return last;
    },
    append(entry) {
      entries.push({ ...entry, seq: ++last, at: limits.now() });
      trim();
    },
    after(cursor, channels, audience) {
      trim();
      return entries.filter(
        (e) => e.seq > cursor && e.audience === audience && channels.has(e.channel),
      );
    },
  };
}
