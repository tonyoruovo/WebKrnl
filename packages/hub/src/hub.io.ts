/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/hub`: the cookie of the Window scope, the iframe link, the channel link, timers and the IndexedDB factory of the page.
 * @description
 * Every effect outside the process is in this file (conventions, C-09): `document.cookie`,
 * the hidden hub iframe and its `postMessage` link, `BroadcastChannel`, and the timers of
 * the client. A function that starts something returns the function that stops it.
 * @author MathAid
 */

import { DEFAULT_CHANNEL, HUB_CODES, HUB_TAG, WINDOW_COOKIE } from './hub.const';
import { HubUnavailableError } from './hub.error';
import { isHubMessage, isWindowBroadcast } from './hub.schema';
import type {
  IChannelLinkOptions,
  ICookieJar,
  IHubLink,
  IIframeLinkOptions,
  IWindowCookie,
  THubPartition,
} from './hub.types';

/**
 * @summary The browser's cookie jar (`document.cookie`).
 *
 * @example
 * Example 1: The client's default
 * ```ts
 * createWindowClient({ hubUrl, cookies: documentCookies() });
 * ```
 *
 * @example
 * Example 2: Reading it
 * ```ts
 * documentCookies().read();
 * ```
 *
 * @returns {ICookieJar} A jar over `document.cookie`.
 *
 * @public
 */
export function documentCookies(): ICookieJar {
  return {
    read: () => document.cookie,
    write: (cookie) => void (document.cookie = cookie),
  };
}

/**
 * @summary Reads the window cookie, or `null` when it is absent or malformed.
 *
 * @example
 * Example 1: Before any tab connected
 * ```ts
 * readWindowCookie(jar); // null
 * ```
 *
 * @example
 * Example 2: The hub state
 * ```ts
 * readWindowCookie(jar)?.hub === 'shared';
 * ```
 *
 * @param {ICookieJar} jar The cookies.
 * @returns {IWindowCookie | null} Its content.
 *
 * @public
 */
export function readWindowCookie(jar: ICookieJar): IWindowCookie | null {
  const entry = jar
    .read()
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${WINDOW_COOKIE}=`));
  if (!entry) return null;
  const [windowId, partitionId, origin, code] = entry.slice(WINDOW_COOKIE.length + 1).split('.');
  const hub = (Object.keys(HUB_CODES) as THubPartition[]).find((h) => HUB_CODES[h] === code);
  if (!windowId || !partitionId || !origin || !hub) return null;
  return { windowId, partitionId, origin: decodeURIComponent(origin), hub };
}

/**
 * @summary Writes the window cookie: a session cookie for the apex domain.
 *
 * @example
 * Example 1: On https
 * ```ts
 * writeWindowCookie(jar, state, 'example.com');
 * // __platform_window=w1.p1.https%3A%2F%2Fa.example.com.u; Domain=example.com; Path=/; SameSite=Lax; Secure
 * ```
 *
 * @example
 * Example 2: On a local http host, without Secure
 * ```ts
 * writeWindowCookie(jar, state, 'localhost', false);
 * ```
 *
 * @param {ICookieJar} jar The cookies.
 * @param {IWindowCookie} value The content.
 * @param {string} domain The apex domain.
 * @param {boolean} [secure=true] Add `Secure` (https only).
 *
 * @public
 */
export function writeWindowCookie(
  jar: ICookieJar,
  value: IWindowCookie,
  domain: string,
  secure = true,
): void {
  // '.' separates the fields, so the origin's dots are percent-encoded too.
  const origin = encodeURIComponent(value.origin).replace(/\./g, '%2E');
  const content = [value.windowId, value.partitionId, origin, HUB_CODES[value.hub]].join('.');
  jar.write(
    `${WINDOW_COOKIE}=${content}; Domain=${domain}; Path=/; SameSite=Lax${secure ? '; Secure' : ''}`,
  );
}

/**
 * @summary Records one tab's connection to a hub and returns the updated cookie (see the table above).
 *
 * @example
 * Example 1: Chrome, a second subdomain
 * ```ts
 * recordConnection(jar, { partitionId: 'p1', origin: 'https://b.example.com', domain: 'example.com' }).hub; // 'shared'
 * ```
 *
 * @example
 * Example 2: Safari, a second subdomain
 * ```ts
 * recordConnection(jar, { partitionId: 'p2', origin: 'https://b.example.com', domain: 'example.com' }).hub; // 'partitioned'
 * ```
 *
 * @param {ICookieJar} jar The cookies.
 * @param {object} connection This tab's hub `partitionId`, its `origin`, the apex `domain`, and `secure` (default `true`).
 * @returns {IWindowCookie} The cookie after this connection.
 *
 * @public
 */
export function recordConnection(
  jar: ICookieJar,
  connection: {
    readonly partitionId: string;
    readonly origin: string;
    readonly domain: string;
    readonly secure?: boolean;
    readonly newId?: () => string;
  },
): IWindowCookie {
  const current = readWindowCookie(jar);
  let next: IWindowCookie;
  if (!current) {
    next = {
      windowId: (connection.newId ?? (() => crypto.randomUUID()))(),
      partitionId: connection.partitionId,
      origin: connection.origin,
      hub: 'unknown',
    };
  } else if (current.hub === 'partitioned') {
    return current;
  } else if (current.partitionId !== connection.partitionId) {
    next = { ...current, hub: 'partitioned' };
  } else if (current.origin !== connection.origin) {
    next = { ...current, hub: 'shared' };
  } else {
    return current;
  }
  writeWindowCookie(jar, next, connection.domain, connection.secure ?? true);
  return next;
}

