/**
 * @fileoverview
 * @summary The types of `@webkrnl/security`.
 * @author MathAid
 */

import type { IUnitDefinition, IView } from '@webkrnl/core';

/**
 * @summary One decision: granted or revoked, when, and under which policy version.
 *
 * @example
 * Example 1: A grant
 * ```ts
 * // { category: 'analytics', granted: true, timestamp: 1700000000000, policyVersion: 2 }
 * ```
 *
 * @example
 * Example 2: Is it current?
 * ```ts
 * record.policyVersion === state.getSnapshot().policyVersion;
 * ```
 *
 * @public
 */
export interface IConsentRecord {
  /**
   * @summary The category of the decision, for example `analytics`.
   */
  readonly category: string;
  /**
   * @summary Tells if the user granted the category.
   */
  readonly granted: boolean;
  /**
   * @summary The time of the decision, in Unix milliseconds.
   * @description When two tabs disagree, the newer decision wins.
   */
  readonly timestamp: number;
  /**
   * @summary The policy version under which the user decided.
   * @description A decision under another version does not count.
   */
  readonly policyVersion: number;
}

/**
 * @summary One change, as broadcast in `consent:changed`.
 * @description The same fields as a {@linkcode IConsentRecord}.
 * @public
 */
export type TConsentChange = IConsentRecord;

/**
 * @summary Options for {@linkcode createConsent}.
 *
 * @description
 * `policyVersion` (default 1): raise it when the policy changes, and every
 * earlier decision stops counting. `categories` (default
 * {@linkcode DEFAULT_CATEGORIES}) must include `necessary`. `now` replaces the clock.
 *
 * @example
 * Example 1: A new policy
 * ```ts
 * createConsent({ policyVersion: 3 });
 * ```
 *
 * @example
 * Example 2: Custom categories
 * ```ts
 * createConsent({ categories: ['necessary', 'analytics', 'personalization'] });
 * ```
 *
 * @public
 */
export interface IConsentOptions {
  /**
   * @summary The current version of the policy.
   * @description The default is 1. Increase it when the policy changes: the
   * earlier decisions stop counting, and `pending` lists all categories again.
   */
  readonly policyVersion?: number;
  /**
   * @summary The categories that the user can decide on.
   * @description The default is {@linkcode DEFAULT_CATEGORIES}. The list must include `necessary`.
   */
  readonly categories?: readonly string[];
  /**
   * @summary The clock, in Unix milliseconds.
   * @description The default is the clock of the kernel (`ctx.now()`).
   * @deprecated Give `now` to the kernel (`IKernelOptions.now`). The unit reads it with `ctx.now()`. This option still wins when it is set. A later release removes it (CC-09).
   */
  readonly now?: () => number;
  /**
   * @summary Extra features of the subsystem (ARCHITECTURE §24.5).
   * @description A feature brings its own state, processors and features. It
   * cannot replace a built-in feature (`FeatureConflictError`). To switch a
   * built-in feature off, use the kernel option `disabled`.
   */
  readonly features?: readonly IUnitDefinition[];
}

/**
 * @summary The Consent subsystem's state.
 *
 * @description
 * `records` (persisted) holds the last decision per category; `necessary` is
 * never stored. `policyVersion` and `categories` come from the options.
 *
 * @example
 * Example 1: After accepting analytics
 * ```ts
 * // { policyVersion: 1, categories: [...], records: { analytics: { granted: true, ... } } }
 * ```
 *
 * @example
 * Example 2: Listing decisions
 * ```ts
 * Object.values(state.getSnapshot().records ?? {});
 * ```
 *
 * @public
 */
export interface IConsentData {
  /**
   * @summary The current version of the policy.
   */
  policyVersion: number;
  /**
   * @summary The categories that the user can decide on.
   */
  categories: string[];
  /**
   * @summary The last decision for each category.
   * @description The kernel persists this key. `necessary` is never in it.
   */
  records: Record<string, IConsentRecord>;
}

