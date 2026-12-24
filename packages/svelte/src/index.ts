/**
 * @fileoverview
 * @module @webkrnl/svelte
 * @summary The public API of `@webkrnl/svelte`.
 * @description
 * Re-exports the Svelte adapter: the context functions, the stores, and the
 * SvelteKit route source.
 *
 * ```text
 *   @webkrnl/svelte
 *   +-- setPlatform, getPlatform      the context, the start, Page scope follows a route source
 *   +-- viewStore, unitStore, translator
 *   +-- createSvelteKitRouteSource    afterNavigate of SvelteKit
 *   +-- WEBKRNL_KEY
 *   ```
 *
 * @example
 * The root component
 * ```ts
 * import { setPlatform } from '@webkrnl/svelte';
 *
 * setPlatform(platform);
 * ```
 *
 * @example
 * A component
 * ```ts
 * import { getPlatform, translator, viewStore } from '@webkrnl/svelte';
 *
 * const t = translator();
 * const state = viewStore(getPlatform().unit('global-state')!.views.state);
 * ```
 *
 * @author MathAid
 */

export {
  WEBKRNL_KEY,
  createSvelteKitRouteSource,
  getPlatform,
  setPlatform,
  translator,
  unitStore,
  viewStore,
} from './svelte';
export type {
  IAdapterOptions,
  ISetPlatformOptions,
  ISvelteKitNavigation,
  ISvelteKitRouting,
  ITranslatorOptions,
} from './svelte.types';
export { WebKrnlNotInstalledError } from './svelte.error';
