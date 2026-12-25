/**
 * @fileoverview
 * @module @webkrnl/platform
 * @summary The public API of `@webkrnl/platform`.
 * @description
 * Re-exports the orchestrator ({@linkcode createPlatform}) and its types.
 *
 * ```text
 *   @webkrnl/platform
 *   +-- createPlatform     a kernel with the chosen subsystems, wired together
 *   +-- isControlInterface, assertControlInterface   the runtime check of a control (from @webkrnl/core)
 *   +-- types              IPlatform, IPlatformOptions (one key per subsystem), IPlatformControls
 *   ```
 *
 * @example
 * Booting WebKrnl
 * ```ts
 * import { createPlatform } from '@webkrnl/platform';
 *
 * const platform = createPlatform({ appName: 'notes' });
 * await platform.start();
 * ```
 *
 * @example
 * A typed control
 * ```ts
 * platform.unit('branding/translation')?.commands.t('hello');
 * ```
 *
 * @example
 * A control that must run
 * ```ts
 * const sync = platform.controls['state/sync']; // ISyncControl | undefined
 * assertControlInterface(sync); // throws ValidationError when Sync does not run
 * ```
 *
 * @author MathAid
 */

export { createPlatform } from './platform';
export { assertControlInterface, isControlInterface } from '@webkrnl/core';
export type {
  IPlatform,
  IPlatformBrandingOptions,
  IPlatformControls,
  IPlatformDiagnosticsOptions,
  IPlatformOptions,
  IPlatformSecurityOptions,
  IPlatformStateOptions,
  IPlatformTransportOptions,
} from './platform.types';
export { PlatformUnitIdError } from './platform.error';
