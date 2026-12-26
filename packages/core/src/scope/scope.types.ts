import type { IPacketEnvelope } from '../packet/packet.types';

import type { RELATIONS, SCOPES, WIRE_PROTOCOL_VERSION } from './scope.const';

export type THostLocation = Pick<Location, 'pathname'> & {
  /**
   * @summary The path of the current URL, for example `/settings`.
   *
   * @inheritdoc
   */
  readonly pathname: string;
};

export type THostNavigation = Pick<Navigation, 'addEventListener' | 'removeEventListener'> & {
  /**
   * @summary Adds the `navigatesuccess` listener.
   * @param {'navigatesuccess'} type The event type.
   * @param {() => void} listener Called after each navigation completes.
   *
   * @inheritdoc
   */
  addEventListener(type: 'navigatesuccess', listener: () => void): void;
  /**
   * @summary Removes the `navigatesuccess` listener.
   * @param {'navigatesuccess'} type The event type.
   * @param {() => void} listener The listener to remove.
   *
   * @inheritdoc
   */
  removeEventListener(type: 'navigatesuccess', listener: () => void): void;
};

/**
 * @summary How far a subsystem's broadcasts reach.
 * @description
 * - `page`: one document and route.
 * - `tab`: one browser tab, across the documents it loads.
 * - `window`: every tab of the same site, across subdomains, in one browser session.
 * - `global`: every session and device, through the server.
 *
 * @public
 */
export type TScope = (typeof SCOPES)[number];

/**
 * @summary Where a receiver is, relative to the sender.
 * @description
 * - `same-page`: the same document and route.
 * - `same-tab`: the same tab, possibly another page or document.
 * - `same-site`: another tab of the same site (any subdomain), same browser session.
 * - `remote`: another session or device, reached through the server.
 *
 * Transports know the relation of the subscribers they deliver to, and use it
 * with {@linkcode reaches}.
 *
 * @public
 */
export type TRelation = (typeof RELATIONS)[number];

/**
 * @summary A source of the current path and its changes.
 *
 * @description
 * `current()` returns the path now; `subscribe(listener)` calls the listener
 * with the new path after each path change and returns an unsubscribe
 * function. Query-only and hash-only changes are not reported.
 *
 * The platform uses it to end Page-scope units when the user navigates.
 * Router adapters implement it from their router's navigation hooks.
 *
 * @example
 * Example 1: Reacting to navigations
 * ```ts
 * route.subscribe((path) => analytics.page(path));
 * ```
 *
 * @example
 * Example 2: Reading the path once
 * ```ts
 * if (route.current().startsWith('/admin')) loadAdminTools();
 * ```
 *
 * @public
 * @see {@linkcode createBrowserRouteSource}
 * @see {@linkcode createMemoryRouteSource}
 */
export interface IRouteSource {
  /**
   * @summary Returns the current path, for example `/settings/profile`.
   * @returns {string} The path.
   */
  current(): string;
  /**
   * @summary Calls `listener` with the new path after each path change.
   * @param {(path: string) => void} listener Receives the new path.
   * @returns {() => void} Removes the listener.
   */
  subscribe(listener: (path: string) => void): () => void;
}

/**
 * @summary A {@linkcode IRouteSource} driven by hand, for tests and non-browser hosts.
 *
 * @example
 * Example 1: Simulating navigation in a test
 * ```ts
 * const route = createMemoryRouteSource('/');
 * route.navigate('/settings');
 * ```
 *
 * @example
 * Example 2: Driving it from a custom router
 * ```ts
 * myRouter.on('change', (path) => route.navigate(path));
 * ```
 *
 * @public
 */
export interface IMemoryRouteSource extends IRouteSource {
  /**
   * @summary Moves to `path`, notifying subscribers when it differs from the current one.
   * @param {string} path The new path.
   */
  navigate(path: string): void;
}

