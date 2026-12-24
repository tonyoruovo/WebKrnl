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
  private readonly globalState = injectUnit('global-state');
  private readonly sync = injectUnit('sync');
  private readonly settings = injectUnit('settings');
  private readonly translation = injectUnit('translation');
  private readonly designSystem = injectUnit('design-system');

  /** The units, as a list of one, or an empty list until each one runs. */
  protected readonly units = computed<readonly Units[]>(() => {
    const globalState = this.globalState();
    const sync = this.sync();
    const settings = this.settings();
    const translation = this.translation();
    const designSystem = this.designSystem();
    return globalState && sync && settings && translation && designSystem
      ? [{ globalState, sync, settings, translation, designSystem }]
      : [];
  });
}
