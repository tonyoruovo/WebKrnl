/**
 * @fileoverview
 * @summary `@webkrnl/core/conformance`: the suites that check the kernel and any unit against the rules of `docs/CONFORMANCE.md`.
 * @description A team that did not write WebKrnl runs these suites to check a build, a fork or its own unit
 * (ARCHITECTURE §28). Each suite returns a report with one result for each rule id.
 * @author MathAid
 */
export {
  CONFORMANCE_SUITE,
  RULE_ID_PATTERN,
  RULE_LEVEL,
  RULE_LEVELS,
  RULE_OUTCOME,
  RULE_OUTCOMES,
} from './conformance.const';
export { RuleFailedError, RuleSkippedError } from './conformance.error';
export { isConformanceReport, isRuleResult } from './conformance.schema';
export { runKernelConformance, runUnitConformance } from './conformance';
export { assertRule, runConformanceRules } from './conformance.utils';
export type {
  IConformanceReport,
  IConformanceRule,
  IConformanceRunOptions,
  IRuleResult,
  IUnitConformanceOptions,
  TRuleLevel,
  TRuleOutcome,
} from './conformance.types';
