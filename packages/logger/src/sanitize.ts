/**
 * @fileoverview
 * @summary Redacts sensitive values from log context before it is kept.
 * @description
 * A log outlives the request that produced it and may be persisted or
 * exported, so secrets must never reach it. {@linkcode sanitize} copies a
 * context object, replacing the value of every key that looks sensitive, and
 * turning values that cannot be cloned (functions, errors, class instances)
 * into plain descriptions.
 *
 * ```text
 *   { url: '/api', headers: { Authorization: 'Bearer x' }, error: new Error('boom') }
 *     --> { url: '/api', headers: { Authorization: '[REDACTED]' }, error: { name: 'Error', message: 'boom' } }
 *   ```
 *
 * @example
 * With the default patterns
 * ```ts
 * sanitize({ user: 'ada', password: 'hunter2' }); // { user: 'ada', password: '[REDACTED]' }
 * ```
 *
 * @example
 * With extra patterns
 * ```ts
 * sanitize({ ssn: '123' }, { patterns: [...DEFAULT_SENSITIVE_PATTERNS, 'ssn'] });
 * ```
 *
 * @author MathAid
 */

import { DEFAULT_SENSITIVE_PATTERNS, REDACTED } from './logger.const';
import type { TAnyFunction, ISanitizeOptions } from './logger.types';

/**
 * @summary Describes a function by its name, never by its source.
 * @description
 * JavaScript gives an anonymous function the name of the variable or of the
 * property key that holds it. A name that equals `key` came from the language,
 * not from the author, so it is left out.
 * @param {TAnyFunction} fn The function to describe.
 * @param {string} [key] The key of the property that holds `fn`, if any.
 * @returns {string} `'[Function name]'`, or `'[Function]'`.
 */
function describeFunction(fn: TAnyFunction, key?: string): string {
  const name = typeof fn.name === 'string' ? fn.name : '';
  return name === '' || name === key ? '[Function]' : `[Function ${name}]`;
}

/**
 * @summary Copies a log context, redacting sensitive keys and describing values that cannot be cloned.
 *
 * @description
 * - A key containing a sensitive pattern: its value becomes `'[REDACTED]'`.
 * - Plain objects and arrays: copied, recursively, up to `maxDepth`.
 * - `Error`: `{ name, message }` (the stack is left out: it can hold paths and data).
 * - `Date`: its ISO string. `bigint`: its decimal string.
 * - A function: `'[Function name]'`, with the name only. The source of the
 *   function never appears, because it can hold secrets. The text is
 *   `'[Function]'` when the function has no name, or when the language took
 *   the name from the key of the property (`{ retry: () => {} }`).
 * - A symbol: its description, or `'[Symbol]'`.
 * - Other class instances (`Map`, DOM nodes, ...): `'[ClassName]'`.
 * - A reference back to an enclosing object: `'[Circular]'`.
 *
 * The result is always `structuredClone`-able.
 *
 * @example
 * Example 1: Nested secrets
 * ```ts
 * sanitize({ request: { headers: { 'X-Api-Key': 'k' } } });
 * // { request: { headers: { 'X-Api-Key': '[REDACTED]' } } }
 * ```
 *
 * @example
 * Example 2: An error in context
 * ```ts
 * sanitize({ error: new TypeError('bad') }); // { error: { name: 'TypeError', message: 'bad' } }
 * ```
 *
 * @param {Readonly<Record<string, unknown>>} context The context to copy.
 * @param {ISanitizeOptions} [options] Patterns and depth.
 * @returns {Record<string, unknown>} The sanitized copy.
 *
 * @public
 */
export function sanitize(
  context: Readonly<Record<string, unknown>>,
  options: ISanitizeOptions = {},
): Record<string, unknown> {
  const patterns = (options.patterns ?? DEFAULT_SENSITIVE_PATTERNS).map((p) => p.toLowerCase());
  const maxDepth = options.maxDepth ?? 6;
  const seen = new WeakSet<object>();
  const sensitive = (key: string) => {
    const lower = key.toLowerCase();
    return patterns.some((pattern) => lower.includes(pattern));
  };

  const copy = (value: unknown, depth: number, key?: string): unknown => {
    switch (typeof value) {
      case 'function':
        return describeFunction(value as TAnyFunction, key);
      case 'symbol':
        return value.description ?? '[Symbol]';
      case 'bigint':
        return value.toString();
      case 'object':
        break;
      default:
        return value;
    }
    if (value === null) return null;
    if (value instanceof Error) return { name: value.name, message: value.message };
    if (value instanceof Date) return value.toISOString();
    if (seen.has(value)) return '[Circular]';
    const isArray = Array.isArray(value);
    const prototype = Object.getPrototypeOf(value) as object | null;
    if (!isArray && prototype !== Object.prototype && prototype !== null) {
      return `[${(value as object).constructor?.name ?? 'Object'}]`;
    }
    if (depth >= maxDepth) return '[Truncated]';
    seen.add(value); // ancestors only: a value shared by two branches is copied twice
    let out: unknown;
    if (isArray) {
      out = value.map((item) => copy(item, depth + 1));
    } else {
      const record: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(value)) {
        record[key] = sensitive(key) ? REDACTED : copy(item, depth + 1, key);
      }
      out = record;
    }
    seen.delete(value);
    return out;
  };

  return copy(context, 0) as Record<string, unknown>;
}
