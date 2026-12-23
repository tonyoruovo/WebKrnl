/**
 * @fileoverview
 * @summary The validators of `@webkrnl/global-state`.
 * @author MathAid
 */

import type { TImportance } from '@webkrnl/core';
import { isOneOf, IMPORTANCE } from '@webkrnl/core';

import { PLATFORM_STATUSES } from './global-state.const';
import type { TPlatformStatus } from './global-state.types';

/**
 * @summary Tells whether work of an importance is admitted in a platform status.
 *
 * @example
 * Example 1: Critical work always passes (until shutdown)
 * ```ts
 * canAccept('BUSY', 'CRITICAL'); // true
 * canAccept('STOPPED', 'CRITICAL'); // false
 * ```
 *
 * @example
 * Example 2: Low-priority work waits out a degraded platform
 * ```ts
 * canAccept('DEGRADED', 'LOW'); // false
 * canAccept('DEGRADED', 'MEDIUM'); // true
 * ```
 *
 * @param {TPlatformStatus} status The platform status.
 * @param {TImportance} importance The work's importance.
 * @returns {boolean} `true` when the work is admitted.
 *
 * @public
 */
export function canAccept(status: TPlatformStatus, importance: TImportance): boolean {
  if (status === 'STOPPED') return false;
  if (importance === IMPORTANCE.CRITICAL) return true;
  if (status === 'BUSY') return false;
  if (status === 'DEGRADED' && importance === IMPORTANCE.LOW) return false;
  return true;
}

/**
 * @summary Tells whether a value is a platform status ({@linkcode TPlatformStatus}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isPlatformStatus('INITIALIZING'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isPlatformStatus('initializing'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TPlatformStatus}.
 * @public
 */
export function isPlatformStatus(value: unknown): value is TPlatformStatus {
  return isOneOf(PLATFORM_STATUSES, value);
}

/**
 * @summary Tells whether a host name is local: `localhost`, a name that ends in `.localhost`, a loopback address or `0.0.0.0`.
 * @description The host comes from `URL.hostname`, which writes IPv4
 * addresses in the dotted form and IPv6 addresses in brackets.
 * @param {string} hostname The host name.
 * @returns {boolean} `true` for a local host.
 * @internal
 */
export function isLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  return (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === '0.0.0.0' ||
    /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) ||
    host === '[::1]' ||
    host === '[::]' ||
    /^\[::ffff:7f[0-9a-f]{2}:[0-9a-f]{1,4}\]$/.test(host)
  );
}

/**
 * @summary Finds what is wrong with the URL of a reachability probe.
 * @description The rules of {@linkcode IReachabilityOptions.url}. With the
 * protocol of the page, an `http:` URL in a page served with `https:` is
 * wrong too (mixed content).
 * @param {unknown} value The value to check.
 * @param {string} [pageProtocol] The protocol of the page, for example `'https:'`.
 * @returns {string | null} The reason, or `null` when the URL is valid.
 * @internal
 */
export function probeUrlProblem(value: unknown, pageProtocol?: string): string | null {
  if (typeof value !== 'string') return 'the value is not a string.';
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
  if (isLocalHost(url.hostname)) {
    return `${url.hostname} is a local host. Use the address of a server that the users reach.`;
  }
  if (pageProtocol === 'https:' && url.protocol === 'http:') {
    return 'the page uses https:, so the browser blocks an http: URL (mixed content). Use https:.';
  }
  return null;
}

/**
 * @summary Tells whether a value is a valid URL for the reachability probe.
 * @description
 * An absolute `http:` or `https:` URL without a user name or a password, on
 * a host that is not local (see {@linkcode IReachabilityOptions.url}). It
 * does not know the page, so it does not check mixed content:
 * {@linkcode createReachabilityProbe} does.
 * @example
 * Example 1: A valid value
 * ```ts
 * isProbeUrl('https://api.example.com/health'); // true
 * ```
 * @example
 * Example 2: A local host
 * ```ts
 * isProbeUrl('http://localhost:3000/health'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when the probe accepts the URL.
 * @public
 */
export function isProbeUrl(value: unknown): value is string {
  return probeUrlProblem(value) === null;
}
