/**
 * @fileoverview
 * @summary Observable views: the external-store contract every framework can bind to.
 * @description
 * Implements docs/ARCHITECTURE.md §6.1. A view exposes an immutable snapshot
 * whose identity is stable while the value is unchanged, and notifies
 * subscribers once per task after a burst of changes.
 *
 * ```text
 *   owner                         consumers (React, Vue, Svelte, plain JS)
 *   store.set(a)  \
 *   store.set(b)   >-- one flush -->  listener()  -->  view.getSnapshot() === b
 *   store.set(c)  /                   (per task)       same object until it changes
 *   ```
 *
 * This shape is exactly what React's `useSyncExternalStore` expects, and Vue
 * or Svelte can wrap it in a `shallowRef` or a readable store, so the core
 * needs no framework adapter to be observed.
 *
 * @example
 * Owning a store and handing out its view
 * ```ts
 * import { createStore } from '@webkrnl/core';
 *
 * const online = createStore({ online: navigator.onLine });
 * addEventListener('online', () => online.set({ online: true }));
 * addEventListener('offline', () => online.set({ online: false }));
 * export const onlineView = online.view;
 * ```
 *
 * @example
 * Deriving a narrower view
 * ```ts
 * import { deriveView } from '@webkrnl/core';
 *
 * const isOnline = deriveView(onlineView, (s) => s.online);
 * isOnline.subscribe(() => console.log('online:', isOnline.getSnapshot()));
 * ```
 *
 * @see {@link https://react.dev/reference/react/useSyncExternalStore React useSyncExternalStore}
 * @author MathAid
 */
