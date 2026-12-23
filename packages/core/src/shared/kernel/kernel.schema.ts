/**
 * @fileoverview
 * @summary The validators of the kernel: the kind of a subsystem, and a control interface.
 * @author MathAid
 */

import { ValidationError } from '../shared.error';
import { isOneOf } from '../shared.schema';

import { SUBSYSTEM_KINDS } from './kernel.const';
import type { IControlInterface, TSubsystemKind } from './kernel.types';

/**
 * @summary Tells whether a value is a kind of subsystem ({@linkcode TSubsystemKind}).
 * @example
 * Example 1: A kind
 * ```ts
 * isSubsystemKind('featurized'); // true
 * ```
 * @example
 * Example 2: Not a kind
 * ```ts
 * isSubsystemKind('feature'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TSubsystemKind}.
 * @public
 */
export function isSubsystemKind(value: unknown): value is TSubsystemKind {
  return isOneOf(SUBSYSTEM_KINDS, value);
}

/**
 * @summary Tells whether a value is a plain object (or a frozen one), not an array or `null`.
 * @internal
 */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * @summary Tells whether a value has the two methods of a view.
 * @internal
 */
function isViewLike(value: unknown): boolean {
  return (
    isRecord(value) &&
    typeof value.getSnapshot === 'function' &&
    typeof value.subscribe === 'function'
  );
}

/**
 * @summary Tells whether a value is a control interface: `commands` of functions and `views` of views.
 *
 * @description
 * The runtime check of ARCHITECTURE §24.3. For a control that may be
 * `undefined` (a unit that does not run, or a unit that is not loaded), the
 * check returns `value is C`: it removes `undefined` and keeps the precise type.
 *
 * @example
 * Example 1: A known unit
 * ```ts
 * const counter = kernel.controls.counter; // TCounterControl | undefined
 * if (isControlInterface(counter)) counter.commands.increment();
 * ```
 *
 * @example
 * Example 2: Any value
 * ```ts
 * isControlInterface({ commands: {}, views: {} }); // true
 * isControlInterface({ commands: { run: 1 }, views: {} }); // false
 * ```
 *
 * @template C The type of the control.
 * @param {C | null | undefined} value The value to test.
 * @returns {boolean} `true` when `value` is a control interface.
 * @public
 */
export function isControlInterface<C extends IControlInterface>(
  value: C | null | undefined,
): value is C;
/**
 * @summary Tells whether a value is a control interface: `commands` of functions and `views` of views.
 * @example
 * A value from outside
 * ```ts
 * if (isControlInterface(value)) value.commands; // IControlInterface
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a control interface.
 * @public
 */
export function isControlInterface(value: unknown): value is IControlInterface;
export function isControlInterface(value: unknown): value is IControlInterface {
  return (
    isRecord(value) &&
    isRecord(value.commands) &&
    Object.values(value.commands).every((command) => typeof command === 'function') &&
    isRecord(value.views) &&
    Object.values(value.views).every(isViewLike)
  );
}

/**
 * @summary Throws when a value is not a control interface.
 * @example
 * Example 1: Before an application uses a control
 * ```ts
 * const control = kernel.controls.counter;
 * assertControlInterface(control);
 * control.commands.increment();
 * ```
 * @example
 * Example 2: A command that is not a function
 * ```ts
 * assertControlInterface({ commands: { run: 1 }, views: {} }); // throws ValidationError
 * ```
 * @template C The type of the control.
 * @param {C | null | undefined} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as `C`.
 * @throws {ValidationError} When `value` is not a control interface, for example `undefined` for a unit that does not run.
 * @public
 */
export function assertControlInterface<C extends IControlInterface>(
  value: C | null | undefined,
): asserts value is C;
/**
 * @summary Throws when a value is not a control interface.
 * @example
 * A value from outside
 * ```ts
 * assertControlInterface(value); // value: IControlInterface after the call
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IControlInterface}.
 * @throws {ValidationError} When `value` is not a control interface.
 * @public
 */
export function assertControlInterface(value: unknown): asserts value is IControlInterface;
/**
 * @summary Throws when a value is not a control interface: the implementation of the two signatures.
 * @param {unknown} value The value to check.
 * @returns {void} Nothing.
 * @throws {ValidationError} When `value` is not a control interface.
 */
export function assertControlInterface(value: unknown): asserts value is IControlInterface {
  if (!isControlInterface(value)) {
    throw new ValidationError(
      'IControlInterface',
      value === undefined
        ? 'It is undefined: the unit does not run, or it is not loaded.'
        : 'It needs an object of functions in `commands`, and an object of views (`getSnapshot` and `subscribe`) in `views`.',
    );
  }
}