/**
 * @summary The parts of `window` a browser route source uses.
 *
 * @description
 * `location.pathname`, `history.pushState` and `replaceState`, the `popstate`
 * event, and the optional Navigation API (`navigation`). Declared as an
 * interface so tests can pass a fake window.
 *
 * @example
 * Example 1: The real window satisfies it
 * ```ts
 * createBrowserRouteSource(window);
 * ```
 *
 * @example
 * Example 2: A fake window in a test
 * ```ts
 * const win: IRouteWindow = { location, history, addEventListener, removeEventListener };
 * ```
 *
 * @public
 */
export interface IRouteWindow {
  /**
   * @summary The current location of the page.
   */
  readonly location: THostLocation;
  /**
   * @summary The history methods that change the path.
   * @description The route source wraps them when the Navigation API is not available.
   */
  readonly history: Pick<History, 'pushState' | 'replaceState'>;
  /**
   * @summary Adds the `popstate` listener.
   * @param {'popstate'} type The event type.
   * @param {() => void} listener Called after the user goes back or forward.
   */
  addEventListener(type: 'popstate', listener: () => void): void;
  /**
   * @summary Removes the `popstate` listener.
   * @param {'popstate'} type The event type.
   * @param {() => void} listener The listener to remove.
   */
  removeEventListener(type: 'popstate', listener: () => void): void;
  /**
   * @summary The Navigation API, where the browser has it.
   * @description When it is present, the route source uses it instead of the History API.
   */
  readonly navigation?: THostNavigation;
}

/**
 * @summary One violation of the wire schema: where, and what is wrong.
 * @public
 */
export interface IWireIssue {
  /**
   * @summary The path to the offending value, field names and array indexes in order.
   */
  readonly path: readonly (string | number)[];
  /**
   * @summary What is wrong, in one sentence.
   */
  readonly message: string;
}

/**
 * @summary A successful {@linkcode TWireParseResult}.
 * @template T The parsed type.
 * @public
 */
export interface IWireParseSuccess<T> {
  /**
   * @summary `true`: `data` is the parsed value.
   */
  readonly success: true;
  /**
   * @summary The parsed value.
   */
  readonly data: T;
}

/**
 * @summary A failed {@linkcode TWireParseResult}.
 * @public
 */
export interface IWireParseFailure {
  /**
   * @summary `false`: `error.issues` lists what is wrong.
   */
  readonly success: false;
  /**
   * @summary The failure, with the schema violations.
   */
  readonly error: {
    /**
     * @summary The schema violations.
     */
    readonly issues: readonly IWireIssue[];
  };
}

/**
 * @summary The result of {@linkcode WireEnvelopeSchema}'s `safeParse`.
 * @template T The parsed type on success.
 * @public
 */
export type TWireParseResult<T> = IWireParseSuccess<T> | IWireParseFailure;

/**
 * @summary The version field a wire envelope adds to an {@linkcode IPacketEnvelope}.
 * @public
 */
export interface IWireVersion {
  /**
   * @summary The wire protocol version. Always {@linkcode WIRE_PROTOCOL_VERSION}.
   */
  readonly v: typeof WIRE_PROTOCOL_VERSION;
}

/**
 * @summary A version-1 wire envelope: a {@linkcode IPacketEnvelope} plus `v: 1`.
 * @public
 */
export type TWireEnvelope = IPacketEnvelope & IWireVersion;

/**
 * @summary A parser that checks a value against the wire schema, without throwing.
 * @description {@linkcode WireEnvelopeSchema} implements it. A server can give its own parser, for example a Zod schema.
 * @public
 */
export interface IWireParser<T = unknown> {
  /**
   * @summary Checks a value and returns the envelope, or the list of issues.
   * @param {T} value The value to check.
   * @returns {TWireParseResult<TWireEnvelope>} `success: true` with the envelope, or `success: false` with the issues.
   */
  safeParse(value: T): TWireParseResult<TWireEnvelope>;
}

/**
 * @summary A structural check: given a value and the path to it, returns its violations.
 * @description The wire schema and the validators of the packet types are built from such checks.
 * @internal
 */
export type TCheck = (value: unknown, path: readonly (string | number)[]) => IWireIssue[];
