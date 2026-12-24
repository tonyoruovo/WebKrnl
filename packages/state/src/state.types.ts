/**
 * @fileoverview
 * @summary The types of the State group.
 * @author MathAid
 */

import type { ISubsystemDefinition } from '@webkrnl/core';

import type { IDeviceOptions } from './device/device.types';
import type { ISettingsOptions } from './settings/settings.types';
import type { IStorageOptions } from './storage/storage.types';
import type { ISyncOptions } from './sync/sync.types';

/**
 * @summary Options of {@linkcode createState}: the options of each member.
 * @description Device is centralized, so it is always in the group. `false`
 * leaves out a featurized member.
 * @example
 * Example 1: The defaults
 * ```ts
 * const options: IStateOptions = {};
 * ```
 * @example
 * Example 2: Device and Storage only, in a test
 * ```ts
 * const options: IStateOptions = { settings: false, sync: false, storage: { hosts: ['virtual'], keys: null } };
 * ```
 * @public
 */
export interface IStateOptions {
  /**
   * @summary The options of Device: the environment, the tab identity, the features.
   */
  readonly device?: IDeviceOptions;
  /**
   * @summary The options of Settings, or `false` to leave it out.
   */
  readonly settings?: ISettingsOptions | false;
  /**
   * @summary The options of Storage, or `false` to leave it out.
   */
  readonly storage?: IStorageOptions | false;
  /**
   * @summary The options of Sync, or `false` to leave it out.
   */
  readonly sync?: ISyncOptions | false;
  /**
   * @summary More members of the group, from the application (ARCHITECTURE §24.5, §26.3).
   * @description Each one is a subsystem definition. Its id must not be the id of a built-in member.
   */
  readonly features?: readonly ISubsystemDefinition[];
}
