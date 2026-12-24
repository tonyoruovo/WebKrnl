/**
 * @fileoverview
 * @summary The constants of `@webkrnl/state`.
 * @author MathAid
 */

/**
 * @summary The id the Settings subsystem registers under.
 * @constant {'settings'}
 * @public
 */
export const SETTINGS_ID = 'settings';

/**
 * @summary The event broadcast (Window scope) after each change, with the changed {@linkcode ISettingRecord}s.
 * @constant {'settings:changed'}
 * @public
 */
export const SETTINGS_CHANGED = 'settings:changed';

/**
 * @summary The event a starting Settings broadcasts to ask the other tabs for their records.
 * @constant {'settings:sync'}
 * @public
 */
export const SETTINGS_SYNC = 'settings:sync';

/**
 * @summary The event other tabs answer `settings:sync` with: their records.
 * @constant {'settings:state'}
 * @public
 */
export const SETTINGS_STATE = 'settings:state';

/**
 * @summary Every bandwidth mode.
 * @description The values of {@linkcode TBandwidthMode}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isBandwidthMode} to test a value.
 * @constant
 * @internal
 */
export const BANDWIDTH_MODES = Object.freeze(['FULL', 'CONSERVATIVE', 'MINIMAL'] as const);

/**
 * @summary Every setting kind.
 * @description The values of {@linkcode TSettingKind}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isSettingKind} to test a value.
 * @constant
 * @internal
 */
export const SETTING_KINDS = Object.freeze(['device', 'user'] as const);

/**
 * @summary The id of the Auth subsystem (`@webkrnl/security`).
 * @description `@webkrnl/state` does not depend on `@webkrnl/security`, so it keeps its own copy.
 * It must equal `AUTH_ID` of `@webkrnl/security`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const AUTH_ID = 'security/auth';

/**
 * @summary The id of the Consent subsystem (`@webkrnl/security`).
 * @description `@webkrnl/state` does not depend on `@webkrnl/security`, so it keeps its own copy.
 * It must equal `CONSENT_ID` of `@webkrnl/security`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const CONSENT_ID = 'security/consent';

/**
 * @summary The id of the Window transport subsystem (`@webkrnl/transport`).
 * @description `@webkrnl/state` does not depend on `@webkrnl/transport`, so it keeps its own copy.
 * It must equal `WINDOW_TRANSPORT_ID` of `@webkrnl/transport`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const WINDOW_TRANSPORT_ID = 'transport/window';
