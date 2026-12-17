/**
 * @fileoverview
 * @module @webkrnl/core
 * @summary The public API of `@webkrnl/core`: the kernel every `@webkrnl/*` package builds on.
 * @description
 * This barrel re-exports every public module of the package. `@webkrnl/core`
 * defines what a subsystem is, runs each subsystem's lifecycle, enforces the
 * dependencies between subsystems, moves packets between them, and runs their
 * processors on the main thread or in workers. It ships no subsystem itself.
 *
 * `src/` has one module folder for each ARCHITECTURE section. Each module
 * splits its code into role files (`*.types.ts`, `*.const.ts`, `*.utils.ts`,
 * `*.schema.ts`, `*.error.ts` and the main file):
 *
 * ```text
 *   shared/kernel/  §3, §7  Kernel, defineSubsystem, the router, watchSignOut
 *   shared/         -       Generic types, validators, backoff, freezing, outcomes
 *   unit/           §3, §4  Units, Lifecycle, DependencyGraph, LateBinding
 *   state/          §5, §6  StateCell, stores and views, the ring buffer, persistence
 *   processor/      §8      ProcessorRunner, hosts, failover, scheduler, budget, portable functions
 *   packet/         §9      The envelope, fingerprints, traces, correlation
 *   transport/      §10     In-realm and MessageChannel transports, RPC, relays, dedupe
 *   scope/          §11     Scope boundaries, the route source, the Global wire protocol
 *   testing/        -       The entry point `@webkrnl/core/testing`
 *   ```
 *
 * Two more entry points exist: `@webkrnl/core/testing` (an in-memory test
 * platform) and `@webkrnl/core/worker` (`serveProcessor` for worker entry
 * files).
 *
 * @example
 * Booting two subsystems, one depending on the other
 * ```ts
 * import { Kernel, defineSubsystem } from '@webkrnl/core';
 *
 * const storage = defineSubsystem({
 *   id: 'storage',
 *   scope: 'tab',
 *   kind: 'featurized',
 *   state: { initial: { keys: 0 }, policy: { keys: { readable: true } } },
 *   control: (ctx) => ({ commands: {}, views: { state: ctx.state.readable } }),
 * });
 * const auth = defineSubsystem({
 *   id: 'auth',
 *   scope: 'window',
 *   kind: 'featurized',
 *   requires: [{ target: 'storage' }],
 *   state: { initial: {} },
 *   control: () => ({ commands: {}, views: {} }),
 * });
 *
 * const kernel = new Kernel([auth, storage]);
 * await kernel.start(); // storage first, then auth
 * ```
 *
 * @example
 * Sending a request from one subsystem to another
 * ```ts
 * import { defineSubsystem } from '@webkrnl/core';
 *
 * export const client = defineSubsystem({
 *   id: 'client',
 *   scope: 'page',
 *   kind: 'featurized',
 *   requires: [{ target: 'auth' }],
 *   state: { initial: {} },
 *   init: async (ctx) => {
 *     const user = await ctx.port.request({ eventId: 'auth:whoami', payload: null, target: 'auth' });
 *     console.log(user);
 *   },
 *   control: () => ({ commands: {}, views: {} }),
 * });
 * ```
 *
 * @example
 * Binding a unit's view to React without an adapter
 * ```tsx
 * import { useSyncExternalStore } from 'react';
 * import type { Kernel } from '@webkrnl/core';
 *
 * function KeyCount({ kernel }: { kernel: Kernel }) {
 *   const view = kernel.unit('storage').control!.views.state;
 *   const state = useSyncExternalStore(view.subscribe, view.getSnapshot) as { keys: number };
 *   return <span>{state.keys}</span>;
 * }
 * ```
 *
 * @see [Package README](../README.md)
 * @see [Architecture](../../../docs/ARCHITECTURE.md)
 * @author MathAid
 */

export * from './packet';
export * from './processor';
export * from './scope';
export * from './shared';
export * from './state';
export * from './transport';
export * from './unit';
