/**
 * @fileoverview
 * @summary The constants of the conformance suites: the levels and the outcomes of a rule.
 * @author MathAid
 */
import { namedValues } from '../shared/shared.utils';

/**
 * @summary The levels of a rule, with the meaning of RFC 2119.
 * @description A conforming build passes every `must` rule. A failed `should` rule is a warning (ARCHITECTURE §28.1).
 * @example
 * Example 1: Checking a value
 * ```ts
 * RULE_LEVELS.includes('must'); // true
 * ```
 * @example
 * Example 2: Listing the levels
 * ```ts
 * for (const level of RULE_LEVELS) console.log(level);
 * ```
 * @public
 */
export const RULE_LEVELS = Object.freeze(['must', 'should'] as const);

/**
 * @summary The levels of a rule, by name: `RULE_LEVEL.MUST` and `RULE_LEVEL.SHOULD`.
 * @example
 * Example 1: A rule of the level must
 * ```ts
 * const rule = { id: 'APP-01', level: RULE_LEVEL.MUST, run: () => 'ok' };
 * ```
 * @example
 * Example 2: The failed must rules of a report
 * ```ts
 * report.results.filter((r) => r.level === RULE_LEVEL.MUST && r.outcome === RULE_OUTCOME.FAIL);
 * ```
 * @public
 */
export const RULE_LEVEL = namedValues(RULE_LEVELS);

/**
 * @summary The outcomes of a rule: it passed, it failed, or the suite did not run it.
 * @example
 * Example 1: Checking a value
 * ```ts
 * RULE_OUTCOMES.includes('skip'); // true
 * ```
 * @example
 * Example 2: Counting the outcomes of a report
 * ```ts
 * RULE_OUTCOMES.map((o) => report.results.filter((r) => r.outcome === o).length);
 * ```
 * @public
 */
export const RULE_OUTCOMES = Object.freeze(['pass', 'fail', 'skip'] as const);

/**
 * @summary The outcomes of a rule, by name: `RULE_OUTCOME.PASS`, `RULE_OUTCOME.FAIL` and `RULE_OUTCOME.SKIP`.
 * @example
 * Example 1: The rules that failed
 * ```ts
 * report.results.filter((r) => r.outcome === RULE_OUTCOME.FAIL);
 * ```
 * @example
 * Example 2: The rules that did not run
 * ```ts
 * report.results.filter((r) => r.outcome === RULE_OUTCOME.SKIP);
 * ```
 * @public
 */
export const RULE_OUTCOME = namedValues(RULE_OUTCOMES);

/**
 * @summary The form of a rule id: a prefix of capital letters, a hyphen and two digits, for example `KRN-01`.
 * @example
 * Example 1: A valid id
 * ```ts
 * RULE_ID_PATTERN.test('UNIT-04'); // true
 * ```
 * @example
 * Example 2: An id that is not valid
 * ```ts
 * RULE_ID_PATTERN.test('krn-1'); // false
 * ```
 * @public
 */
export const RULE_ID_PATTERN = /^[A-Z]{2,8}-\d{2}$/;

/**
 * @summary The names of the suites of `@webkrnl/core/conformance`.
 * @example
 * Example 1: The name in a report
 * ```ts
 * (await runKernelConformance()).suite === CONFORMANCE_SUITE.KERNEL; // true
 * ```
 * @example
 * Example 2: The suite of a unit
 * ```ts
 * (await runUnitConformance(counter)).suite; // 'unit'
 * ```
 * @public
 */
export const CONFORMANCE_SUITE = Object.freeze({ KERNEL: 'kernel', UNIT: 'unit' } as const);
