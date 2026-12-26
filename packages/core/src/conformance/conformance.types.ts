/**
 * @fileoverview
 * @summary The types of the conformance suites: a rule, its result, the report and the options of the suites.
 * @author MathAid
 */
import type { IControlInterface, ISubsystemDefinition } from '../shared/kernel/kernel.types';

import type { RULE_LEVELS, RULE_OUTCOMES } from './conformance.const';

/**
 * @summary The level of a rule: `'must'` or `'should'`, with the meaning of RFC 2119.
 * @example
 * Example 1
 * ```ts
 * const level: TRuleLevel = 'must';
 * ```
 * @public
 */
export type TRuleLevel = (typeof RULE_LEVELS)[number];

/**
 * @summary The outcome of a rule: `'pass'`, `'fail'` or `'skip'`.
 * @example
 * Example 1
 * ```ts
 * const outcome: TRuleOutcome = 'skip';
 * ```
 * @public
 */
export type TRuleOutcome = (typeof RULE_OUTCOMES)[number];

/**
 * @summary One rule of a suite: its id, its level, a short title, and the procedure that checks it.
 *
 * @description
 * `run` carries out the test procedure of the rule. It returns a short detail (or nothing) when the rule
 * holds. It throws {@linkcode RuleFailedError}, or any other error, when the rule does not hold, and
 * {@linkcode RuleSkippedError} when it cannot run. The id and the level are the same as in
 * `docs/CONFORMANCE.md`, and `pnpm check:conformance` checks that they agree.
 *
 * @example
 * Example 1: A rule of an application
 * ```ts
 * const rule: IConformanceRule = {
 *   id: 'APP-01',
 *   level: 'must',
 *   title: 'The cart starts empty.',
 *   run: () => assertRule(cart.views.state.getSnapshot().items.length === 0, 'The cart has items.'),
 * };
 * ```
 *
 * @example
 * Example 2: A rule that needs a browser
 * ```ts
 * const rule: IConformanceRule = {
 *   id: 'APP-02',
 *   level: 'should',
 *   title: 'The cart has a worker.',
 *   run() {
 *     if (typeof Worker === 'undefined') throw new RuleSkippedError('No Worker here.');
 *   },
 * };
 * ```
 *
 * @public
 */
export interface IConformanceRule {
  /**
   * @summary The id of the rule, for example `KRN-01`.
   */
  readonly id: string;
  /**
   * @summary The level of the rule.
   */
  readonly level: TRuleLevel;
  /**
   * @summary The text of the rule, in one sentence.
   */
  readonly title: string;
  /**
   * @summary Carries out the test procedure of the rule.
   * @returns {string | void | Promise<string | void>} A short detail when the rule holds.
   * @throws {RuleFailedError} When the rule does not hold.
   * @throws {RuleSkippedError} When the rule cannot run.
   */
  run(): string | void | Promise<string | void>;
}

/**
 * @summary The result of one rule in a report.
 * @example
 * Example 1: A rule that passed
 * ```ts
 * const result: IRuleResult = { id: 'KRN-01', level: 'must', title: '...', outcome: 'pass', detail: '' };
 * ```
 * @example
 * Example 2: Printing a result
 * ```ts
 * console.log(`${result.id} ${result.outcome}: ${result.detail}`);
 * ```
 * @public
 */
export interface IRuleResult {
  /**
   * @summary The id of the rule.
   */
  readonly id: string;
  /**
   * @summary The level of the rule.
   */
  readonly level: TRuleLevel;
  /**
   * @summary The text of the rule.
   */
  readonly title: string;
  /**
   * @summary What happened.
   */
  readonly outcome: TRuleOutcome;
  /**
   * @summary Why the rule failed or did not run, or a short note when it passed.
   */
  readonly detail: string;
}

/**
 * @summary The report of a suite: one result for each rule that it ran.
 * @description `passed` is `false` when a rule of the level `must` failed. A failed `should` rule and a skipped rule do not change it.
 * @example
 * Example 1: Failing a test run
 * ```ts
 * const report = await runKernelConformance();
 * if (!report.passed) throw new Error(report.results.filter((r) => r.outcome === 'fail').map((r) => r.id).join(', '));
 * ```
 * @example
 * Example 2: A table of the results
 * ```ts
 * console.table(report.results.map(({ id, outcome }) => ({ id, outcome })));
 * ```
 * @public
 */
export interface IConformanceReport {
  /**
   * @summary The name of the suite, for example `'kernel'`.
   */
  readonly suite: string;
  /**
   * @summary The results, in the order of the rules.
   */
  readonly results: readonly IRuleResult[];
  /**
   * @summary `true` when no rule of the level `must` failed.
   */
  readonly passed: boolean;
}

/**
 * @summary The options of every suite.
 * @example
 * Example 1: Running two rules
 * ```ts
 * await runKernelConformance({ only: ['KRN-01', 'KRN-02'] });
 * ```
 * @example
 * Example 2: A longer time limit for a slow machine
 * ```ts
 * await runKernelConformance({ timeoutMs: 20_000 });
 * ```
 * @public
 */
export interface IConformanceRunOptions {
  /**
   * @summary Run only the rules with these ids. The other rules are not in the report.
   */
  readonly only?: readonly string[];
  /**
   * @summary The time limit of each rule, in milliseconds. A rule that takes longer fails. Default 5000.
   */
  readonly timeoutMs?: number;
}

/**
 * @summary The options of {@linkcode runUnitConformance}.
 *
 * @description
 * `with` gives the other subsystems that the unit needs. `seed` puts data into the unit through its
 * commands, as a user would. `userData` names the readable keys that hold the data of the signed-in user
 * (ARCHITECTURE §5.1). A rule that needs an option that is not given reports `skip`.
 *
 * @example
 * Example 1: A unit with no needs
 * ```ts
 * await runUnitConformance(counter);
 * ```
 *
 * @example
 * Example 2: A unit that keeps user data
 * ```ts
 * await runUnitConformance(cart, {
 *   with: [createStorage()],
 *   seed: (control) => control.commands.add('book'),
 *   userData: ['items'],
 * });
 * ```
 *
 * @public
 */
export interface IUnitConformanceOptions extends IConformanceRunOptions {
  /**
   * @summary The other subsystems that the unit needs, started with it.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly with?: readonly ISubsystemDefinition<any, any>[];
  /**
   * @summary Puts data into the unit through its commands. It runs after the start, and after a sign-in for the sign-out rules.
   * @param {IControlInterface} control The control interface of the unit.
   * @returns {void | Promise<void>} Resolves when the data is in the unit.
   */
  seed?(control: IControlInterface): void | Promise<void>;
  /**
   * @summary The readable keys that hold the data of the signed-in user. The unit wipes them on sign-out.
   */
  readonly userData?: readonly string[];
}
