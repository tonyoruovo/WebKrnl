import type { IPlatformControls } from '@webkrnl/platform';
import { usePlatform, useT, useUnit, useView } from '@webkrnl/react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { notes, type Note } from '../platform';

/** The units that the page reads. Each one is `undefined` until it runs. */
interface Units {
  readonly device: IPlatformControls['state/device'];
  readonly sync: IPlatformControls['state/sync'];
  readonly settings: IPlatformControls['state/settings'];
  readonly translation: IPlatformControls['branding/translation'];
  readonly designSystem: IPlatformControls['branding/design-system'];
}

export function Home() {
  const t = useT();
  const device = useUnit('state/device');
  const sync = useUnit('state/sync');
  const settings = useUnit('state/settings');
  const translation = useUnit('branding/translation');
  const designSystem = useUnit('branding/design-system');
  if (!device || !sync || !settings || !translation || !designSystem) {
    return <p data-test="status">{t('status', { status: 'BOOTING' })}</p>;
  }
  return <Panel units={{ device, sync, settings, translation, designSystem }} />;
}

function Panel({ units }: { readonly units: Units }) {
  const { device, sync, settings, translation, designSystem } = units;
  const t = useT();
  const platform = usePlatform();
  const list = useMemo(() => notes(platform), [platform]);
  const state = useView(device.views.state);
  const pending = useView(sync.views.state).pending ?? 0;
  const theme = useView(designSystem.views.theme).colorScheme;
  const locale = useView(translation.views.state).locale;
  const [saved, setSaved] = useState(0);

  const refreshSaved = useCallback(async () => {
    try {
      setSaved(((await (await fetch('/api/notes')).json()) as string[]).length);
    } catch {
      // Offline: keep the last count.
    }
  }, []);
  useEffect(() => {
    if (pending === 0) void refreshSaved();
  }, [pending, refreshSaved]);

  const addNote = () => {
    const note: Note = { text: new Date().toISOString() };
    void list.create(crypto.randomUUID(), note);
  };
  const toggleTheme = () =>
    void designSystem.commands.setAppearance({ colorScheme: theme === 'dark' ? 'light' : 'dark' });
  const toggleLanguage = () => void settings.commands.set('locale', locale === 'fr' ? 'en' : 'fr');

  return (
    <>
      <h1 data-test="title">{t('title', { name: '{{name}}' })}</h1>
      <section className="panel">
        <p data-test="status" data-value={state.status}>
          {t('status', { status: state.status })}
        </p>
        <p data-test="online" className={state.online ? '' : 'offline'}>
          {t('online', { online: String(state.online) })}
        </p>
        <p data-test="tabs">{t('tabs', { n: state.tabs })}</p>
        <p data-test="pending" data-value={pending}>
          {t('pending', { n: pending })}
        </p>
        <p data-test="saved" data-value={saved}>
          {t('saved', { n: saved })}
        </p>
      </section>
      <div className="actions">
        <button data-test="add-note" onClick={addNote}>
          {t('addNote')}
        </button>
        <button data-test="theme" onClick={toggleTheme}>
          {t('theme', { theme: String(theme) })}
        </button>
        <button data-test="language" onClick={toggleLanguage}>
          {t('language')}
        </button>
      </div>
    </>
  );
}
