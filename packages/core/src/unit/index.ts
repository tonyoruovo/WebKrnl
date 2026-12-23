/**
 * @fileoverview
 * @summary The Unit module (ARCHITECTURE §3): `unit.ts` defines what a unit is, `kernel.ts` runs them.
 * @description
 * `runtime.ts` (`UnitRuntime`) is the kernel's internal engine and is not
 * re-exported here: applications get at it only through `Kernel`.
 * @author MathAid
 */

export { defineUnit, DependencyGraph, LateBinding, Lifecycle } from './unit';
export {
  DEPENDENCY_KIND,
  RUNNING_STATUSES,
  TRANSITIONS,
  UNIT_STATUS,
  UNIT_STATUSES,
} from './unit.const';
export {
  DependencyCycleError,
  IllegalTransitionError,
  UnitDefinitionError,
  UnitUnavailableError,
} from './unit.error';
export {
  canTransition,
  isRequired,
  isDependencyKind,
  isRunningStatus,
  isSignOutReason,
} from './unit.schema';
export type {
  IDependency,
  IDependencyNode,
  ILifecycleSnapshot,
  IUnitDefinition,
  TDependencyKind,
  TDisposer,
  TRunningStatus,
  TSignOutReason,
  TUnitStatus,
} from './unit.types';
