import { namedValues } from '../shared.utils';

import type { IControlInterface } from './kernel.types';

/**
 * @summary The full id of Auth, a member of the Security group: `security/auth`.
 * @description The default target of {@linkcode watchSignOut} (ARCHITECTURE §5.1, §26.3).
 * @constant {'security/auth'}
 * @public
 */
export const AUTH_TARGET = 'security/auth';

/**
 * @summary The id of the Security group and the id of Auth in it: what {@linkcode createTestAuth} builds.
 * @constant
 * @internal
 */
export const SECURITY_GROUP = Object.freeze({ id: 'security', auth: 'auth' } as const);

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

/**
 * @summary Every kind of subsystem.
 * @description The values of {@linkcode TSubsystemKind}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isSubsystemKind} to test a value.
 * @constant
 * @internal
 */
export const SUBSYSTEM_KINDS = Object.freeze(['centralized', 'featurized'] as const);

/**
 * @summary The values of `SUBSYSTEM_KINDS`, by name (C-06).
 * @description Code reads a value by its name, for example `SUBSYSTEM_KIND.FEATURIZED`,
 * in place of the string. The object is frozen.
 * @example
 * Reading a value by name
 * ```ts
 * defineSubsystem({ id: 'prefs', scope: SCOPE.TAB, kind: SUBSYSTEM_KIND.FEATURIZED, ... });
 * ```
 * @constant
 * @public
 */
export const SUBSYSTEM_KIND = namedValues(SUBSYSTEM_KINDS);
