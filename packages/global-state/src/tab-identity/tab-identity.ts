/**
 * @fileoverview
 * @summary Tab identity: an id that survives reloads and is unique for duplicated tabs.
 * @description
 * The id is kept in `sessionStorage`, so a reload keeps it. Duplicating a tab
 * copies `sessionStorage` too, so a stored id alone could be shared by two
 * tabs. Each identity holds the Web Lock `platform:tab-id:<id>`. When the
 * lock of a stored id is free, no live tab has the id, and
 * {@linkcode resolveTabIdentity} keeps it at once (CC-36). When the lock is
 * held, or without Web Locks, it asks the other tabs over a
 * `BroadcastChannel`, and mints a new id if a live tab answers.
 *
 * ```text
 *   new tab:        no stored id ----------------------------------------> mint, store
 *   reload:         stored id --> lock free -----------------------------> keep
 *   duplicated tab: stored id --> lock held --> probe --> 'taken' reply -> mint, store
 *   reload, early:  stored id --> lock held --> probe --> no answer -----> keep
 *   no Web Locks:   stored id --> probe --> as above
 *   every tab:      holds its lock while shown, answers probes for its own id with 'taken'
 *   ```
 *
 * "Reload, early" is a reload where the old page has not released its lock yet.
 *
 * @example
 * Resolving this tab's id
 * ```ts
 * import { resolveTabIdentity } from '@webkrnl/global-state';
 *
 * const identity = await resolveTabIdentity();
 * console.log(identity.id); // 'tab_...'
 * // on shutdown:
 * identity.close();
 * ```
 *
 * @example
 * Two "tabs" in a test, sharing copied storage
 * ```ts
 * const storage = new Map<string, string>();
 * const store = { getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v) };
 * const first = await resolveTabIdentity({ storage: store });
 * const duplicate = await resolveTabIdentity({ storage: store }); // gets a different id
 * ```
 *
 * @author MathAid
 */

import { after } from '@webkrnl/core';

import {
  STORAGE_KEY,
  TAB_IDENTITY_CHANNEL,
  TAB_ID_LOCK_PREFIX,
  DOM_EVENT,
} from '../global-state.const';
import {
  defaultSessionStorage,
  defaultTabLocks,
  defaultTabPage,
  openChannel,
} from '../global-state.io';
import type {
  TTabIdStorage,
  ITabIdentityOptions,
  ITabIdentity,
  ITabLocks,
  ITabPage,
  TProbeMessage,
} from '../global-state.types';

/**
 * @summary An in-memory {@linkcode TTabIdStorage}, where `sessionStorage` does not exist.
 * @internal
 */
function memoryStorage(): TTabIdStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
  };
}

/**
 * @summary Tells whether a live tab holds a lock.
 * @param {ITabLocks} locks The Web Locks.
 * @param {string} name The name of the lock.
 * @returns {Promise<boolean>} `true` when the lock is held, also when the query fails.
 * @internal
 */
async function isHeld(locks: ITabLocks, name: string): Promise<boolean> {
  try {
    const { held = [] } = await locks.query();
    return held.some((lock) => lock.name === name);
  } catch {
    return true;
  }
}

/**
 * @summary Holds the lock of the id while the page is shown.
 * @description It releases the lock in `pagehide`, so the page can enter the
 * back-forward cache, and takes it again in `pageshow`. A request that the
 * browser grants after a release, or after a change of the id, ends at once.
 * @param {ITabLocks} locks The Web Locks.
 * @param {ITabPage | null} page The page events, or `null`.
 * @param {() => string} name The name of the lock of the current id.
 * @returns {{ take(): void; close(): void }} `take` holds the lock of the current id. `close` releases it.
 * @internal
 */
function holdLock(locks: ITabLocks, page: ITabPage | null, name: () => string) {
  let generation = 0;
  let wanted = false;
  let closed = false;
  let release: (() => void) | null = null;
  const drop = () => {
    generation++;
    wanted = false;
    release?.();
    release = null;
  };
  const take = () => {
    if (closed) return;
    drop();
    wanted = true;
    const mine = generation;
    void locks
      .request(name(), () =>
        mine === generation
          ? new Promise<void>((resolve) => (release = resolve))
          : Promise.resolve(),
      )
      .catch(() => {});
  };
  const onShow = () => {
    if (!wanted) take();
  };
  page?.addEventListener(DOM_EVENT.PAGEHIDE, drop);
  page?.addEventListener(DOM_EVENT.PAGESHOW, onShow);
  return {
    take,
    close() {
      closed = true;
      drop();
      page?.removeEventListener(DOM_EVENT.PAGEHIDE, drop);
      page?.removeEventListener(DOM_EVENT.PAGESHOW, onShow);
    },
  };
}

