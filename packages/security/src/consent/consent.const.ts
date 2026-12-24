/**
 * @fileoverview
 * @summary The constants of `@webkrnl/security`.
 * @author MathAid
 */

/**
 * @summary The id the Consent subsystem registers under.
 * @constant {'consent'}
 * @public
 */
export const CONSENT_ID = 'consent';

/**
 * @summary The event broadcast after every change, with the {@linkcode TConsentChange}s as payload.
 * @constant {'consent:changed'}
 * @public
 */
export const CONSENT_CHANGED = 'consent:changed';

/**
 * @summary The event a starting Consent broadcasts to ask the other tabs for their decisions.
 * @constant {'consent:sync'}
 * @public
 */
export const CONSENT_SYNC = 'consent:sync';

/**
 * @summary The event other tabs answer `consent:sync` with: their records, as {@linkcode IConsentRecord}s.
 * @constant {'consent:state'}
 * @public
 */
export const CONSENT_STATE = 'consent:state';

/**
 * @summary The category that is always granted: essential use never depends on consent.
 * @constant {'necessary'}
 * @public
 */
export const NECESSARY = 'necessary';

/**
 * @summary The id of the Window transport subsystem (`@webkrnl/transport`).
 * @description `@webkrnl/security` does not depend on `@webkrnl/transport`, so it keeps its own copy.
 * It must equal `WINDOW_TRANSPORT_ID` of `@webkrnl/transport`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const WINDOW_TRANSPORT_ID = 'transport/window';
