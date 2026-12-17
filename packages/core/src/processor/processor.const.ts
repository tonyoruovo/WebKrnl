import type { IHeartbeatOptions } from './processor.types';

/**
 * @summary Every cause that makes a host fail over.
 * @description The values of {@linkcode TFailoverTrigger}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use the validator in the schema file to test a value.
 * @constant
 * @internal
 */
export const FAILOVER_TRIGGERS = Object.freeze([
  'unavailable',
  'error',
  'handshake-timeout',
  'heartbeat-missed',
  'budget',
] as const);

/**
 * @summary Every job a processor can do.
 * @description The values of {@linkcode TProcessorJob}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use the validator in the schema file to test a value.
 * @constant
 * @internal
 */
export const PROCESSOR_JOBS = Object.freeze(['sink', 'scheduler', 'notifier'] as const);

/**
 * @summary Every kind of processor host.
 * @description The values of {@linkcode THostKind}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use the validator in the schema file to test a value.
 * @constant
 * @internal
 */
export const HOST_KINDS = Object.freeze(['shared', 'dedicated', 'virtual'] as const);

/**
 * @summary The default shared-host heartbeat: a ping every 5 s, answered within 2 s.
 * @constant
 * @public
 */
export const DEFAULT_HEARTBEAT: Readonly<IHeartbeatOptions> = Object.freeze({
  intervalMs: 5_000,
  timeoutMs: 2_000,
});

/**
 * @summary Every task priority of the scheduler, highest first.
 * @description The values of {@linkcode TTaskPriority}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use the validator in the schema file to test a value.
 * @constant
 * @internal
 */
export const TASK_PRIORITIES = Object.freeze([
  'user-blocking',
  'user-visible',
  'background',
] as const);

/**
 * @summary Every method the scheduler can use to queue a task.
 * @description The values of {@linkcode TSchedulerKind}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use the validator in the schema file to test a value.
 * @constant
 * @internal
 */
export const SCHEDULER_KINDS = Object.freeze(['postTask', 'message-channel', 'timeout'] as const);
