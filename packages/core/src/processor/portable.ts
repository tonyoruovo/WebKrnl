/**
 * @fileoverview
 * @summary Portable functions: move self-contained functions across worker and storage boundaries.
 * @description
 * Implements docs/ARCHITECTURE.md §8.8. Structured clone, `postMessage` and
 * IndexedDB refuse functions. A processor in a worker still often needs the
 * code of its caller: a migration step, a serializer, a query predicate, an
 * eviction comparator. This module turns functions into plain data and back.
 *
 * ```text
 *   toPortable(value)    deep copy: each function --> { __portable: 'function', id, source }
 *                        (the realm keeps id --> function in a registry)
 *        |  postMessage / IndexedDB / JSON
 *        v
 *   fromPortable(value)  same realm:  id --> the original function (no eval)
 *                        other realm: source --> new Function(...) (needs eval)
 *   ```
 *
 * A portable function must be **self-contained**: it uses only its
 * parameters and the globals of the runtime. A closure variable, `this`, an
 * import or a native or bound function does not survive the trip. In another
 * realm, the rebuilt function throws a `ReferenceError` when it reaches such a
 * name.
 *
 * Rebuilding needs `eval`. Under a Content Security Policy without
 * `'unsafe-eval'`, {@linkcode canEvaluate} is `false` and
 * {@linkcode fromPortable} throws in another realm. A processor checks
 * `canEvaluate()` in `setup` and refuses the host, so the runner fails over to
 * the main thread, where the registry gives back the original functions.
 *
 * @example
 * Sending a migration to a worker
 * ```ts
 * const definition = toPortable({ version: 2, migrations: [{ from: 1, run: (v) => ({ ...v, tags: [] }) }] });
 * worker.postMessage(definition);
 * ```
 *
 * @example
 * Rebuilding it in the worker
 * ```ts
 * onmessage = (event) => {
 *   const { migrations } = fromPortable(event.data) as Definition;
 *   migrations[0].run({ title: 'a' }); // { title: 'a', tags: [] }
 * };
 * ```
 *
 * @throws {PortableFunctionError} From {@linkcode toPortable} for a native or bound function, and from {@linkcode fromPortable} when the source cannot be evaluated.
 * @author MathAid
 */
