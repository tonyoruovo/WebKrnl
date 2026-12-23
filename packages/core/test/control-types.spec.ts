/**
 * The type test of the M16 gate (ARCHITECTURE §24.3): a readable view has no
 * optional field for a readable key, a known control is `C | undefined`, an
 * optional one is `?: C`, and the runtime check removes `undefined`.
 */
import { describe, expectTypeOf, it } from 'vitest';

import {
  createControlInterface,
  createStateCell,
  defineSubsystem,
  defineUnit,
  isControlInterface,
  Kernel,
  NO_CONTROL,
  type IControlInterface,
  type ISubsystemDefinition,
  type IUnitHandle,
  type IView,
  type TControlOf,
  type TExposurePolicy,
  type TReadableKeys,
} from '../src';

const poller = defineUnit({
  id: 'poller',
  state: { initial: { ticks: 0, timer: 0 }, policy: { ticks: { readable: true } } },
  control: (ctx) => createControlInterface(ctx, { commands: { stop: () => {} } }),
});

const counter = defineSubsystem({
  id: 'counter',
  scope: 'tab',
  kind: 'featurized',
  features: [poller],
  state: {
    initial: { count: 0, label: 'a', secret: 'x' },
    policy: { count: { readable: true, persisted: true }, label: { readable: true }, secret: {} },
  },
  control: (ctx) =>
    createControlInterface(ctx, {
      commands: { increment: () => ctx.state.update((s) => void s.count++) },
    }),
});

type TCounterControl = TControlOf<typeof counter>;
type TPollerControl = TControlOf<typeof poller>;

interface ICartControl extends IControlInterface {
  readonly commands: { add(item: string): void };
  readonly views: Record<never, never>;
}

describe('Precise control types (M16 gate)', () => {
  it('gives the readable view exactly the readable keys, none optional', () => {
    type TSnapshot = ReturnType<TCounterControl['views']['state']['getSnapshot']>;
    expectTypeOf<TSnapshot>().toEqualTypeOf<Readonly<{ count: number; label: string }>>();
    expectTypeOf<TSnapshot['count']>().toEqualTypeOf<number>();
    expectTypeOf<TPollerControl['views']['state']>().toEqualTypeOf<
      IView<Pick<{ ticks: number; timer: number }, 'ticks'>>
    >();
    const cell = createStateCell('prefs', {
      initial: { theme: 'light', draft: '' },
      policy: { theme: { readable: true } },
    });
    expectTypeOf(cell.readable.getSnapshot()).toEqualTypeOf<Readonly<{ theme: string }>>();
  });

  it('types a known control as value nullable, and an optional one as property nullable', () => {
    const kernel = new Kernel<readonly [typeof counter], { cart: ICartControl }>([counter]);
    expectTypeOf(kernel.controls.counter).toEqualTypeOf<TCounterControl | undefined>();
    expectTypeOf(kernel.controls['counter/poller']).toEqualTypeOf<TPollerControl | undefined>();
    expectTypeOf<(typeof kernel.controls)['cart']>().toEqualTypeOf<ICartControl | undefined>();
    // Functions, so that the test checks the types without a lookup at run time.
    expectTypeOf(() => kernel.unit('counter')).returns.toEqualTypeOf<
      IUnitHandle<TCounterControl>
    >();
    expectTypeOf(() => kernel.unit('cart')).returns.toEqualTypeOf<IUnitHandle<ICartControl>>();
    expectTypeOf(() => kernel.unit<ICartControl>('anything')).returns.toEqualTypeOf<
      IUnitHandle<ICartControl>
    >();
    // @ts-expect-error An unknown id is not a property of the controls.
    void kernel.controls.nothing;
  });

  it('infers the known units from the constructor', () => {
    const kernel = new Kernel([counter]);
    expectTypeOf(kernel.controls.counter).toEqualTypeOf<TCounterControl | undefined>();
  });

  it('removes undefined with the runtime check', () => {
    const kernel = new Kernel([counter]);
    const control = kernel.controls.counter;
    if (isControlInterface(control)) expectTypeOf(control).toEqualTypeOf<TCounterControl>();
    const value: unknown = {};
    if (isControlInterface(value)) expectTypeOf(value).toEqualTypeOf<IControlInterface>();
  });

  it('checks that a policy written by hand agrees with the keys', () => {
    interface IData {
      a: number;
      b: string;
    }
    expectTypeOf<
      TReadableKeys<{ a: { readable: true }; b: { persisted: true } }>
    >().toEqualTypeOf<'a'>();
    const ok: TExposurePolicy<IData, 'a'> = { a: { readable: true }, b: { persisted: true } };
    // @ts-expect-error `a` is in the keys, so it needs `readable: true`.
    const missing: TExposurePolicy<IData, 'a'> = { a: { persisted: true } };
    const definition: ISubsystemDefinition<IData, IControlInterface, 'a'> = {
      id: 'x',
      scope: 'tab',
      kind: 'featurized',
      state: { initial: { a: 1, b: '' }, policy: ok },
      control: (ctx) => {
        expectTypeOf(ctx.state.readable.getSnapshot()).toEqualTypeOf<Readonly<{ a: number }>>();
        return NO_CONTROL;
      },
    };
    void missing;
    void definition;
  });
});
