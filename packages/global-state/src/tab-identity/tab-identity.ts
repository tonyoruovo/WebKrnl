/**
 * @fileoverview
 * @summary Tab identity: an id that survives reloads and is unique for duplicated tabs.
 * @description
 * The id is kept in `sessionStorage`, so a reload keeps it. Duplicating a tab
 * copies `sessionStorage` too, so a stored id alone could be shared by two
 * tabs. {@linkcode resolveTabIdentity} therefore asks the other tabs over a
 * `BroadcastChannel` whether the id is taken, and mints a new one if a live
 * tab answers.
 *
 * ```text
 *   new tab:        no stored id ----------------------------> mint, store
 *   reload:         stored id --> probe --> no answer -------> keep
 *   duplicated tab: stored id --> probe --> 'taken' reply ---> mint, store
 *   every tab:      answers probes for its own id with 'taken'
 *   ```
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

import { sleep } from '@webkrnl/core';

import { STORAGE_KEY, TAB_IDENTITY_CHANNEL, DOM_EVENT } from '../global-state.const';
import { defaultSessionStorage, openChannel } from '../global-state.io';
import type {
  TTabIdStorage,
  ITabIdentityOptions,
  ITabIdentity,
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
 * @summary Resolves this tab's identity, minting a new id for a new or duplicated tab.
 *
 * @description
 * Reads the stored id (minting one if there is none), probes the other tabs
 * for it, waits `probeTimeoutMs`, and mints a new id if a live tab answers
 * that the id is taken. The returned identity then answers probes for its
 * own id until `close` is called.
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
 * @param {ITabIdentityOptions} [options] Storage, channel, probe timeout and id source.
 * @returns {Promise<ITabIdentity>} The identity.
 *
 * @public
 */
export async function resolveTabIdentity(options: ITabIdentityOptions = {}): Promise<ITabIdentity> {
  const storage = options.storage ?? defaultSessionStorage() ?? memoryStorage();
  const ids = options.ids ?? (() => `tab_${crypto.randomUUID()}`);
  const channel =
    options.channel?.() ??
    (options.channel === undefined ? openChannel(TAB_IDENTITY_CHANNEL) : null);

  let id = storage.getItem(STORAGE_KEY) ?? '';
  const minted = id === '';
  if (minted) {
    id = ids();
    storage.setItem(STORAGE_KEY, id);
  }
  if (!channel) return { id, close: () => {} };

  const nonce = crypto.randomUUID();
  let taken = false;
  const onMessage = (event: MessageEvent) => {
    const message = event.data as TProbeMessage | undefined;
    if (!message || message.id !== id) return;
    // Answer other tabs' probes (not our own); accept replies addressed to our probe.
    if (message.type === 'probe' && message.nonce !== nonce) {
      channel.postMessage({ type: 'taken', id, nonce: message.nonce } satisfies TProbeMessage);
    } else if (message.type === 'taken' && message.nonce === nonce) {
      taken = true;
    }
  };
  channel.addEventListener(DOM_EVENT.MESSAGE, onMessage);

  // A stored id may belong to the tab this one was duplicated from.
  if (!minted) {
    channel.postMessage({ type: 'probe', id, nonce } satisfies TProbeMessage);
    await sleep(options.probeTimeoutMs ?? 100);
    if (taken) {
      id = ids();
      storage.setItem(STORAGE_KEY, id);
    }
  }

  return {
    get id() {
      return id;
    },
    close() {
      channel.removeEventListener(DOM_EVENT.MESSAGE, onMessage);
      channel.close();
    },
  };
}
