/**
 * @fileoverview
 * @summary Dependencies between units: the graph, its validation, boot order, and late binding.
 * @description
 * Implements docs/ARCHITECTURE.md §7. Dependencies are declared per unit, so
 * the graph's nodes are subsystems **and** features (`subsystem/feature`). A
 * cycle between subsystems is fine as long as no cycle exists between the
 * units themselves.
 *
 * ```text
 *   network  <------------ auth            (auth requires network)
 *     |                      ^
 *     +-- network/interceptor+             (the feature requires auth)
 *   no unit-level cycle: network -> auth -> network/interceptor
 *   ```
 *
 * - Only **required** dependencies can form a cycle; optional ones only order the boot.
 * - A required dependency on a unit that is not registered is not an error:
 *   the dependent unit stays off (the "optional peer dependency not installed" case).
 * - The kernel adds an implicit dependency from every feature to its parent.
 *
 * {@linkcode LateBinding} covers the other side of §7: buffering writes for a
 * dependency that starts later than its user.
 *
 * @example
 * Declaring dependencies on a unit
 * ```ts
 * defineSubsystem({
 *   id: 'sync',
 *   scope: 'tab',
 *   kind: 'featurized',
 *   requires: [
 *     { target: 'network' },
 *     { target: 'storage' },
 *     { target: 'consent', kind: 'optional' },
 *   ],
 *   state: { initial: {} },
 *   control: () => ({ commands: {}, views: {} }),
 * });
 * ```
 *
 * @example
 * Checking a graph outside the kernel
 * ```ts
 * const graph = new DependencyGraph([
 *   { id: 'storage', requires: [] },
 *   { id: 'auth', requires: [{ target: 'storage' }] },
 * ]);
 * graph.order(); // ['storage', 'auth']
 * ```
 *
 * @throws {DependencyCycleError} From {@linkcode DependencyGraph.validate} and {@linkcode DependencyGraph.order} for a required cycle.
 * @author MathAid
 */
