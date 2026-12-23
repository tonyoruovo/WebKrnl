/**
 * @fileoverview
 * @summary The errors of the kernel: an unknown unit, a refused destroy or switch-off, a duplicate or conflicting unit, a stopped kernel, and a wrong use of the unit context.
 * @author MathAid
 */

import { UnitDefinitionError } from '../../unit/unit.error';

/**
 * @summary The kernel has no unit with this id.
 * @description `kernel.unit(id)` throws it for an id that no definition declares. It extends `Error`, so code that catches an `Error` still works.
 * @example
 * Example 1
 * ```ts
 * kernel.unit('nothing'); // throws UnknownUnitError
 * ```
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof UnknownUnitError) showSetupHelp(); }
 * ```
 * @public
 */
export class UnknownUnitError extends Error {
  /**
   * @summary The name of the error class: `'UnknownUnitError'`.
   */
  override readonly name = 'UnknownUnitError';

  /**
   * @summary Creates the error.
   * @param {string} message What went wrong, and what the caller can do.
   */
  constructor(message: string) {
    super(message);
  }
}

/**
 * @summary Code other than the platform tried to destroy a centralized subsystem.
 * @description Only the platform destroys a centralized subsystem (ARCHITECTURE §2). It extends `Error`, so code that catches an `Error` still works.
 * @example
 * Example 1
 * ```ts
 * kernel.unit('queue').destroy(); // throws CentralizedDestroyError
 * ```
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof CentralizedDestroyError) return; }
 * ```
 * @public
 */
export class CentralizedDestroyError extends Error {
  /**
   * @summary The name of the error class: `'CentralizedDestroyError'`.
   */
  override readonly name = 'CentralizedDestroyError';

  /**
   * @summary Creates the error.
   * @param {string} message What went wrong, and what the caller can do.
   */
  constructor(message: string) {
    super(message);
  }
}

/**
 * @summary A unit used its context in a way that its definition does not allow.
 * @description A unit asked for a dependency that it did not declare, for a sibling when it is not a feature or for a sibling that does not exist, or for a processor that it does not have. It extends `Error`, so code that catches an `Error` still works.
 * @example
 * Example 1
 * ```ts
 * ctx.dependency('storage'); // throws UnitContextError when storage is not in requires
 * ```
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof UnitContextError) ctx.report(error); }
 * ```
 * @public
 */
export class UnitContextError extends Error {
  /**
   * @summary The name of the error class: `'UnitContextError'`.
   */
  override readonly name = 'UnitContextError';

  /**
   * @summary Creates the error.
   * @param {string} message What went wrong, and what the caller can do.
   */
  constructor(message: string) {
    super(message);
  }
}

/**
 * @summary Code tried to switch off a centralized subsystem.
 * @description Global State, the Queue and the Notification Center carry the
 * platform state and the packets, so they cannot be disabled (ARCHITECTURE
 * §24.1). Their features can. It extends `Error`, so code that catches an `Error` still works.
 * @example
 * Example 1
 * ```ts
 * await kernel.unit('queue').disable(); // throws CentralizedDisableError
 * ```
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof CentralizedDisableError) return; }
 * ```
 * @public
 */
export class CentralizedDisableError extends Error {
  /**
   * @summary The name of the error class: `'CentralizedDisableError'`.
   */
  override readonly name = 'CentralizedDisableError';

  /**
   * @summary Creates the error.
   * @param {string} unitId The id of the centralized subsystem.
   */
  constructor(
    /**
     * @summary The id of the unit.
     */
    readonly unitId: string,
  ) {
    super(
      `"${unitId}" is centralized: it cannot be disabled. Disable one of its features instead.`,
    );
  }
}

/**
 * @summary A unit with this id is already in the kernel.
 * @description A loaded unit cannot replace a unit with the same id, whatever
 * its status (ARCHITECTURE §24.2). Unload the old one first. It extends
 * {@linkcode UnitDefinitionError}, so code that catches that error still works.
 * @example
 * Example 1
 * ```ts
 * await kernel.load(storage); // throws DuplicateUnitError when 'storage' is in the kernel
 * ```
 * @example
 * Example 2: Replacing a subsystem
 * ```ts
 * await kernel.unload('storage');
 * await kernel.load(newStorage);
 * ```
 * @public
 */
export class DuplicateUnitError extends UnitDefinitionError {
  /**
   * @summary The name of the error class: `'DuplicateUnitError'`.
   */
  override readonly name: string = 'DuplicateUnitError';

  /**
   * @summary Creates the error.
   * @param {string} unitId The id that is already in the kernel.
   */
  constructor(
    /**
     * @summary The id of the unit.
     */
    readonly unitId: string,
  ) {
    super(
      `Unit "${unitId}" is registered twice. A unit cannot replace another one: unload it first.`,
    );
  }
}

/**
 * @summary A feature has the id of a built-in feature of its subsystem, or of another added feature.
 * @description An application can add features to a subsystem, but it cannot
 * replace one (ARCHITECTURE §24.5). To remove a built-in feature, disable it.
 * It extends {@linkcode UnitDefinitionError}, so code that catches that error still works.
 * @example
 * Example 1
 * ```ts
 * withFeatures(createRealtime(options), [myGlobal]); // throws FeatureConflictError when myGlobal.id is 'global'
 * ```
 * @example
 * Example 2: Switching the built-in feature off instead
 * ```ts
 * createPlatform({ kernel: { disabled: ['realtime/global'] } });
 * ```
 * @public
 */
export class FeatureConflictError extends UnitDefinitionError {
  /**
   * @summary The name of the error class: `'FeatureConflictError'`.
   */
  override readonly name: string = 'FeatureConflictError';

  /**
   * @summary Creates the error.
   * @param {string} subsystemId The id of the subsystem.
   * @param {string} featureId The id of the feature that is there already.
   */
  constructor(
    /**
     * @summary The id of the subsystem.
     */
    readonly subsystemId: string,
    /**
     * @summary The id of the feature that is there already.
     */
    readonly featureId: string,
  ) {
    super(
      `Subsystem "${subsystemId}" already has a feature "${featureId}". A feature cannot replace another one: disable "${subsystemId}/${featureId}" instead.`,
    );
  }
}

/**
 * @summary The kernel has stopped, so it cannot load a unit.
 * @description `kernel.load` throws it after `kernel.stop`. A stopped kernel
 * does not start again: create a new one. It extends `Error`, so code that catches an `Error` still works.
 * @example
 * Example 1
 * ```ts
 * await kernel.stop();
 * await kernel.load(storage); // throws KernelStoppedError
 * ```
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof KernelStoppedError) return; }
 * ```
 * @public
 */
export class KernelStoppedError extends Error {
  /**
   * @summary The name of the error class: `'KernelStoppedError'`.
   */
  override readonly name = 'KernelStoppedError';

  /**
   * @summary Creates the error.
   * @param {string} unitId The id of the unit that the caller tried to load.
   */
  constructor(
    /**
     * @summary The id of the unit.
     */
    readonly unitId: string,
  ) {
    super(`The kernel has stopped: it cannot load "${unitId}". Create a new kernel.`);
  }
}
