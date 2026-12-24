/**
 * @fileoverview
 * @summary `@webkrnl/branding`: the Branding group of WebKrnl, with the Design System and Translation as members.
 * @description
 * One unit, `branding`, with two members (ARCHITECTURE §26.3). Each member is
 * a module of this package, and the root exports both:
 *
 * ```text
 *   createBranding               the group, with the options of each member
 *   design-system/  §21.4        createDesignSystem: the design tokens, the theme, the appearance
 *   translation/    §21.2        createTranslation: the catalogs, the locale, t and the formats
 *   @webkrnl/branding/translation-worker   the worker entry that compiles the messages
 *   ```
 *
 * @example
 * The group in a kernel
 * ```ts
 * import { Kernel } from '@webkrnl/core';
 * import { createBranding } from '@webkrnl/branding';
 *
 * const kernel = new Kernel([createBranding()]);
 * await kernel.start();
 * ```
 *
 * @author MathAid
 */

export * from './design-system';
export * from './translation';
export { BRANDING_ID } from './branding.const';
export type { IBrandingOptions } from './branding.types';
export { createBranding } from './branding';
