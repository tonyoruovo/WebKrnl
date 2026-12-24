import type { IPlatformControls } from '@webkrnl/platform';

/** The units that the page reads. */
export interface Units {
  readonly device: IPlatformControls['state/device'];
  readonly sync: IPlatformControls['state/sync'];
  readonly settings: IPlatformControls['state/settings'];
  readonly translation: IPlatformControls['branding/translation'];
  readonly designSystem: IPlatformControls['branding/design-system'];
}
