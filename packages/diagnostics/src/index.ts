/**
 * @fileoverview
 * @summary `@webkrnl/diagnostics`: the Diagnostics group of WebKrnl, with the Logger and Analytics as members.
 * @description
 * One unit, `diagnostics`, with two members (ARCHITECTURE §26.3). Each member
 * is a module of this package, and the root exports both:
 *
 * ```text
 *   createDiagnostics        the group, with the options of each member
 *   logger/     §17          createLogger: logs, traces, sinks and export
 *   analytics/  §21.3        createAnalytics: consent-gated, sampled analytics
 *   ```
 *
 * @example
 * The group in a kernel
 * ```ts
 * import { Kernel } from '@webkrnl/core';
 * import { createDiagnostics } from '@webkrnl/diagnostics';
 *
 * const kernel = new Kernel([createDiagnostics()]);
 * await kernel.start();
 * ```
 *
 * @author MathAid
 */

export * from './analytics';
export * from './logger';
export { DIAGNOSTICS_ID } from './diagnostics.const';
export type { IDiagnosticsOptions } from './diagnostics.types';
export { createDiagnostics } from './diagnostics';
