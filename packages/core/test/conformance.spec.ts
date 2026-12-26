/**
 * The conformance suites of `@webkrnl/core` (M21, ARCHITECTURE §28): the kernel passes its own rules, a
 * unit that follows the rules passes the unit rules, and a unit that breaks a rule fails that rule.
 */
import { describe, expect, it } from 'vitest';

import { createControlInterface, defineSubsystem, watchSignOut } from '../src';
import {
  RuleSkippedError,
  isConformanceReport,
  runConformanceRules,
  runKernelConformance,
  runUnitConformance,
  type IConformanceReport,
} from '../src/conformance';

/** The ids of the rules with the outcome `fail`, with their details. */
const failures = (report: IConformanceReport) =>
  report.results.filter((r) => r.outcome === 'fail').map((r) => `${r.id}: ${r.detail}`);

/** A unit that follows the rules: a cart with user data that it wipes on sign-out. */
const cart = defineSubsystem({
  id: 'cart',
  scope: 'tab',
  kind: 'featurized',
  requires: [{ target: 'security/auth', kind: 'optional' }],
  state: {
    initial: { items: [] as string[], theme: 'light', draft: '' },
    policy: {
      items: { readable: true, persisted: true },
      theme: { readable: true, persisted: true },
    },
  },
  init: (ctx) => watchSignOut(ctx, () => ctx.state.update((s) => void (s.items = []))),
  control: (ctx) =>
    createControlInterface(ctx, {
      commands: {
        add: (item: string) => ctx.state.update((s) => void s.items.push(item)),
        theme: (theme: string) => ctx.state.update((s) => void (s.theme = theme)),
      },
    }),
});

const seed = async (control: { commands: Record<string, (...args: never[]) => unknown> }) => {
  (control.commands.add as (item: string) => void)('book');
  (control.commands.theme as (theme: string) => void)('dark');
};

describe('runKernelConformance', () => {
  it('passes every rule of the kernel', async () => {
    const report = await runKernelConformance();
    expect(failures(report)).toEqual([]);
    expect(report.results.every((r) => r.outcome === 'pass')).toBe(true);
    expect(report.passed).toBe(true);
    expect(report.suite).toBe('kernel');
    expect(isConformanceReport(JSON.parse(JSON.stringify(report)))).toBe(true);
  });

  it('runs only the rules of only', async () => {
    const report = await runKernelConformance({ only: ['KRN-01', 'KRN-31'] });
    expect(report.results.map((r) => r.id)).toEqual(['KRN-01', 'KRN-31']);
  });
});

describe('runUnitConformance', () => {
  it('passes every rule for a unit that follows them', async () => {
    const report = await runUnitConformance(cart, { seed, userData: ['items'] });
    expect(failures(report)).toEqual([]);
    expect(report.results.filter((r) => r.outcome === 'skip')).toEqual([]);
    expect(report.suite).toBe('unit:cart');
  });

  it('skips the rules that need options that are not given', async () => {
    const report = await runUnitConformance(cart);
    const skipped = report.results.filter((r) => r.outcome === 'skip').map((r) => r.id);
    expect(skipped).toEqual(['UNIT-10', 'UNIT-11', 'UNIT-12']);
    expect(report.passed).toBe(true);
  });

  it('fails the sign-out rules for a unit that keeps the user data', async () => {
    const leaky = defineSubsystem({ ...cart, id: 'leaky', init: undefined });
    const report = await runUnitConformance(leaky, { seed, userData: ['items'] });
    const failed = report.results.filter((r) => r.outcome === 'fail').map((r) => r.id);
    expect(failed).toEqual(['UNIT-11', 'UNIT-12']);
    expect(report.passed).toBe(false);
  });

  it('fails the rules of the state for a unit that shows a private key', async () => {
    const open = defineSubsystem({
      id: 'open',
      scope: 'tab',
      kind: 'featurized',
      state: { initial: { secret: 's', shown: 1 }, policy: { shown: { readable: true } } },
      control: (ctx) =>
        createControlInterface(ctx, {
          views: { state: { getSnapshot: () => ctx.state.get(), subscribe: () => () => {} } },
        }),
    });
    const report = await runUnitConformance(open, { only: ['UNIT-06'] });
    expect(report.results[0]).toMatchObject({ id: 'UNIT-06', outcome: 'fail' });
  });

  it('fails the start rule for a unit whose init throws', async () => {
    const broken = defineSubsystem({
      id: 'broken',
      scope: 'tab',
      kind: 'featurized',
      state: { initial: {} },
      init: () => {
        throw new Error('broken on purpose');
      },
      control: (ctx) => createControlInterface(ctx),
    });
    const report = await runUnitConformance(broken, { only: ['UNIT-03'] });
    expect(report.results[0]).toMatchObject({ id: 'UNIT-03', outcome: 'fail' });
  });
});

describe('runConformanceRules', () => {
  it('records pass, fail and skip, and fails a rule that takes too long', async () => {
    const report = await runConformanceRules(
      'app',
      [
        { id: 'APP-01', level: 'must', title: 'passes', run: () => 'fine' },
        {
          id: 'APP-02',
          level: 'should',
          title: 'fails',
          run: () => {
            throw new Error('no');
          },
        },
        {
          id: 'APP-03',
          level: 'must',
          title: 'skips',
          run: () => {
            throw new RuleSkippedError('not here');
          },
        },
        { id: 'APP-04', level: 'must', title: 'hangs', run: () => new Promise(() => {}) },
      ],
      { timeoutMs: 50 },
    );
    expect(report.results.map((r) => [r.id, r.outcome, r.detail])).toEqual([
      ['APP-01', 'pass', 'fine'],
      ['APP-02', 'fail', 'no'],
      ['APP-03', 'skip', 'not here'],
      ['APP-04', 'fail', 'APP-04 did not end within 50 ms.'],
    ]);
    expect(report.passed).toBe(false);
  });

  it('passes when only a should rule fails', async () => {
    const report = await runConformanceRules('app', [
      {
        id: 'APP-01',
        level: 'should',
        title: 'fails',
        run: () => {
          throw new Error('no');
        },
      },
    ]);
    expect(report.passed).toBe(true);
  });
});
