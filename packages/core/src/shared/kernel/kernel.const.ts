import type { IControlInterface } from './kernel.types';

/**
 * @summary A frozen, empty control interface, for units that expose nothing.
 *
 * @example
 * A unit with no commands or views
 * ```ts
 * defineUnit({ id: 'warmup', state: { initial: {} }, init: preload, control: () => NO_CONTROL });
 * ```
 *
 * @constant
 * @public
 */
export const NO_CONTROL: Readonly<IControlInterface> = Object.freeze({
  commands: Object.freeze({}),
  views: Object.freeze({}),
});
