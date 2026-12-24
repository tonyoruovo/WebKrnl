/**
 * @fileoverview
 * @summary The Branding group: one unit with the Design System and Translation as its members.
 * @description
 * Implements ARCHITECTURE §26.3. Each member keeps its own scope and the
 * kernel addresses it by its full id:
 *
 * ```text
 *   branding                     the group (featurized)
 *     branding/design-system     the design tokens and the theme (Page scope)
 *     branding/translation       the catalogs, the locale and t (a worker compiles the messages)
 *   ```
 *
 * @author MathAid
 */

import {
  defineGroup,
  withFeatures,
  type ISubsystemDefinition,
  type TDefinedGroup,
} from '@webkrnl/core';

import { BRANDING_ID } from './branding.const';
import type { IBrandingOptions } from './branding.types';
import { createDesignSystem } from './design-system/design-system';
import { createTranslation } from './translation/translation';

/**
 * @summary The members of the Branding group, as a tuple of their definitions.
 * @internal
 */
type TBrandingMembers = readonly [
  ReturnType<typeof createDesignSystem>,
  ReturnType<typeof createTranslation>,
];

/**
 * @summary Creates the Branding group: the Design System and Translation as members of one unit.
 *
 * @description
 * Both members are in the group by default, and `false` leaves one out. No
 * member is centralized: each one can be disabled, and the whole group can
 * be unloaded. The Design System keeps Page scope as a member, so it renews
 * on a change of the path. `@webkrnl/platform` builds the group with the
 * options of the platform.
 *
 * @example
 * Example 1: In a kernel
 * ```ts
 * const kernel = new Kernel([createBranding({ translation: { supportedLocales: ['en', 'fr'] } })]);
 * await kernel.start();
 * kernel.controls['branding/translation']; // ITranslationControl | undefined
 * ```
 *
 * @example
 * Example 2: Translation only
 * ```ts
 * createBranding({ designSystem: false });
 * ```
 *
 * @param {IBrandingOptions} [options] The options of each member, and more members.
 * @returns {TDefinedGroup<typeof BRANDING_ID, TBrandingMembers>} The definition of the group.
 * @throws {FeatureConflictError} When a member of `features` has the id of a built-in member.
 *
 * @public
 */
export function createBranding(
  options: IBrandingOptions = {},
): TDefinedGroup<typeof BRANDING_ID, TBrandingMembers> {
  const members: ISubsystemDefinition[] = [];
  if (options.designSystem !== false)
    members.push(createDesignSystem(options.designSystem) as ISubsystemDefinition);
  if (options.translation !== false)
    members.push(createTranslation(options.translation) as ISubsystemDefinition);
  const group = defineGroup({ id: BRANDING_ID, members });
  return withFeatures(group, options.features) as unknown as TDefinedGroup<
    typeof BRANDING_ID,
    TBrandingMembers
  >;
}