/**
 * @summary The Consent subsystem's control interface.
 *
 * @description
 * - `isGranted(category)`: the gate. Unknown categories are not granted.
 * - `grant(category)` / `revoke(category)`: one decision; `false` when nothing changed.
 * - `set(decisions)`: several decisions at once (a banner's "save"), one broadcast.
 * - `grantAll()` / `revokeAll()`: every category (`necessary` stays granted).
 *
 * Changing an unknown category throws `RangeError`. Views: `state`, `grants`
 * (effective grant per category) and `pending` (categories to ask about).
 *
 * @example
 * Example 1: A banner's buttons
 * ```ts
 * acceptAll.onclick = () => commands.grantAll();
 * save.onclick = () => commands.set({ analytics: analyticsBox.checked, marketing: false });
 * ```
 *
 * @example
 * Example 2: Binding the grants in Vue
 * ```ts
 * const grants = shallowRef(views.grants.getSnapshot());
 * onScopeDispose(views.grants.subscribe(() => (grants.value = views.grants.getSnapshot())));
 * ```
 *
 * @public
 */
export interface IConsentControl {
  /**
   * @summary The commands of Consent.
   */
  readonly commands: {
    /**
     * @summary Tells if a category is granted now.
     * @description `necessary` is always granted. Other categories need a grant
     * under the current policy version. An unknown category is not granted.
     * @example
     * Gating analytics
     * ```ts
     * if (commands.isGranted('analytics')) track(event);
     * ```
     * @param {string} category The category.
     * @returns {boolean} `true` when the category is granted.
     */
    isGranted(category: string): boolean;
    /**
     * @summary Grants one category.
     * @description Consent records the decision and broadcasts `consent:changed` when the gate changes.
     * @example
     * A switch in the settings page
     * ```ts
     * analyticsSwitch.onchange = () => commands.grant('analytics');
     * ```
     * @param {string} category The category.
     * @returns {boolean} `true` when the gate changed.
     * @throws {ConsentCategoryError} For a category that is not in `categories`. It extends `RangeError`.
     */
    grant(category: string): boolean;
    /**
     * @summary Revokes one category.
     * @description Revoking `necessary` has no effect.
     * @example
     * Turning marketing off
     * ```ts
     * commands.revoke('marketing');
     * ```
     * @param {string} category The category.
     * @returns {boolean} `true` when the gate changed.
     * @throws {ConsentCategoryError} For a category that is not in `categories`. It extends `RangeError`.
     */
    revoke(category: string): boolean;
    /**
     * @summary Records several decisions with one broadcast.
     * @description An explicit "no" for an undecided category is recorded but
     * not broadcast, because the gate does not change.
     * @example
     * The "save" button of a consent banner
     * ```ts
     * save.onclick = () => commands.set({ analytics: analyticsBox.checked, marketing: false });
     * ```
     * @param {Readonly<Record<string, boolean>>} decisions The decision for each category.
     * @returns {TConsentChange[]} The changes of the gate.
     * @throws {ConsentCategoryError} For a category that is not in `categories`. It extends `RangeError`.
     */
    set(decisions: Readonly<Record<string, boolean>>): TConsentChange[];
    /**
     * @summary Grants all categories.
     * @example
     * The "accept all" button
     * ```ts
     * acceptAll.onclick = () => commands.grantAll();
     * ```
     * @returns {TConsentChange[]} The changes of the gate.
     */
    grantAll(): TConsentChange[];
    /**
     * @summary Revokes all categories. `necessary` stays granted.
     * @example
     * The "reject all" button
     * ```ts
     * rejectAll.onclick = () => commands.revokeAll();
     * ```
     * @returns {TConsentChange[]} The changes of the gate.
     */
    revokeAll(): TConsentChange[];
  };
  /**
   * @summary The views of Consent.
   */
  readonly views: {
    /**
     * @summary The state of Consent: the policy version, the categories and the records.
     */
    readonly state: IView<IConsentData>;
    /**
     * @summary The current gate of each category: `true` when it is granted.
     */
    readonly grants: IView<Readonly<Record<string, boolean>>>;
    /**
     * @summary The categories to ask the user about.
     * @description A category is pending when it has no decision under the current policy version.
     */
    readonly pending: IView<readonly string[]>;
  };
}
