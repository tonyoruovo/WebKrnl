/**
 * @fileoverview
 * @summary `@webkrnl/state`: the State group of WebKrnl, with Device, Settings, Storage and Sync as members.
 * @description
 * One unit, `state`, with four members (ARCHITECTURE §26.3). Each member is
 * a module of this package, and the root exports all of them:
 *
 * ```text
 *   createState             the group, with the options of each member
 *   device/   §10.1         createDevice: the environment, the tab identity, the platform status
 *   settings/ §21.1         createSettings: the preferences of the user and of the device
 *   storage/  §18.2         createStorage: collections, the coordinator, the backends
 *   sync/     §19.3         createSync: the outbox, the push and the pull
 *   @webkrnl/state/storage-worker   the worker entry of the coordinator of Storage
 *   ```
 *
 * @example
 * The group in a kernel
 * ```ts
 * import { Kernel } from '@webkrnl/core';
 * import { createState } from '@webkrnl/state';
 *
 * const kernel = new Kernel([createState({ sync: false })]);
 * await kernel.start();
 * ```
 *
 * @author MathAid
 */

export * from './device';
export * from './settings';
export * from './storage';
export * from './sync';
export { STATE_ID } from './state.const';
export type { IStateOptions } from './state.types';
export { createState } from './state';
