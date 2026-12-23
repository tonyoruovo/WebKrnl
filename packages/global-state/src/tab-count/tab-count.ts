/**
 * @fileoverview
 * @summary The tab count: how many tabs of this origin have the platform open and shown.
 * @description
 * Implements docs/ARCHITECTURE.md §21.5. Each tab holds the Web Lock
 * `platform:tab:<tabId>` while its page is shown, and the count is the
 * number of these locks. The browser releases the lock of a tab that closes
 * or crashes, so the count never keeps a dead tab. A tab whose lock changes
 * tells the others on a `BroadcastChannel`, and they count again.
 *
 * ```text
 *   start, pageshow   --> take the lock 'platform:tab:<id>' --> post 'changed'
 *   pagehide          --> release it (a page in the back-forward cache does not count) --> post 'changed'
 *   'changed', visible again, every intervalMs while visible --> navigator.locks.query() --> count
 *
 *   without Web Locks: 'hello' / 'here' / 'bye' on the channel (a crashed tab stays counted)
 *   without both: 1
 *   ```
 *
 * @example
 * On its own
 * ```ts
 * const counter = createTabCounter('tab_1');
 * counter.count.subscribe(() => (badge.textContent = String(counter.count.getSnapshot())));
 * ```
 *
 * @author MathAid
 */

import { createStore, every } from '@webkrnl/core';

import {
  DEFAULT_TAB_COUNT_INTERVAL_MS,
  LOCK_PREFIX,
  TAB_COUNT_CHANNEL,
  DOM_EVENT,
} from '../global-state.const';
import {
  defaultTabLocks,
  defaultTabPage,
  isDocumentVisible,
  later,
  openChannel,
} from '../global-state.io';
import type { ITabCountOptions, ITabCounter, TMessage } from '../global-state.types';

/**
 * @summary Starts counting the tabs of this origin.
 *
 * @example
 * Example 1: A badge
 * ```ts
 * const counter = createTabCounter(tabId);
 * counter.count.subscribe(() => (badge.textContent = `${counter.count.getSnapshot()} tabs`));
 * ```
 *
 * @example
 * Example 2: Stopping
 * ```ts
 * counter.close();
 * ```
 *
 * @param {string} tabId The id of this tab (unique among open tabs).
 * @param {ITabCountOptions} [options] Replacements of the browser APIs.
 * @returns {ITabCounter} The counter.
 *
 * @public
 */
export function createTabCounter(tabId: string, options: ITabCountOptions = {}): ITabCounter {
  const locks = options.locks !== undefined ? options.locks : defaultTabLocks();
  const channel = (options.channel ?? (() => openChannel(TAB_COUNT_CHANNEL)))();
  const page = options.page !== undefined ? options.page : defaultTabPage();
  const visible = options.visible ?? isDocumentVisible;
  const count = createStore(1);
  const set = (n: number) => {
    if (!closed && count.view.getSnapshot() !== n) count.set(n);
  };
  const post = (message: TMessage) => {
    try {
      channel?.postMessage(message);
    } catch {
      // A closed channel: nothing to tell.
    }
  };

  let closed = false;
  let shown = false;
  let release: (() => void) | null = null;
  const peers = new Set<string>(); // without Web Locks

  /** Counts the locks of the tabs. */
  const recount = async () => {
    if (!locks || closed) return;
    try {
      const { held = [] } = await locks.query();
      const names = new Set(held.map((l) => l.name ?? '').filter((n) => n.startsWith(LOCK_PREFIX)));
      set(Math.max(names.size, shown ? 1 : 0));
    } catch {
      // The query failed: keep the last count.
    }
  };

  const show = () => {
    if (closed || shown) return;
    shown = true;
    if (locks) {
      void locks
        .request(LOCK_PREFIX + tabId, () => {
          // The lock is held until `release` runs.
          const held = new Promise<void>((resolve) => (release = resolve));
          void recount().then(() => post({ type: 'changed' }));
          return held;
        })
        .catch(() => {});
    } else {
      set(peers.size + 1);
      post({ type: 'hello', id: tabId });
    }
  };

  const hide = () => {
    if (!shown) return;
    shown = false;
    if (locks) {
      const done = release;
      release = null;
      done?.();
      // The release is asynchronous: count after it.
      void Promise.resolve().then(() => post({ type: 'changed' }));
    } else {
      post({ type: 'bye', id: tabId });
    }
  };

  const onMessage = (event: MessageEvent) => {
    const message = event.data as TMessage;
    if (!message || typeof message !== 'object') return;
    if (message.type === 'changed') return void recount();
    if (locks || message.id === tabId) return;
    if (message.type === 'hello') {
      peers.add(message.id);
      if (shown) post({ type: 'here', id: tabId });
    } else if (message.type === 'here') {
      peers.add(message.id);
    } else if (message.type === 'bye') {
      peers.delete(message.id);
    }
    set(peers.size + (shown ? 1 : 0));
  };
  channel?.addEventListener(DOM_EVENT.MESSAGE, onMessage);

  const onVisibility = () => {
    if (visible()) void recount();
  };
  page?.addEventListener(DOM_EVENT.PAGEHIDE, hide);
  page?.addEventListener(DOM_EVENT.PAGESHOW, show);
  page?.addEventListener(DOM_EVENT.VISIBILITYCHANGE, onVisibility);
  const stopTimer = locks
    ? every(
        options.intervalMs ?? DEFAULT_TAB_COUNT_INTERVAL_MS,
        () => {
          if (visible()) void recount();
        },
        { unref: true },
      )
    : undefined;

  show();

  return {
    count: count.view,
    close() {
      if (closed) return;
      hide();
      closed = true;
      stopTimer?.();
      page?.removeEventListener(DOM_EVENT.PAGEHIDE, hide);
      page?.removeEventListener(DOM_EVENT.PAGESHOW, show);
      page?.removeEventListener(DOM_EVENT.VISIBILITYCHANGE, onVisibility);
      channel?.removeEventListener(DOM_EVENT.MESSAGE, onMessage);
      // Let the last message leave before the channel closes.
      later(() => channel?.close());
    },
  };
}
