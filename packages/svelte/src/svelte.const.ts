/**
 * @fileoverview
 * @summary The constants of `@webkrnl/svelte`.
 * @author MathAid
 */

/**
 * @summary The id of the Translation subsystem (`@webkrnl/translation`).
 * @description `@webkrnl/svelte` does not depend on `@webkrnl/translation`, so it keeps its own copy.
 * It must equal `TRANSLATION_ID` of `@webkrnl/translation`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const TRANSLATION_ID = 'translation';
