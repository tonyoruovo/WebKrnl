/**
 * @fileoverview
 * @summary The processor `compile`: parses every message of a catalog, in a worker when one is available.
 * @description
 * A catalog can have thousands of messages, so Translation parses it in the
 * processor `compile` (docs/ARCHITECTURE.md §21.2), which runs on a dedicated
 * worker, then on the main thread. The result is plain data. A message that
 * does not parse becomes `null`, and its error is returned, so one bad message
 * does not stop the catalog.
 *
 * ```text
 *   { messages: { greeting: 'Hello, {name}!', bad: 'Hello, {name' } }
 *     --> { messages: { greeting: ['Hello, ', { type: 'argument', name: 'name' }, '!'], bad: null },
 *           errors: [{ key: 'bad', message: 'Missing "}" at 12.' }] }
 *   ```
 *
 * @example
 * On the main thread
 * ```ts
 * const result = createCompileProcessor().handle({ messages: { hi: 'Hi!' } }, scope);
 * ```
 *
 * @author MathAid
 */

import { defineProcessor, type IProcessorModule } from '@webkrnl/core';

import { parseMessage } from '../icu/icu';
import type { ICompileRequest, ICompileResult, TCompiledMessage } from '../translation.types';

/**
 * @summary Parses the messages of a catalog.
 *
 * @example
 * Example 1: A small catalog
 * ```ts
 * compileCatalog({ messages: { hi: 'Hi, {name}!' } }).messages.hi; // ['Hi, ', { type: 'argument', name: 'name' }, '!']
 * ```
 *
 * @example
 * Example 2: Values that are not strings
 * ```ts
 * compileCatalog({ messages: { n: 42 as never } }).errors; // [{ key: 'n', message: 'The message is not a string.' }]
 * ```
 *
 * @param {ICompileRequest} request The messages.
 * @returns {ICompileResult} The parsed messages and the errors.
 *
 * @public
 */
export function compileCatalog(request: ICompileRequest): ICompileResult {
  const messages: Record<string, TCompiledMessage | null> = {};
  const errors: Array<{ key: string; message: string }> = [];
  for (const [key, source] of Object.entries(request.messages ?? {})) {
    if (typeof source !== 'string') {
      messages[key] = null;
      errors.push({ key, message: 'The message is not a string.' });
      continue;
    }
    try {
      messages[key] = parseMessage(source);
    } catch (error) {
      messages[key] = null;
      errors.push({ key, message: (error as Error).message });
    }
  }
  return { messages, errors };
}

/**
 * @summary Creates the module of the processor `compile`.
 *
 * @example
 * Example 1: In the worker entry
 * ```ts
 * serveProcessor(createCompileProcessor());
 * ```
 *
 * @example
 * Example 2: On the main thread (the `virtual` host)
 * ```ts
 * load: async () => createCompileProcessor(),
 * ```
 *
 * @returns {IProcessorModule<ICompileRequest, ICompileResult>} The module.
 *
 * @public
 */
export function createCompileProcessor(): IProcessorModule<ICompileRequest, ICompileResult> {
  return defineProcessor<ICompileRequest, ICompileResult>({ handle: compileCatalog });
}
