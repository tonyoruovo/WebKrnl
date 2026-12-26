/**
 * @fileoverview
 * @summary The helpers of the conformance suites: run a list of rules into a report, and check a condition of a rule.
 * @author MathAid
 */
import { after } from '../shared/shared.io';

import { RULE_LEVEL, RULE_OUTCOME } from './conformance.const';
import { RuleFailedError, RuleSkippedError } from './conformance.error';
import type {
  IConformanceReport,
  IConformanceRule,
  IConformanceRunOptions,
  IRuleResult,
} from './conformance.types';

/** The time limit of a rule when the options do not give one, in milliseconds. */
const DEFAULT_TIMEOUT_MS = 5_000;

/**
 * @summary Throws {@linkcode RuleFailedError} when a condition of a rule is false.
 * @example
 * Example 1: In the procedure of a rule
 * ```ts
 * assertRule(status === 'READY', `The status is ${status}, not READY.`);
 * ```
 * @example
 * Example 2: Narrowing a value
 * ```ts
 * assertRule(control !== undefined, 'The unit has no control.');
 * control.commands.reset();
 * ```
 * @param {unknown} condition The condition that the rule needs.
 * @param {string} message What the rule expected, and what it found.
 * @returns {asserts condition} Nothing. The condition is true after the call.
 * @throws {RuleFailedError} When `condition` is falsy.
 * @public
 */
export function assertRule(condition: unknown, message: string): asserts condition {
  if (!condition) throw new RuleFailedError(message);
}

/**
 * @summary Runs the procedure of a rule within a time limit.
 * @throws {RuleFailedError} When the rule takes longer than `timeoutMs`.
 * @internal
 */
async function within<T>(work: () => T | Promise<T>, timeoutMs: number, id: string): Promise<T> {
  let cancel: (() => void) | undefined;
  const limit = new Promise<never>((_, reject) => {
    cancel = after(timeoutMs, () =>
      reject(new RuleFailedError(`${id} did not end within ${timeoutMs} ms.`)),
    );
  });
  try {
    return await Promise.race([Promise.resolve().then(work), limit]);
  } finally {
    cancel?.();
  }
}

/**
 * @summary Runs a list of rules, one at a time, and returns the report.
 *
 * @description
 * A rule passes when its `run` returns. It fails when `run` throws, or when it takes longer than
 * `options.timeoutMs`, and the message of the error is the detail. It is skipped when `run` throws
 * {@linkcode RuleSkippedError}. The suites of WebKrnl use this function, and a package of a third
 * party can use it for rules of its own.
 *
 * @example
 * Example 1: A suite of an application
 * ```ts
 * const report = await runConformanceRules('cart', [
 *   { id: 'CART-01', level: 'must', title: 'The cart starts empty.', run: () => assertRule(isEmpty(), 'Not empty.') },
 * ]);
 * ```
 *
 * @example
 * Example 2: One rule only
 * ```ts
 * await runConformanceRules('cart', rules, { only: ['CART-01'] });
 * ```
 *
 * @param {string} suite The name of the suite, for the report.
 * @param {readonly IConformanceRule[]} rules The rules, in the order to run them.
 * @param {IConformanceRunOptions} [options] Which rules to run, and the time limit of each one.
 * @returns {Promise<IConformanceReport>} The report.
 * @public
 */
export async function runConformanceRules(
  suite: string,
  rules: readonly IConformanceRule[],
  options: IConformanceRunOptions = {},
): Promise<IConformanceReport> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const results: IRuleResult[] = [];
  for (const rule of rules) {
    if (options.only && !options.only.includes(rule.id)) continue;
    const { id, level, title } = rule;
    try {
      const detail = await within(() => rule.run(), timeoutMs, id);
      results.push({ id, level, title, outcome: RULE_OUTCOME.PASS, detail: detail ?? '' });
    } catch (error) {
      const skipped = error instanceof RuleSkippedError;
      const detail = error instanceof Error ? error.message : String(error);
      results.push({
        id,
        level,
        title,
        outcome: skipped ? RULE_OUTCOME.SKIP : RULE_OUTCOME.FAIL,
        detail,
      });
    }
  }
  return Object.freeze({
    suite,
    results: Object.freeze(results),
    passed: !results.some((r) => r.level === RULE_LEVEL.MUST && r.outcome === RULE_OUTCOME.FAIL),
  });
}

/**
 * @summary Compares two structured-cloneable values by their content.
 * @description Plain objects and arrays compare by their entries, `Date` by its time, and other values with `Object.is`.
 * @internal
 */
export function sameData(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every(
    (key) =>
      Object.hasOwn(b, key) &&
      sameData((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
  );
}
