import type { IPlatformControls } from '@webkrnl/platform';

/** The units that the page reads. */
export interface Units {
  readonly globalState: IPlatformControls['global-state'];
  readonly sync: IPlatformControls['sync'];
  readonly settings: IPlatformControls['settings'];
  readonly translation: IPlatformControls['translation'];
  readonly designSystem: IPlatformControls['design-system'];
}
