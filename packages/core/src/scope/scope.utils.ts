import type { IPacketEnvelope } from '../packet/packet.types';
import { DOM_EVENT } from '../shared/shared.const';

import { WIRE_PROTOCOL_VERSION } from './scope.const';
import { WireProtocolError } from './scope.error';
import { WireEnvelopeSchema } from './scope.schema';
import type { IMemoryRouteSource, IRouteSource, IRouteWindow } from './scope.types';

/**
 * @summary Creates a {@linkcode IMemoryRouteSource}.
 *
 * @example
 * Example 1: Starting at the root
 * ```ts
 * const route = createMemoryRouteSource();
 * route.current(); // '/'
 * ```
 *
 * @example
 * Example 2: Starting on a deep link
 * ```ts
 * const route = createMemoryRouteSource('/orders/42');
 * ```
 *
 * @param {string} [initial='/'] The starting path.
 * @returns {IMemoryRouteSource} The route source.
 *
 * @public
 */
export function createMemoryRouteSource(initial: string = '/'): IMemoryRouteSource {
  let path = initial;
  const listeners = new Set<(path: string) => void>();
  return {
    current: () => path,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    navigate(next) {
      if (next === path) return;
      path = next;
      for (const listener of [...listeners]) listener(path);
    },
  };
}

/**
 * @summary Creates a {@linkcode IRouteSource} for the browser.
 *
 * @description
 * Uses the Navigation API (`navigatesuccess`) when present. Otherwise it
 * listens to `popstate` and wraps `history.pushState` and `replaceState`,
 * which do not fire events. Listening starts with the first subscriber and
 * stops (restoring `history`) when the last one leaves.
 *
 * @example
 * Example 1: In an app
 * ```ts
 * const route = createBrowserRouteSource();
 * route.subscribe((path) => console.log(path));
 * history.pushState(null, '', '/settings'); // logs '/settings'
 * ```
 *
 * @example
 * Example 2: In a test, with a fake window
 * ```ts
 * const route = createBrowserRouteSource(fakeWindow);
 * ```
 *
 * @param {IRouteWindow} [win=globalThis] The window to read.
 * @returns {IRouteSource} The route source.
 *
 * @public
 */
export function createBrowserRouteSource(
  win: IRouteWindow = globalThis as unknown as IRouteWindow,
): IRouteSource {
  const listeners = new Set<(path: string) => void>();
  let last = win.location.pathname;
  let detach: (() => void) | null = null;

  const check = () => {
    const path = win.location.pathname;
    if (path === last) return;
    last = path;
    for (const listener of [...listeners]) listener(path);
  };

  const attach = (): (() => void) => {
    if (win.navigation) {
      const navigation = win.navigation;
      navigation.addEventListener(DOM_EVENT.NAVIGATESUCCESS, check);
      return () => navigation.removeEventListener(DOM_EVENT.NAVIGATESUCCESS, check);
    }
    const history = win.history;
    const { pushState, replaceState } = history;
    history.pushState = function (this: History, ...args: Parameters<History['pushState']>) {
      pushState.apply(this, args);
      check();
    };
    history.replaceState = function (this: History, ...args: Parameters<History['replaceState']>) {
      replaceState.apply(this, args);
      check();
    };
    win.addEventListener(DOM_EVENT.POPSTATE, check);
    return () => {
      history.pushState = pushState;
      history.replaceState = replaceState;
      win.removeEventListener(DOM_EVENT.POPSTATE, check);
    };
  };

  return {
    current: () => win.location.pathname,
    subscribe(listener) {
      if (listeners.size === 0) {
        last = win.location.pathname;
        detach = attach();
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && detach) {
          detach();
          detach = null;
        }
      };
    },
  };
}

/**
 * @summary Serializes an envelope for the wire.
 *
 * @description
 * Adds `v: 1`, validates the result against {@linkcode WireEnvelopeSchema}
 * and returns it as JSON text. Validating before sending keeps malformed
 * envelopes from ever reaching a server.
 *
 * @example
 * Example 1: Over a WebSocket
 * ```ts
 * socket.send(encodeWire(envelope));
 * ```
 *
 * @example
 * Example 2: Over HTTP
 * ```ts
 * await fetch('/global', { method: 'POST', body: encodeWire(envelope), headers: { 'content-type': 'application/json' } });
 * ```
 *
 * @param {IPacketEnvelope} envelope The envelope. Its payload must be JSON-serializable.
 * @returns {string} The JSON text.
 * @throws {WireProtocolError} When the result would not be a valid wire envelope.
 *
 * @public
 */
export function encodeWire(envelope: IPacketEnvelope): string {
  const wire = { v: WIRE_PROTOCOL_VERSION, ...envelope };
  const result = WireEnvelopeSchema.safeParse(wire);
  if (!result.success) {
    throw new WireProtocolError('Envelope is not a valid wire envelope.', result.error.issues);
  }
  return JSON.stringify(wire);
}

/**
 * @summary Parses and validates a wire envelope.
 *
 * @description
 * Accepts JSON text or an already-parsed value, checks the version first (so
 * a newer protocol fails with a clear message), validates the rest, and
 * returns the envelope without the `v` field.
 *
 * @example
 * Example 1: From a WebSocket message
 * ```ts
 * socket.addEventListener('message', ({ data }) => deliver(decodeWire(data)));
 * ```
 *
 * @example
 * Example 2: From a parsed HTTP body
 * ```ts
 * const envelope = decodeWire(await response.json());
 * ```
 *
 * @param {string | unknown} input JSON text, or an already-parsed value.
 * @returns {IPacketEnvelope} The envelope, without the version field.
 * @throws {WireProtocolError} On invalid JSON, an unsupported version, or a schema violation.
 *
 * @public
 */
export function decodeWire(input: string | unknown): IPacketEnvelope {
  let value: unknown = input;
  if (typeof input === 'string') {
    try {
      value = JSON.parse(input);
    } catch {
      throw new WireProtocolError('Wire envelope is not valid JSON.');
    }
  }
  const version = (value as { v?: unknown } | null)?.v;
  if (version !== WIRE_PROTOCOL_VERSION) {
    throw new WireProtocolError(`Unsupported wire protocol version: ${String(version)}.`);
  }
  const result = WireEnvelopeSchema.safeParse(value);
  if (!result.success) {
    throw new WireProtocolError('Invalid wire envelope.', result.error.issues);
  }
  const { v: _version, ...envelope } = result.data;
  return envelope as IPacketEnvelope;
}
