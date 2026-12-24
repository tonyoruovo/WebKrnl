<script lang="ts">
  import type { IPlatformControls } from '@webkrnl/platform';
  import { getPlatform, translator, viewStore } from '@webkrnl/svelte';

  import { notes } from './platform';

  interface Props {
    device: IPlatformControls['state/device'];
    sync: IPlatformControls['state/sync'];
    settings: IPlatformControls['state/settings'];
    translation: IPlatformControls['branding/translation'];
    designSystem: IPlatformControls['branding/design-system'];
  }
  const { device, sync, settings, translation, designSystem }: Props = $props();

  const t = translator();
  // A unit that restarts has a new control, so each store follows the props.
  const status = $derived(viewStore(device.views.state));
  const outbox = $derived(viewStore(sync.views.state));
  const theme = $derived(viewStore(designSystem.views.theme));
  const language = $derived(viewStore(translation.views.state));
  const list = notes(getPlatform());
  const pending = $derived($outbox.pending ?? 0);
  let saved = $state(0);

  async function refreshSaved() {
    try {
      saved = ((await (await fetch('/api/notes')).json()) as string[]).length;
    } catch {
      // Offline: keep the last count.
    }
  }
  $effect(() => {
    if (pending === 0) void refreshSaved();
  });

  const addNote = () => void list.create(crypto.randomUUID(), { text: new Date().toISOString() });
  const toggleTheme = () =>
    void designSystem.commands.setAppearance({
      colorScheme: $theme.colorScheme === 'dark' ? 'light' : 'dark',
    });
  const toggleLanguage = () =>
    void settings.commands.set('locale', $language.locale === 'fr' ? 'en' : 'fr');
</script>

<h1 data-test="title">{$t('title', { name: '{{name}}' })}</h1>
<section class="panel">
  <p data-test="status" data-value={$status.status}>{$t('status', { status: $status.status })}</p>
  <p data-test="online" class={$status.online ? '' : 'offline'}>
    {$t('online', { online: String($status.online) })}
  </p>
  <p data-test="tabs">{$t('tabs', { n: $status.tabs })}</p>
  <p data-test="pending" data-value={pending}>{$t('pending', { n: pending })}</p>
  <p data-test="saved" data-value={saved}>{$t('saved', { n: saved })}</p>
</section>
<div class="actions">
  <button data-test="add-note" onclick={addNote}>{$t('addNote')}</button>
  <button data-test="theme" onclick={toggleTheme}>
    {$t('theme', { theme: String($theme.colorScheme) })}
  </button>
  <button data-test="language" onclick={toggleLanguage}>{$t('language')}</button>
</div>
