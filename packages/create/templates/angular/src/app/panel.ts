import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  Injector,
  input,
  signal,
  type OnInit,
  type Signal,
} from '@angular/core';
import { injectPlatform, injectT, viewSignal } from '@webkrnl/angular';

import { notes } from '../platform';
import type { Units } from './units';

/** The value of a view. */
type Snapshot<V> = V extends { getSnapshot(): infer T } ? T : never;

/** The status, the notes and the switches of the app. */
@Component({
  selector: 'app-panel',
  template: `
    <h1 data-test="title">{{ t('title', { name: '{{name}}' }) }}</h1>
    <section class="panel">
      <p data-test="status" [attr.data-value]="status().status">
        {{ t('status', { status: status().status }) }}
      </p>
      <p data-test="online" [class.offline]="!status().online">
        {{ t('online', { online: '' + status().online }) }}
      </p>
      <p data-test="tabs">{{ t('tabs', { n: status().tabs }) }}</p>
      <p data-test="pending" [attr.data-value]="pending()">{{ t('pending', { n: pending() }) }}</p>
      <p data-test="saved" [attr.data-value]="saved()">{{ t('saved', { n: saved() }) }}</p>
    </section>
    <div class="actions">
      <button data-test="add-note" (click)="addNote()">{{ t('addNote') }}</button>
      <button data-test="theme" (click)="toggleTheme()">
        {{ t('theme', { theme: '' + theme().colorScheme }) }}
      </button>
      <button data-test="language" (click)="toggleLanguage()">{{ t('language') }}</button>
    </div>
  `,
})
export class Panel implements OnInit {
  readonly units = input.required<Units>();
  protected readonly t = injectT();
  protected readonly saved = signal(0);
  protected status!: Signal<Snapshot<Units['globalState']['views']['state']>>;
  protected theme!: Signal<Snapshot<Units['designSystem']['views']['theme']>>;
  protected pending!: Signal<number>;
  private locale!: Signal<Snapshot<Units['translation']['views']['state']>['locale']>;
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly list = notes(injectPlatform());

  // The inputs exist from here. The home page makes a new panel when a unit restarts,
  // so each view gets one signal, which ends with the panel.
  ngOnInit(): void {
    const { globalState, sync, translation, designSystem } = this.units();
    const { destroyRef } = this;
    this.status = viewSignal(globalState.views.state, { destroyRef });
    this.theme = viewSignal(designSystem.views.theme, { destroyRef });
    const outbox = viewSignal(sync.views.state, { destroyRef });
    this.pending = computed(() => outbox().pending ?? 0);
    const language = viewSignal(translation.views.state, { destroyRef });
    this.locale = computed(() => language().locale);
    effect(
      () => {
        if (this.pending() === 0) void this.refreshSaved();
      },
      { injector: this.injector },
    );
  }

  protected addNote(): void {
    void this.list.create(crypto.randomUUID(), { text: new Date().toISOString() });
  }

  protected toggleTheme(): void {
    const dark = this.theme().colorScheme === 'dark';
    void this.units().designSystem.commands.setAppearance({ colorScheme: dark ? 'light' : 'dark' });
  }

  protected toggleLanguage(): void {
    void this.units().settings.commands.set('locale', this.locale() === 'fr' ? 'en' : 'fr');
  }

  private async refreshSaved(): Promise<void> {
    try {
      this.saved.set(((await (await fetch('/api/notes')).json()) as string[]).length);
    } catch {
      // Offline: keep the last count.
    }
  }
}
