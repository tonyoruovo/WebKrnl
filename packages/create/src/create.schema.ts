/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/create`.
 * @author MathAid
 */

import { TEMPLATES } from './create.const.ts';
import type { TTemplate } from './create.types.ts';

/**
 * @summary Tells whether a value is the name of a template ({@linkcode TTemplate}).
 * @description Use it to check a value that comes from outside the program,
 * for example from the command line.
 * @example
 * Example 1: A valid value
 * ```ts
 * isTemplate('vue'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isTemplate('solid'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TTemplate}.
 * @public
 */
export function isTemplate(value: unknown): value is TTemplate {
  return (TEMPLATES as readonly unknown[]).includes(value);
}

/**
 * @summary Finds what is wrong with the URL of the reachability probe of a new app.
 * @description
 * The same rule as `isProbeUrl` of `@webkrnl/global-state`: an absolute
 * `http:` or `https:` URL without a user name or a password, on a host that
 * is not local. The scaffolder has no dependencies, so it keeps its own copy
 * of the rule. A test compares the two.
 * @example
 * Example 1: A valid URL
 * ```ts
 * probeUrlProblem('https://api.example.com/health'); // null
 * ```
 * @example
 * Example 2: A local host
 * ```ts
 * probeUrlProblem('http://localhost:3000/health'); // 'localhost is a local host. ...'
 * ```
 * @param {string} value The URL.
 * @returns {string | null} The reason, or `null` when the URL is valid.
 * @public
 */
export function probeUrlProblem(value: string): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return `"${value}" is not an absolute URL.`;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return `use http: or https:, not ${url.protocol}`;
  }
  if (url.username || url.password) {
    return 'remove the user name and the password. fetch refuses a URL with them.';
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  const local =
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === '0.0.0.0' ||
    /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) ||
    host === '[::1]' ||
    host === '[::]' ||
    /^\[::ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}\]$/.test(host);
  if (local)
    return `${url.hostname} is a local host. Use the address of a server that the users reach.`;
  return null;
}
