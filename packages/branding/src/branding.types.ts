/**
 * @fileoverview
 * @summary The types of the Branding group.
 * @author MathAid
 */

import type { ISubsystemDefinition } from '@webkrnl/core';

import type { IDesignSystemOptions } from './design-system/design-system.types';
import type { ITranslationOptions } from './translation/translation.types';

/**
 * @summary Options of {@linkcode createBranding}: the options of each member.
 * @description Both members are on by default, and `false` leaves one out.
 * @example
 * Example 1: The defaults
 * ```ts
 * const options: IBrandingOptions = {};
 * ```
 * @example
 * Example 2: Translation only, with the catalogs of the app
 * ```ts
 * const options: IBrandingOptions = { designSystem: false, translation: { url: '/i18n/{locale}/{namespace}.json' } };
 * ```
 * @public
 */
export interface IBrandingOptions {
  /**
   * @summary The options of the Design System, or `false` to leave it out.
   */
  readonly designSystem?: IDesignSystemOptions | false;
  /**
   * @summary The options of Translation, or `false` to leave it out.
   */
  readonly translation?: ITranslationOptions | false;
  /**
   * @summary More members of the group, from the application (ARCHITECTURE §24.5, §26.3).
   * @description Each one is a subsystem definition. Its id must not be the id of a built-in member.
   */
  readonly features?: readonly ISubsystemDefinition[];
}
