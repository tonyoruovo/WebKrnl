import { Component, computed } from '@angular/core';
import { injectT, injectUnit } from '@webkrnl/angular';

import { Panel } from './panel';
import type { Units } from './units';

/** The page: the panel shows when the units run. A unit that restarts gets a new panel. */
@Component({
  selector: 'app-home',
  imports: [Panel],
  template: `
    @for (current of units(); track current) {
      <app-panel [units]="current" />
    } @empty {
      <p data-test="status">{{ t('status', { status: 'BOOTING' }) }}</p>
    }
  `,
})
export class Home {
  protected readonly t = injectT();
  private readonly device = injectUnit('state/device');
  private readonly sync = injectUnit('state/sync');
  private readonly settings = injectUnit('state/settings');
  private readonly translation = injectUnit('branding/translation');
  private readonly designSystem = injectUnit('branding/design-system');

  /** The units, as a list of one, or an empty list until each one runs. */
  protected readonly units = computed<readonly Units[]>(() => {
    const device = this.device();
    const sync = this.sync();
    const settings = this.settings();
    const translation = this.translation();
    const designSystem = this.designSystem();
    return device && sync && settings && translation && designSystem
      ? [{ device, sync, settings, translation, designSystem }]
      : [];
  });
}
