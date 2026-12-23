/**
 * @fileoverview
 * @summary The Processor module (ARCHITECTURE §8): processors, hosts, failover, the worker budget, the scheduler, and portable functions.
 * @description
 * `worker.ts` re-exports `serveProcessor` from `processor.utils.ts`. It is the
 * `@webkrnl/core/worker` entry point, imported only from a worker file.
 * @author MathAid
 */
export { ProcessorRunner, VirtualHost, WorkerBudget, WorkerHost } from './processor';
export { DEFAULT_HEARTBEAT, HOST_KIND } from './processor.const';
export {
  HostFailureError,
  PortableFunctionError,
  ProcessorDefinitionError,
  ProcessorNotRunningError,
  ProcessorStartError,
} from './processor.error';
export {
  canEvaluate,
  isPortableFunction,
  validateProcessorDef,
  isFailoverTrigger,
  isProcessorJob,
  isHostKind,
  isTaskPriority,
  isSchedulerKind,
} from './processor.schema';
export type {
  IHeartbeatOptions,
  IHost,
  IPortableFunction,
  IProcessorDef,
  IProcessorHandle,
  IProcessorModule,
  IProcessorRunnerOptions,
  IProcessorScope,
  IProcessorStatus,
  IScheduler,
  ISchedulerEnvironment,
  ISchedulerHost,
  IWorkerHostOptions,
  TFailoverTrigger,
  THostKind,
  TProcessorJob,
  TSchedulerKind,
  TTaskPriority,
  TWorkerScopeLike,
} from './processor.types';
export {
  createScheduler,
  createSliceScope,
  defineProcessor,
  fromPortable,
  serveProcessor,
  toPortable,
} from './processor.utils';
export { createHost, defaultBudget } from './processor';
