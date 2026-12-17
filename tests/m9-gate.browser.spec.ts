/**
 * The M9 gate, browser part (docs/ARCHITECTURE.md §21.6): two tabs of one
 * site (two kernels joined by the Window transport). A setting changed in
 * one tab changes the locale of Translation and the theme of the Design
 * System in the other, and Analytics in
 * the other tab sends nothing until the analytics grant reaches it.
 */
import {
  ANALYTICS_ID,
  createAnalytics,
  type IAnalyticsBatch,
  type IAnalyticsControl,
} from '@webkrnl/analytics';
import { CONSENT_ID, createConsent, type IConsentControl } from '@webkrnl/consent';
import { Kernel, type ISubsystemDefinition } from '@webkrnl/core';
import { APPEARANCE_SETTINGS, createDesignSystem } from '@webkrnl/design-system';
import {
  createGlobalState,
  GLOBAL_STATE_ID,
  type IGlobalStateControl,
} from '@webkrnl/global-state';
import {
  WINDOW_TRANSPORT_ID,
  createWindowTransport,
  type IWindowTransportControl,
} from '@webkrnl/hub';
import { createNotificationCenter } from '@webkrnl/notification';
import { createQueue } from '@webkrnl/queue';
import { SETTINGS_ID, createSettings, type ISettingsControl } from '@webkrnl/settings';
import { TRANSLATION_ID, createTranslation, type ITranslationControl } from '@webkrnl/translation';
import { afterEach, describe, expect, it } from 'vitest';

const kernels: Kernel[] = [];
const roots: HTMLElement[] = [];
afterEach(async () => {
  for (const kernel of kernels.splice(0)) await kernel.stop();
  for (const root of roots.splice(0)) root.remove();
});

async function tab(channel: string, batches: IAnalyticsBatch[]) {
  // Each tab gets its own root element: the two kernels share one document here.
  const root = document.createElement('div');
  document.body.append(root);
  roots.push(root);
  const notification = createNotificationCenter();
  const queue = createQueue({ fanOut: notification.fanOut });
  const kernel = new Kernel(
    [
      createGlobalState(),
      queue.subsystem,
      notification.subsystem,
      createWindowTransport({ channel }),
      createConsent(),
      createSettings({ definitions: APPEARANCE_SETTINGS }),
      createTranslation({
        supportedLocales: ['en', 'de'],
        languages: () => ['en'],
        catalogs: [
          {
            locale: 'en',
            namespace: 'common',
            messages: { saved: 'Saved {n, plural, one {# file} other {# files}}' },
          },
          {
            locale: 'de',
            namespace: 'common',
            messages: { saved: '{n, plural, one {# Datei} other {# Dateien}} gespeichert' },
          },
        ],
      }),
      createAnalytics({ send: async (batch) => void batches.push(batch), random: () => 0 }),
      createDesignSystem({ root, storage: null }),
    ] as ISubsystemDefinition[],
    { router: queue.router },
  );
  kernels.push(kernel);
  await kernel.start();
  const transport = kernel.unit<IWindowTransportControl>(WINDOW_TRANSPORT_ID).control!;
  await expect.poll(() => transport.views.state.getSnapshot().connection).toBe('connected');
  return {
    settings: kernel.unit<ISettingsControl>(SETTINGS_ID).control!,
    i18n: kernel.unit<ITranslationControl>(TRANSLATION_ID).control!,
    analytics: kernel.unit<IAnalyticsControl>(ANALYTICS_ID).control!,
    consent: kernel.unit<IConsentControl>(CONSENT_ID).control!,
    globalState: kernel.unit<IGlobalStateControl>(GLOBAL_STATE_ID).control!,
    root,
  };
}

describe('M9 gate in the browser: two tabs', () => {
  it('a setting in one tab changes the other, and Analytics waits for the grant', async () => {
    const channel = `m9-gate-${crypto.randomUUID()}`;
    const batchesB: IAnalyticsBatch[] = [];
    const a = await tab(channel, []);
    const b = await tab(channel, batchesB);
    await b.i18n.commands.ready();
    expect(b.i18n.views.state.getSnapshot().compiler).toBe('dedicated');
    expect(b.i18n.commands.t('saved', { n: 2 })).toBe('Saved 2 files');

    // A setting changed in tab A changes Translation in tab B.
    await a.settings.commands.set('locale', 'de');
    await expect.poll(() => b.i18n.views.state.getSnapshot().locale).toBe('de');
    await b.i18n.commands.ready();
    expect(b.i18n.commands.t('saved', { n: 2 })).toBe('2 Dateien gespeichert');

    // An appearance setting changed in tab A changes the theme of tab B; the locale gives its language.
    await a.settings.commands.set('appearance.colorScheme', 'dark');
    await expect.poll(() => b.root.getAttribute('data-color-scheme')).toBe('dark');
    expect(b.root.getAttribute('lang')).toBe('de');
    expect(b.root.style.getPropertyValue('--ds-color-surface')).toBe('#121316');

    // Analytics in tab B sends nothing until the grant made in tab A arrives.
    b.analytics.commands.track('before');
    await b.analytics.commands.flush();
    expect(batchesB).toEqual([]);
    a.settings.commands.enableAnalytics();
    await expect.poll(() => b.consent.commands.isGranted('analytics')).toBe(true);
    await expect.poll(() => b.analytics.views.state.getSnapshot().collecting).toBe(true);
    b.analytics.commands.track('after');
    await b.analytics.commands.flush();
    expect(batchesB.flatMap((batch) => batch.events.map((e) => e.name))).toEqual(['after']);

    // Both tabs count each other.
    await expect.poll(() => a.globalState.views.state.getSnapshot().tabs).toBeGreaterThanOrEqual(2);
  });
});
