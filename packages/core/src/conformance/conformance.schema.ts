/**
 * @fileoverview
 * @summary The validators of the conformance types: a rule result and a report.
 * @author MathAid
 */
import { RULE_LEVELS, RULE_OUTCOMES } from './conformance.const';
import type { IConformanceReport, IRuleResult } from './conformance.types';

/**
 * @summary Tells whether a value is an {@linkcode IRuleResult}.
 * @example
 * Example 1: A result
 * ```ts
 * isRuleResult({ id: 'KRN-01', level: 'must', title: 't', outcome: 'pass', detail: '' }); // true
 * ```
 * @example
 * Example 2: An unknown outcome
 * ```ts
 * isRuleResult({ id: 'KRN-01', level: 'must', title: 't', outcome: 'ok', detail: '' }); // false
 * ```
 * @param {unknown} value The value to check.
 * @returns {value is IRuleResult} `true` when the value has the fields of a result, with known values.
 * @public
 */
export function isRuleResult(value: unknown): value is IRuleResult {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === 'string' &&
    (RULE_LEVELS as readonly unknown[]).includes(v.level) &&
    typeof v.title === 'string' &&
    (RULE_OUTCOMES as readonly unknown[]).includes(v.outcome) &&
    typeof v.detail === 'string'
  );
}

/**
 * @summary Tells whether a value is an {@linkcode IConformanceReport}, for example one that a CI job saved as JSON.
 * @example
 * Example 1: A report read from a file
 * ```ts
 * const report: unknown = JSON.parse(text);
 * if (isConformanceReport(report) && !report.passed) process.exitCode = 1;
 * ```
 * @example
 * Example 2: A value that is not a report
 * ```ts
 * isConformanceReport({ suite: 'kernel' }); // false
 * ```
 * @param {unknown} value The value to check.
 * @returns {value is IConformanceReport} `true` when the value has a suite name, valid results and `passed`.
 * @public
 */
export function isConformanceReport(value: unknown): value is IConformanceReport {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.suite === 'string' &&
    typeof v.passed === 'boolean' &&
    Array.isArray(v.results) &&
    v.results.every(isRuleResult)
  );
}
