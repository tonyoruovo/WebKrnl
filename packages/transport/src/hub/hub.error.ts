/**
 * @fileoverview
 * @summary The errors of `@webkrnl/transport`.
 * @author MathAid
 */

/**
 * @summary Thrown when the hub does not answer in time.
 *
 * @example
 * Example 1: The hub page is missing or blocked by frame-ancestors
 * ```ts
 * await link.open(onEnvelope); // rejects with HubUnavailableError after timeoutMs
 * ```
 *
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof HubUnavailableError) showDeploymentHint(); }
 * ```
 *
 * @public
 */
export class HubUnavailableError extends Error {
  /**
   * @summary The name of the error class: `'HubUnavailableError'`.
   */
  override readonly name = 'HubUnavailableError';
}

/**
 * @summary Thrown when the app uses a Window client after `close`.
 * @example
 * Example 1: Connecting a closed client
 * ```ts
 * client.close(); await client.connect(); // throws HubClientClosedError
 * ```
 * @public
 */
export class HubClientClosedError extends Error {
  /**
   * @summary The name of the error class: `'HubClientClosedError'`.
   */
  override readonly name = 'HubClientClosedError';

  /**
   * @summary Creates the error.
   */
  constructor() {
    super('The Window client is closed.');
  }
}

/**
 * @summary Thrown when an envelope that is not a Window-scope broadcast is sent through the hub.
 * @description It extends `TypeError`, so code that catches a `TypeError` still works.
 * @example
 * Example 1: A Tab-scope envelope
 * ```ts
 * client.send(tabEnvelope); // throws HubScopeError
 * ```
 * @public
 */
export class HubScopeError extends TypeError {
  /**
   * @summary The name of the error class: `'HubScopeError'`.
   */
  override readonly name = 'HubScopeError';

  /**
   * @summary Creates the error.
   */
  constructor() {
    super('Only Window-scope broadcasts cross the hub.');
  }
}

/**
 * @summary Thrown when the configuration of the hub page cannot work.
 * @description It extends `RangeError`, so code that catches a `RangeError` still works.
 * @example
 * Example 1: No allowed origin
 * ```ts
 * hubMain({ allowedOrigins: [] }); // throws HubConfigError
 * ```
 * @public
 */
export class HubConfigError extends RangeError {
  /**
   * @summary The name of the error class: `'HubConfigError'`.
   */
  override readonly name = 'HubConfigError';
}