/**
 * @summary A link that frames the hub page and talks to it over `postMessage`.
 *
 * @description
 * Adds a hidden iframe, says `hello` until the hub answers `welcome` (or
 * `timeoutMs` passes), and accepts messages only from that iframe and the
 * hub's origin.
 *
 * @example
 * Example 1: Opening it
 * ```ts
 * const link = iframeLink({ hubUrl });
 * await link.open((envelope) => deliver(envelope));
 * ```
 *
 * @example
 * Example 2: Removing the iframe
 * ```ts
 * link.close();
 * ```
 *
 * @param {IIframeLinkOptions} options The hub URL, timeout and globals.
 * @returns {IHubLink} The link.
 *
 * @public
 */
export function iframeLink(options: IIframeLinkOptions): IHubLink {
  const doc = options.document ?? document;
  const win = options.window ?? window;
  const timeoutMs = options.timeoutMs ?? 5000;
  const hubOrigin = new URL(options.hubUrl).origin;
  let iframe: HTMLIFrameElement | null = null;
  let listener: ((event: MessageEvent) => void) | null = null;
  const pongs: (() => void)[] = [];

  const post = (message: Record<string, unknown>) =>
    iframe?.contentWindow?.postMessage({ [HUB_TAG]: 1, ...message }, hubOrigin);

  const close = () => {
    if (listener) win.removeEventListener('message', listener);
    listener = null;
    iframe?.remove();
    iframe = null;
  };

  return {
    open(onEnvelope) {
      close();
      return new Promise((resolve, reject) => {
        const frame = doc.createElement('iframe');
        iframe = frame;
        let hello: ReturnType<typeof setInterval> | undefined;
        const timer = setTimeout(() => {
          clearInterval(hello);
          close();
          reject(new HubUnavailableError(`The hub at ${options.hubUrl} did not answer.`));
        }, timeoutMs);

        listener = (event: MessageEvent) => {
          if (event.source !== frame.contentWindow || event.origin !== hubOrigin) return;
          const message = event.data as unknown;
          if (!isHubMessage(message)) return;
          if (message.type === 'welcome') {
            clearTimeout(timer);
            clearInterval(hello);
            resolve({ partitionId: message.partitionId });
          } else if (message.type === 'envelope') {
            onEnvelope(message.envelope);
          } else if (message.type === 'pong') {
            pongs.splice(0).forEach((pong) => pong());
          }
        };
        win.addEventListener('message', listener);

        frame.src = options.hubUrl;
        frame.title = 'Platform hub';
        frame.hidden = true;
        frame.setAttribute('aria-hidden', 'true');
        frame.style.display = 'none';
        // Say hello on load, and again until the hub answers (its script may start late).
        frame.addEventListener('load', () => {
          post({ type: 'hello' });
          hello = setInterval(() => post({ type: 'hello' }), 500);
        });
        (doc.body ?? doc.documentElement).append(frame);
      });
    },
    publish(envelope) {
      post({ type: 'publish', envelope });
    },
    ping() {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new HubUnavailableError('The hub stopped answering.')),
          timeoutMs,
        );
        pongs.push(() => {
          clearTimeout(timer);
          resolve();
        });
        post({ type: 'ping' });
      });
    },
    close,
  };
}

/**
 * @summary A link that joins the Window `BroadcastChannel` on this tab's own origin.
 *
 * @example
 * Example 1: Opening it
 * ```ts
 * await channelLink().open(deliver);
 * ```
 *
 * @example
 * Example 2: Publishing
 * ```ts
 * link.publish(envelope);
 * ```
 *
 * @param {IChannelLinkOptions} [options] Channel name and partition id reader.
 * @returns {IHubLink} The link.
 *
 * @public
 */
export function channelLink(options: IChannelLinkOptions = {}): IHubLink {
  let channel: BroadcastChannel | null = null;
  return {
    async open(onEnvelope) {
      channel?.close();
      channel = new BroadcastChannel(options.channel ?? DEFAULT_CHANNEL);
      channel.onmessage = (event: MessageEvent) => {
        if (isWindowBroadcast(event.data)) onEnvelope(event.data);
      };
      return { partitionId: options.partition ? await options.partition() : null };
    },
    publish(envelope) {
      channel?.postMessage(envelope);
    },
    close() {
      channel?.close();
      channel = null;
    },
  };
}

/**
 * @summary Calls a function once after a delay.
 * @param {number} ms The delay, in milliseconds.
 * @param {() => void} run The function.
 * @returns {() => void} Cancels the call.
 * @internal
 */
export function after(ms: number, run: () => void): () => void {
  const timer = setTimeout(run, ms);
  return () => clearTimeout(timer);
}

/**
 * @summary Calls a function at a fixed interval.
 * @param {number} ms The interval, in milliseconds.
 * @param {() => void} tick The function.
 * @returns {() => void} Stops the interval.
 * @internal
 */
export function every(ms: number, tick: () => void): () => void {
  const timer = setInterval(tick, ms);
  return () => clearInterval(timer);
}

/**
 * @summary The origin of the current page.
 * @returns {string} `location.origin`.
 * @internal
 */
export function pageOrigin(): string {
  return location.origin;
}

/**
 * @summary The IndexedDB factory of the page.
 * @returns {IDBFactory} `indexedDB`.
 * @internal
 */
export function defaultIndexedDB(): IDBFactory {
  return indexedDB;
}