/**
 * @summary Resolves this tab's identity, minting a new id for a new or duplicated tab.
 *
 * @description
 * Reads the stored id, or mints one if there is none. With Web Locks, a
 * stored id whose lock is free is kept at once. Otherwise it probes the
 * other tabs for the id, waits up to `probeTimeoutMs` for a reply, and mints
 * a new id if a live tab answers that the id is taken. The returned identity
 * then holds the lock of its id and answers probes for it until `close` is
 * called.
 *
 * @example
 * Example 1: In Global State
 * ```ts
 * const identity = await resolveTabIdentity();
 * ctx.state.update((s) => void (s.tabId = identity.id));
 * ```
 *
 * @example
 * Example 2: With fixed ids in a test
 * ```ts
 * let n = 0;
 * const identity = await resolveTabIdentity({ ids: () => `tab_${++n}` });
 * ```
 *
 * @param {ITabIdentityOptions} [options] Storage, channel, probe timeout, id source, locks and page events.
 * @returns {Promise<ITabIdentity>} The identity.
 *
 * @public
 */
export async function resolveTabIdentity(options: ITabIdentityOptions = {}): Promise<ITabIdentity> {
  const storage = options.storage ?? defaultSessionStorage() ?? memoryStorage();
  const ids = options.ids ?? (() => `tab_${crypto.randomUUID()}`);
  const locks = options.locks !== undefined ? options.locks : defaultTabLocks();
  const channel =
    options.channel?.() ??
    (options.channel === undefined ? openChannel(TAB_IDENTITY_CHANNEL) : null);

  let id = storage.getItem(STORAGE_KEY) ?? '';
  const minted = id === '';
  if (minted) {
    id = ids();
    storage.setItem(STORAGE_KEY, id);
  }
  const lock = locks
    ? holdLock(
        locks,
        options.page !== undefined ? options.page : defaultTabPage(),
        () => TAB_ID_LOCK_PREFIX + id,
      )
    : null;
  if (!channel) {
    lock?.take();
    return {
      get id() {
        return id;
      },
      close: () => lock?.close(),
    };
  }

  const nonce = crypto.randomUUID();
  let onTaken: (() => void) | null = null;
  const onMessage = (event: MessageEvent) => {
    const message = event.data as TProbeMessage | undefined;
    if (!message || message.id !== id) return;
    // Answer other tabs' probes (not our own); accept replies addressed to our probe.
    if (message.type === 'probe' && message.nonce !== nonce) {
      channel.postMessage({ type: 'taken', id, nonce: message.nonce } satisfies TProbeMessage);
    } else if (message.type === 'taken' && message.nonce === nonce) {
      onTaken?.();
    }
  };
  channel.addEventListener(DOM_EVENT.MESSAGE, onMessage);

  /** Asks the other tabs for the id. Resolves `true` at the first `taken` reply, `false` after the timeout. */
  const probe = () =>
    new Promise<boolean>((resolve) => {
      const cancel = after(options.probeTimeoutMs ?? 100, () => {
        onTaken = null;
        resolve(false);
      });
      onTaken = () => {
        cancel();
        onTaken = null;
        resolve(true);
      };
      channel.postMessage({ type: 'probe', id, nonce } satisfies TProbeMessage);
    });

  // A stored id may belong to the tab this one was duplicated from. A free lock tells
  // at once that no live tab has it; a held lock can also be a page that reloads.
  if (!minted && (!locks || (await isHeld(locks, TAB_ID_LOCK_PREFIX + id))) && (await probe())) {
    id = ids();
    storage.setItem(STORAGE_KEY, id);
  }
  lock?.take();

  return {
    get id() {
      return id;
    },
    close() {
      lock?.close();
      channel.removeEventListener(DOM_EVENT.MESSAGE, onMessage);
      channel.close();
    },
  };
}
