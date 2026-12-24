/**
 * @fileoverview
 * @summary The constants of the Analytics subsystem: its ids and the defaults of its options.
 * @author MathAid
 */

/**
 * @summary The id the Analytics subsystem registers under.
 * @constant {'analytics'}
 * @public
 */
export const ANALYTICS_ID = 'analytics';

/**
 * @summary The Storage collection where batches wait while they cannot be sent.
 * @constant {'analytics.outbox'}
 * @public
 */
export const ANALYTICS_OUTBOX = 'analytics.outbox';

/**
 * @summary The default number of events that makes a batch go out: 50.
 * @constant {50}
 * @public
 */
export const DEFAULT_BATCH_SIZE = 50;

/**
 * @summary The default time between batches: 30 000 ms.
 * @constant {30000}
 * @public
 */
export const DEFAULT_FLUSH_INTERVAL_MS = 30_000;

/**
 * @summary The default part of sessions that collect: 1 (every session).
 * @constant {1}
 * @public
 */
export const DEFAULT_SAMPLE_RATE = 1;

/**
 * @summary The default largest number of batches that wait to be sent: 100.
 * @constant {100}
 * @public
 */
export const DEFAULT_MAX_STORED = 100;

/**
 * @summary The default largest number of values of one histogram in one batch: 1000.
 * @constant {1000}
 * @public
 */
export const DEFAULT_MAX_HISTOGRAM_VALUES = 1000;

/**
 * @summary The summary of a histogram that has no values.
 * @constant
 * @public
 */
export const EMPTY_HISTOGRAM_SUMMARY = Object.freeze({
  count: 0,
  sum: 0,
  min: 0,
  max: 0,
  p50: 0,
  p90: 0,
  p99: 0,
});

/**
 * @summary The id of the Auth subsystem (`@webkrnl/security`).
 * @description `@webkrnl/diagnostics` does not depend on `@webkrnl/security`, so it keeps its own copy.
 * It must equal `AUTH_ID` of `@webkrnl/security`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const AUTH_ID = 'security/auth';

/**
 * @summary The id of the Consent subsystem (`@webkrnl/security`).
 * @description `@webkrnl/diagnostics` does not depend on `@webkrnl/security`, so it keeps its own copy.
 * It must equal `CONSENT_ID` of `@webkrnl/security`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const CONSENT_ID = 'security/consent';

/**
 * @summary The id of the Global State subsystem (`@webkrnl/state`).
 * @description `@webkrnl/diagnostics` does not depend on `@webkrnl/state`, so it keeps its own copy.
 * It must equal `DEVICE_ID` of `@webkrnl/state`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const DEVICE_ID = 'state/device';

/**
 * @summary The id of the Network subsystem (`@webkrnl/transport`).
 * @description `@webkrnl/diagnostics` does not depend on `@webkrnl/transport`, so it keeps its own copy.
 * It must equal `NETWORK_ID` of `@webkrnl/transport`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const NETWORK_ID = 'transport/network';

/**
 * @summary The id of the Settings subsystem (`@webkrnl/state`).
 * @description `@webkrnl/diagnostics` does not depend on `@webkrnl/state`, so it keeps its own copy.
 * It must equal `SETTINGS_ID` of `@webkrnl/state`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const SETTINGS_ID = 'state/settings';

/**
 * @summary The id of the Storage subsystem (`@webkrnl/state`).
 * @description `@webkrnl/diagnostics` does not depend on `@webkrnl/state`, so it keeps its own copy.
 * It must equal `STORAGE_ID` of `@webkrnl/state`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const STORAGE_ID = 'state/storage';
