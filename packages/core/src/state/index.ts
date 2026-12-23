/**
 * @fileoverview
 * @summary The State module (ARCHITECTURE §5): owned, serializable, persisted unit state, and the sign-out wipe (§5.1).
 * @author MathAid
 */

export { StateSerializationError } from './state.error';
export type {
  IAuthStateSource,
  IExposure,
  IPersistedState,
  IRingBuffer,
  IStateCell,
  IStateDefinition,
  IStore,
  IView,
  TExposurePolicy,
  TPolicyShape,
  TReadableKeys,
  TSchedule,
} from './state.types';
export { assertPersistedState, isPersistedState } from './state.schema';
export {
  createPersistedState,
  createRingBuffer,
  createStateCell,
  createStore,
  deriveView,
} from './state.utils';
