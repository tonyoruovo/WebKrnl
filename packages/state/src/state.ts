/**
 * @fileoverview
 * @summary The State group: one unit with Device, Settings, Storage and Sync as its members.
 * @description
 * Implements ARCHITECTURE §26.3. Each member keeps its own scope, kind and
 * `receive`, and the kernel addresses it by its full id:
 *
 * ```text
 *   state                 the group (centralized, because Device is)
 *     state/device        the environment, the tab identity, the platform status (centralized)
 *     state/settings      the preferences of the user and of the device (Window scope)
 *     state/storage       collections over IndexedDB, OPFS, Cache, Web Storage and memory
 *     state/sync          the outbox of the changes, sent when the device is online
 *   ```
 *
 * @author MathAid
 */

import {
  defineGroup,
  withFeatures,
  type ISubsystemDefinition,
  type TDefinedGroup,
} from '@webkrnl/core';

import { createDevice } from './device/device';
import { createSettings } from './settings/settings';
import { STATE_ID } from './state.const';
import type { IStateOptions } from './state.types';
import { createStorage } from './storage/storage';
import { createSync } from './sync/sync';

/**
 * @summary The members of the State group, as a tuple of their definitions.
 * @internal
 */
type TStateMembers = readonly [
  ReturnType<typeof createDevice>,
  ReturnType<typeof createSettings>,
  ReturnType<typeof createStorage>,
  ReturnType<typeof createSync>,
];

/**
 * @summary Creates the State group: Device, Settings, Storage and Sync as members of one unit.
 *
 * @description
 * Device is centralized, so the group is centralized: it starts with the
 * centralized subsystems, and it cannot be disabled or unloaded. `false`
 * leaves out a featurized member, and `kernel.unit('state/sync').disable()`
 * switches one off at run time. `@webkrnl/platform` builds the group with
 * the options of the platform.
 *
 * @example
 * Example 1: In a kernel
 * ```ts
 * const kernel = new Kernel([createState({ sync: false })]);
 * await kernel.start();
 * kernel.controls['state/device']; // IDeviceControl | undefined
 * ```
 *
 * @example
 * Example 2: Device and Storage only, in a Node test
 * ```ts
 * createState({ settings: false, sync: false, storage: { hosts: ['virtual'], keys: null } });
 * ```
 *
 * @param {IStateOptions} [options] The options of each member, and more members.
 * @returns {TDefinedGroup<typeof STATE_ID, TStateMembers>} The definition of the group.
 * @throws {FeatureConflictError} When a member of `features` has the id of a built-in member.
 *
 * @public
 */
export function createState(
  options: IStateOptions = {},
): TDefinedGroup<typeof STATE_ID, TStateMembers> {
  const members: ISubsystemDefinition[] = [createDevice(options.device) as ISubsystemDefinition];
  if (options.settings !== false)
    members.push(createSettings(options.settings) as ISubsystemDefinition);
  if (options.storage !== false)
    members.push(createStorage(options.storage) as ISubsystemDefinition);
  if (options.sync !== false) members.push(createSync(options.sync) as ISubsystemDefinition);
  const group = defineGroup({ id: STATE_ID, members });
  return withFeatures(group, options.features) as unknown as TDefinedGroup<
    typeof STATE_ID,
    TStateMembers
  >;
}
