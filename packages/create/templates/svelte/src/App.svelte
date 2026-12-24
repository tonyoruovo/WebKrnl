<script lang="ts">
  import { setPlatform } from '@webkrnl/svelte';

  import Home from './Home.svelte';
  import { createAppPlatform } from './platform';

  // Puts the platform in the context of the components, and starts it.
  setPlatform(createAppPlatform());
</script>

<Home />
