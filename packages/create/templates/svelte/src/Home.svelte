<script lang="ts">
  import { translator, unitStore } from '@webkrnl/svelte';

  import Panel from './Panel.svelte';

  const t = translator();
  // Each store holds the control of a unit, or `undefined` until the unit runs.
  const globalState = unitStore('global-state');
  const sync = unitStore('sync');
  const settings = unitStore('settings');
  const translation = unitStore('translation');
  const designSystem = unitStore('design-system');
</script>

{#if $globalState && $sync && $settings && $translation && $designSystem}
  <Panel
    globalState={$globalState}
    sync={$sync}
    settings={$settings}
    translation={$translation}
    designSystem={$designSystem}
  />
{:else}
  <p data-test="status">{$t('status', { status: 'BOOTING' })}</p>
{/if}
