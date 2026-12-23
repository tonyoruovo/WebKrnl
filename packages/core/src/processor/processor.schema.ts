import { isOneOf } from '../shared/shared.schema';

import {
  FAILOVER_TRIGGERS,
  PROCESSOR_JOBS,
  HOST_KINDS,
  TASK_PRIORITIES,
  SCHEDULER_KINDS,
  HOST_KIND,
} from './processor.const';
import { ProcessorDefinitionError } from './processor.error';
import type {
  IPortableFunction,
  IProcessorDef,
  TFailoverTrigger,
  THostKind,
  TProcessorJob,
  TSchedulerKind,
  TTaskPriority,
} from './processor.types';

/**
 * @summary Tells if this realm can rebuild a function from its source.
 *
 * @description `false` under a Content Security Policy without
 * `'unsafe-eval'`. The result does not change, so the check runs one time.
 *
 * @example
 * Example 1: Refusing a host in setup
 * ```ts
 * setup: () => {
 *   if (!canEvaluate()) throw new Error('This worker cannot run portable functions.');
 * },
 * ```
 *
 * @example
 * Example 2: Choosing a code path
 * ```ts
 * const filter = canEvaluate() ? fromPortable(portable) : null;
 * ```
 *
 * @returns {boolean} `true` when `new Function` works here.
 *
 * @public
 */
export function canEvaluate(): boolean {
  evaluates ??= (() => {
    try {
      return new Function('return 1')() === 1;
    } catch {
      return false;
    }
  })();
  return evaluates;
}
let evaluates: boolean | undefined;

/**
 * @summary Tells if a value is a {@linkcode IPortableFunction}.
 *
 * @example
 * Example 1: A portable function
 * ```ts
 * isPortableFunction(toPortable(() => 1)); // true
 * ```
 *
 * @example
 * Example 2: Plain data
 * ```ts
 * isPortableFunction({ id: 1 }); // false
 * ```
 *
 * @param {unknown} value Any value.
 * @returns {boolean} `true` for a portable function.
 *
 * @public
 */
export function isPortableFunction(value: unknown): value is IPortableFunction {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { __portable?: unknown }).__portable === 'function' &&
    typeof (value as { source?: unknown }).source === 'string'
  );
}

/**
 * @summary Checks a processor definition.
 *
 * @description
 * Requires at least one host, `virtual` as the last host, no host listed
 * twice, and a worker factory for every physical host. The kernel calls it
 * for every processor at construction, so a bad definition fails fast.
 *
 * @example
 * Example 1: A valid definition passes silently
 * ```ts
 * validateProcessorDef({ id: 'p', job: 'sink', hosts: ['virtual'], load });
 * ```
 *
 * @example
 * Example 2: A missing fallback
 * ```ts
 * validateProcessorDef({ id: 'p', job: 'sink', hosts: ['dedicated'], load, dedicated });
 * // throws: hosts must end with 'virtual'
 * ```
 *
 * @param {IProcessorDef<never, unknown>} def The definition.
 * @throws {ProcessorDefinitionError} When the hosts are empty, repeated, do not end with `virtual`, or a physical host has no worker factory.
 *
 * @public
 */
export function validateProcessorDef<T>(
  def: IProcessorDef<never, unknown>,
): asserts def is IProcessorDef<T, unknown> {
  const where = `Processor "${def.id}"`;
  if (def.hosts.length === 0 || def.hosts.at(-1) !== HOST_KIND.VIRTUAL) {
    throw new ProcessorDefinitionError(`${where}: hosts must end with 'virtual' (the fallback).`);
  }
  if (new Set(def.hosts).size !== def.hosts.length) {
    throw new ProcessorDefinitionError(`${where}: a host is listed twice.`);
  }
  for (const kind of def.hosts) {
    if (kind !== HOST_KIND.VIRTUAL && !def[kind]) {
      throw new ProcessorDefinitionError(
        `${where}: the '${kind}' host needs a '${kind}' worker factory.`,
      );
    }
  }
}

/**
 * @summary Tells whether a value is a failover trigger ({@linkcode TFailoverTrigger}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isFailoverTrigger('budget'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isFailoverTrigger('crash'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TFailoverTrigger}.
 * @public
 */
export function isFailoverTrigger(value: unknown): value is TFailoverTrigger {
  return isOneOf(FAILOVER_TRIGGERS, value);
}

/**
 * @summary Tells whether a value is a processor job ({@linkcode TProcessorJob}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isProcessorJob('sink'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isProcessorJob('render'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TProcessorJob}.
 * @public
 */
export function isProcessorJob(value: unknown): value is TProcessorJob {
  return isOneOf(PROCESSOR_JOBS, value);
}

/**
 * @summary Tells whether a value is a host kind ({@linkcode THostKind}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isHostKind('shared'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isHostKind('service'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode THostKind}.
 * @public
 */
export function isHostKind(value: unknown): value is THostKind {
  return isOneOf(HOST_KINDS, value);
}

/**
 * @summary Tells whether a value is a task priority ({@linkcode TTaskPriority}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isTaskPriority('background'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isTaskPriority('urgent'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TTaskPriority}.
 * @public
 */
export function isTaskPriority(value: unknown): value is TTaskPriority {
  return isOneOf(TASK_PRIORITIES, value);
}

/**
 * @summary Tells whether a value is a scheduler kind ({@linkcode TSchedulerKind}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isSchedulerKind('timeout'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isSchedulerKind('idle'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TSchedulerKind}.
 * @public
 */
export function isSchedulerKind(value: unknown): value is TSchedulerKind {
  return isOneOf(SCHEDULER_KINDS, value);
}
