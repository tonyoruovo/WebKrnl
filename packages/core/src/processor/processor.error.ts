import type { TFailoverTrigger, THostKind } from './processor.types';

/**
 * @summary A host failed and its work must move to the next host.
 *
 * @description
 * Carries the `host` kind and the {@linkcode TFailoverTrigger}. Pending calls
 * on a failed host are rejected with it, which is how a supervisor knows to
 * re-run them elsewhere instead of reporting them as failures.
 *
 * @example
 * Example 1: Telling host failures apart from processor errors
 * ```ts
 * try {
 *   await host.call(message);
 * } catch (error) {
 *   if (error instanceof HostFailureError) await switchHost(error.trigger);
 *   else throw error;
 * }
 * ```
 *
 * @example
 * Example 2: The message
 * ```ts
 * new HostFailureError('shared', 'heartbeat-missed', 'No reply').message;
 * // '[shared host] heartbeat-missed: No reply'
 * ```
 *
 * @public
 */
export class HostFailureError extends Error {
  /**
   * @summary The name of the error class: `'HostFailureError'`.
   */
  override readonly name = 'HostFailureError';

  /**
   * @summary Creates the error for one host failure.
   * @param {THostKind} host The host that failed.
   * @param {TFailoverTrigger} trigger The cause of the failure.
   * @param {string} message The details.
   * @param {object} [options] `cause`: the underlying error.
   */
  constructor(
    /**
     * @summary The kind of host that failed.
     */
    readonly host: THostKind,
    /**
     * @summary The failover trigger: what made the host fail (ARCHITECTURE §8.3).
     */
    readonly trigger: TFailoverTrigger,
    message: string,
    options?: { cause?: unknown },
  ) {
    super(`[${host} host] ${trigger}: ${message}`, options);
  }
}

/**
 * @summary Thrown when a function cannot be made portable, or rebuilt.
 *
 * @example
 * Example 1: A native function
 * ```ts
 * toPortable(Math.max); // throws PortableFunctionError
 * ```
 *
 * @example
 * Example 2: A strict CSP in the worker
 * ```ts
 * fromPortable(data); // throws PortableFunctionError: eval is not allowed here
 * ```
 *
 * @public
 */
export class PortableFunctionError extends Error {
  /**
   * @summary The name of the error class: `'PortableFunctionError'`.
   */
  override readonly name = 'PortableFunctionError';
}

/**
 * @summary Thrown when no host, not even the virtual one, could start.
 *
 * @description
 * The usual cause is a `load` that fails (the processor module could not be
 * imported). The processor's status lists every host that was tried. When it
 * happens while a unit starts, the unit is `FAILED`.
 *
 * @example
 * Example 1: A module that fails to load
 * ```ts
 * await new ProcessorRunner({ ...def, load: () => Promise.reject(new Error('404')) }).start();
 * // rejects with ProcessorStartError
 * ```
 *
 * @example
 * Example 2: Seeing it on a unit
 * ```ts
 * kernel.unit('search').lifecycle.getSnapshot().reason; // 'Processor "index" could not start on any host.'
 * ```
 *
 * @public
 */
export class ProcessorStartError extends Error {
  /**
   * @summary The name of the error class: `'ProcessorStartError'`.
   */
  override readonly name = 'ProcessorStartError';
}

/**
 * @summary A processor definition is not valid.
 * @description The hosts do not end with `virtual`, a host is listed twice, a physical host has no worker factory, or two processors of a unit have the same id. It extends `Error`, so code that catches an `Error` still works.
 * @example
 * Example 1
 * ```ts
 * validateProcessorDef({ id: 'p', job: 'sink', hosts: ['dedicated'], load }); // throws ProcessorDefinitionError
 * ```
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof ProcessorDefinitionError) fixTheDefinition(); }
 * ```
 * @public
 */
export class ProcessorDefinitionError extends Error {
  /**
   * @summary The name of the error class: `'ProcessorDefinitionError'`.
   */
  override readonly name = 'ProcessorDefinitionError';

  /**
   * @summary Creates the error.
   * @param {string} message What went wrong, and what the caller can do.
   */
  constructor(message: string) {
    super(message);
  }
}

/**
 * @summary A call reached a processor that does not run.
 * @description The processor has no host now: it did not start, or it stopped. It extends `Error`, so code that catches an `Error` still works.
 * @example
 * Example 1
 * ```ts
 * await stoppedProcessor.call(job); // throws ProcessorNotRunningError
 * ```
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof ProcessorNotRunningError) retryLater(); }
 * ```
 * @public
 */
export class ProcessorNotRunningError extends Error {
  /**
   * @summary The name of the error class: `'ProcessorNotRunningError'`.
   */
  override readonly name = 'ProcessorNotRunningError';

  /**
   * @summary Creates the error.
   * @param {string} message What went wrong, and what the caller can do.
   */
  constructor(message: string) {
    super(message);
  }
}
