<script lang="ts">
  import { translator, unitStore } from '@webkrnl/svelte';

  import Panel from './Panel.svelte';

  const t = translator();
  // Each store holds the control of a unit, or `undefined` until the unit runs.
  const device = unitStore('state/device');
  const sync = unitStore('state/sync');
  const settings = unitStore('state/settings');
  const translation = unitStore('branding/translation');
  const designSystem = unitStore('branding/design-system');
</script>

{#if $device && $sync && $settings && $translation && $designSystem}
  <Panel
    device={$device}
    sync={$sync}
    settings={$settings}
    translation={$translation}
    designSystem={$designSystem}
  />
{:else}
  <p data-test="status">{$t('status', { status: 'BOOTING' })}</p>
{/if}
