import type { TFunction } from '../shared';
import { RpcEndpoint, type IPortLike } from '../transport';

import { VirtualHost, WorkerBudget, WorkerHost } from './processor';
import { PortableFunctionError } from './processor.error';
import { canEvaluate, isPortableFunction } from './processor.schema';
import type {
  TTaskPriority,
  IHost,
  IPortableFunction,
  IProcessorDef,
  IProcessorModule,
  IProcessorScope,
  IScheduler,
  ISchedulerEnvironment,
  THostKind,
  TWorkerScopeLike,
} from './processor.types';

/**
 * @summary Creates the host of `kind` for a processor definition.
 *
 * @description
 * A {@linkcode VirtualHost} from the definition's `load`, or a
 * {@linkcode WorkerHost} from its `dedicated` or `shared` factory, with the
 * definition's handshake timeout and heartbeat. When the definition has no
 * handshake timeout, the host uses `context.handshakeTimeoutMs`, then 5000.
 * It is the default host factory of `ProcessorRunner`.
 *
 * @example
 * Example 1: A dedicated host
 * ```ts
 * const host = createHost('dedicated', def, { scheduler, sliceBudgetMs: 5 });
 * ```
 *
 * @example
 * Example 2: Wrapping it to record which hosts were created
 * ```ts
 * const created: THostKind[] = [];
 * new ProcessorRunner(def, { createHost: (kind, d, c) => (created.push(kind), createHost(kind, d, c)) });
 * ```
 *
 * @template In The message type.
 * @template Out The result type.
 * @param {THostKind} kind The host to create.
 * @param {IProcessorDef<In, Out>} def The processor definition. Must have a factory for physical kinds.
 * @param {object} context The scheduler and the slice budget, for virtual hosts, and the default handshake timeout, for worker hosts.
 * @returns {IHost<In, Out>} The host, not yet started.
 *
 * @public
 */
export function createHost<In, Out>(
  kind: THostKind,
  def: IProcessorDef<In, Out>,
  context: {
    readonly scheduler: IScheduler;
    readonly sliceBudgetMs: number;
    readonly handshakeTimeoutMs?: number;
  },
): IHost<In, Out> {
  if (kind === 'virtual')
    return new VirtualHost(def.load, context.scheduler, context.sliceBudgetMs, def.config);
  return new WorkerHost(kind, def[kind]!, {
    processorId: def.id,
    handshakeTimeoutMs: def.handshakeTimeoutMs ?? context.handshakeTimeoutMs,
    heartbeat: def.heartbeat?.[kind],
    config: def.config,
  });
}

/** @summary Any function value. @internal */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnyFunction = TFunction<any[], unknown>;
/** @summary The functions of this realm, by id. @internal */
const registry = new Map<string, TAnyFunction>();
/** @summary The id of each function of this realm that was made portable. @internal */
const ids = new WeakMap<TAnyFunction, string>();
/** @summary A unique prefix for the ids of this realm. @internal */
const realm = Math.random().toString(36).slice(2, 10);
let next = 0;

/** @summary The source of a function as an expression that evaluates to it. @internal */
function expression(fn: TAnyFunction): string {
  const source = Function.prototype.toString.call(fn).trim();
  if (/\{\s*\[native code\]\s*\}$/.test(source)) {
    throw new PortableFunctionError(
      `"${fn.name || 'anonymous'}" is a native or bound function and cannot be made portable.`,
    );
  }
  if (/^class\b/.test(source)) {
    throw new PortableFunctionError(
      `"${fn.name}" is a class. Only functions can be made portable.`,
    );
  }
  // Function expressions and arrow functions are already expressions.
  if (/^(async\s+)?function\b/.test(source)) return source;
  if (/^(async\s*)?\(/.test(source) || /^(async\s+)?[\w$]+\s*=>/.test(source)) return source;
  // A method shorthand ("name(a) {}", "async name(a) {}", "*gen() {}") becomes a function expression.
  const method = /^(async\s+)?(\*\s*)?[\w$]+\s*\(/.exec(source);
  if (method) {
    const [, isAsync = '', star = ''] = method;
    const rest = source.slice(isAsync.length + star.length);
    return `${isAsync}function${star ? '*' : ''} ${rest}`;
  }
  throw new PortableFunctionError(
    `The source of "${fn.name || 'anonymous'}" is not a function expression.`,
  );
}

/** @summary Makes one function portable, registering it in this realm. @internal */
function portableFunction(fn: TAnyFunction): IPortableFunction {
  let id = ids.get(fn);
  if (!id) {
    id = `${realm}-${++next}`;
    ids.set(fn, id);
    registry.set(id, fn);
  }
  return { __portable: 'function', id, name: fn.name, source: expression(fn) };
}

/**
 * @summary Copies a value and replaces each function in it with a {@linkcode IPortableFunction}.
 *
 * @description
 * Walks plain objects and arrays at any depth. Other values (dates, maps,
 * typed arrays, class instances) stay as they are, so the result is as
 * cloneable as the input without its functions. The functions stay in a
 * registry of this realm, so {@linkcode fromPortable} in the same realm gives
 * them back without `eval`.
 *
 * @example
 * Example 1: A storage collection definition
 * ```ts
 * const portable = toPortable({ module: 'notes', serialize: (v) => JSON.stringify(v) });
 * structuredClone(portable); // works
 * ```
 *
 * @example
 * Example 2: A query predicate
 * ```ts
 * coordinator.call({ op: 'query', where: toPortable((note) => note.pinned) });
 * ```
 *
 * @template T The type of the value.
 * @param {T} value The value.
 * @returns {unknown} The copy, without functions.
 * @throws {PortableFunctionError} For a native function, a bound function or a class.
 *
 * @public
 */
export function toPortable<T>(value: T): unknown {
  if (typeof value === 'function') return portableFunction(value as TAnyFunction);
  if (Array.isArray(value)) return value.map((item) => toPortable(item));
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toPortable(v)]));
  }
  return value;
}

/**
 * @summary Copies a value and rebuilds each {@linkcode IPortableFunction} in it.
 *
 * @description
 * In the realm that made a function, the registry gives back the original
 * function, with its closure. In another realm, the function is rebuilt from
 * its source with `new Function`, so it must be self-contained.
 *
 * @example
 * Example 1: In a worker
 * ```ts
 * const { serialize } = fromPortable(message.definition) as { serialize: (v: unknown) => string };
 * ```
 *
 * @example
 * Example 2: In the same realm, the original comes back
 * ```ts
 * const original = (n: number) => n * 2;
 * fromPortable(toPortable(original)) === original; // true
 * ```
 *
 * @template T The expected type of the result.
 * @param {unknown} value A value from {@linkcode toPortable}.
 * @returns {T} The copy, with functions.
 * @throws {PortableFunctionError} When a function must be rebuilt and this realm cannot evaluate code, or the source is not valid.
 *
 * @public
 */
export function fromPortable<T = unknown>(value: unknown): T {
  if (isPortableFunction(value)) {
    const original = registry.get(value.id);
    if (original) return original as T;
    if (!canEvaluate()) {
      throw new PortableFunctionError(
        `Cannot rebuild "${value.name || 'anonymous'}": this realm does not allow eval (Content Security Policy).`,
      );
    }
    try {
      return new Function(`"use strict"; return (${value.source});`)() as T;
    } catch (error) {
      throw new PortableFunctionError(
        `Cannot rebuild "${value.name || 'anonymous'}": ${(error as Error).message}`,
      );
    }
  }
  if (Array.isArray(value)) return value.map((item) => fromPortable(item)) as T;
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fromPortable(v)])) as T;
  }
  return value as T;
}

/**
 * @summary Declares a processor module with type inference.
 *
 * @description
 * Returns `module` unchanged; it only infers `In` and `Out` so `handle`'s
 * message and result are typed.
 *
 * @example
 * Example 1: Typed message and result
 * ```ts
 * export const hash = defineProcessor<ArrayBuffer, string>({
 *   handle: async (buffer) => toHex(await crypto.subtle.digest('SHA-256', buffer)),
 * });
 * ```
 *
 * @example
 * Example 2: Serving it from a worker
 * ```ts
 * serveProcessor(hash);
 * ```
 *
 * @template In The message type.
 * @template Out The result type.
 * @param {IProcessorModule<In, Out>} module The module.
 * @returns {IProcessorModule<In, Out>} The same module.
 *
 * @public
 */
export function defineProcessor<In, Out>(
  module: IProcessorModule<In, Out>,
): IProcessorModule<In, Out> {
  return module;
}

/**
 * @summary Creates a {@linkcode IProcessorScope} that measures slices against a time budget.
 *
 * @description
 * Hosts call `startSlice()` before each message. `shouldYield()` is `true`
 * once `budgetMs` has passed since then (or since the last `yield()`).
 *
 * @example
 * Example 1: In a host
 * ```ts
 * const scope = createSliceScope('virtual', scheduler, 5, (m) => emit(m));
 * scope.startSlice();
 * await module.handle(message, scope);
 * ```
 *
 * @example
 * Example 2: With a fake clock in a test
 * ```ts
 * let t = 0;
 * const scope = createSliceScope('virtual', scheduler, 5, () => {}, () => t);
 * t = 10;
 * scope.shouldYield(); // true
 * ```
 *
 * @param {THostKind} host The host the scope belongs to.
 * @param {IScheduler} scheduler Used to yield.
 * @param {number} budgetMs The slice budget (ARCHITECTURE §8.6).
 * @param {(message: unknown) => void} post Delivers one-way messages.
 * @param {() => number} [now] Clock. Defaults to `performance.now`.
 * @returns {IProcessorScope & { startSlice(): void }} The scope, plus `startSlice`.
 *
 * @public
 */
export function createSliceScope(
  host: THostKind,
  scheduler: IScheduler,
  budgetMs: number,
  post: (message: unknown) => void,
  now: () => number = () => performance.now(),
): IProcessorScope & { startSlice(): void } {
  let sliceStart = now();
  return {
    host,
    shouldYield: () => now() - sliceStart >= budgetMs,
    async yield() {
      await scheduler.yield();
      sliceStart = now();
    },
    post,
    startSlice() {
      sliceStart = now();
    },
  };
}

/**
 * @summary Creates a {@linkcode IScheduler} from the best primitives the environment has.
 *
 * @description
 * Picks `scheduler.postTask` when present, then a `MessageChannel` macrotask
 * queue, then `setTimeout(0)`. `yield` uses `scheduler.yield` when present,
 * otherwise a `postTask` round-trip. `idle` uses `requestIdleCallback` when
 * present, otherwise a background `postTask`.
 *
 * @example
 * Example 1: The default, from `globalThis`
 * ```ts
 * const scheduler = createScheduler();
 * ```
 *
 * @example
 * Example 2: Sharing one scheduler with every processor
 * ```ts
 * new Kernel(subsystems, { processors: { scheduler: createScheduler() } });
 * ```
 *
 * @param {ISchedulerEnvironment} [env=globalThis] The globals to use.
 * @returns {IScheduler} The scheduler.
 *
 * @public
 */
export function createScheduler(
  env: ISchedulerEnvironment = globalThis as unknown as ISchedulerEnvironment,
): IScheduler {
  const run = <T>(task: () => T | Promise<T>) =>
    new Promise<T>((resolve, reject) => {
      try {
        Promise.resolve(task()).then(resolve, reject);
      } catch (error) {
        reject(error);
      }
    });

  let kind: IScheduler['kind'];
  let enqueue: (callback: () => void, priority?: TTaskPriority) => void;

  const native = env.scheduler;
  if (typeof native?.postTask === 'function') {
    kind = 'postTask';
    enqueue = (callback, priority) => void native.postTask!(callback, { priority });
  } else if (typeof env.MessageChannel === 'function') {
    kind = 'message-channel';
    const channel = new env.MessageChannel();
    const queue: (() => void)[] = [];
    // Node keeps the process alive while a port is referenced. Reference the
    // port only while tasks wait, so queued tasks run and an idle scheduler
    // does not keep the process alive. Browsers have no ref() or unref().
    // Setting onmessage refs a Node port, so unref after it.
    const port = channel.port1 as { ref?: () => void; unref?: () => void };
    channel.port1.onmessage = () => {
      queue.shift()?.();
      if (queue.length === 0) port.unref?.();
    };
    port.unref?.();
    enqueue = (callback) => {
      if (queue.length === 0) port.ref?.();
      queue.push(callback);
      channel.port2.postMessage(null);
    };
  } else {
    kind = 'timeout';
    enqueue = (callback) => void env.setTimeout(callback, 0);
  }

  const postTask = <T>(task: () => T | Promise<T>, priority?: TTaskPriority) =>
    new Promise<T>((resolve, reject) => enqueue(() => run(task).then(resolve, reject), priority));

  return {
    kind,
    postTask,
    yield: () =>
      typeof native?.yield === 'function'
        ? native.yield()
        : postTask(() => undefined, 'user-visible'),
    idle: (task) =>
      typeof env.requestIdleCallback === 'function'
        ? new Promise((resolve, reject) => {
            env.requestIdleCallback!(() => run(task).then(resolve, reject));
          })
        : postTask(task, 'background'),
  };
}

/**
 * @summary Answers handshakes, calls and heartbeats for a processor module, inside a worker.
 *
 * @description
 * Detects the worker kind (a shared worker scope has `onconnect`), then
 * serves every connection with the shared request/response protocol:
 * `hello` runs `setup` once and replies, `call` runs `module.handle` with a
 * fresh slice, `ping` echoes heartbeats, and `close` ends the connection
 * (and runs `teardown` in a dedicated worker). The module's `scope.post`
 * sends one-way messages to every connected tab.
 *
 * Call it once, at the top level of a worker entry file, with the same
 * module the processor's virtual host loads.
 *
 * @example
 * Example 1: The whole worker entry file
 * ```ts
 * import { serveProcessor } from '@webkrnl/core/worker';
 * import { sum } from './sum.processor';
 *
 * serveProcessor(sum);
 * ```
 *
 * @example
 * Example 2: Serving over a custom scope in a test
 * ```ts
 * const { port1, port2 } = new MessageChannel();
 * serveProcessor(sum, { scope: port2 as unknown as TWorkerScopeLike });
 * const endpoint = new RpcEndpoint(port1);
 * await endpoint.request('hello');
 * await endpoint.request('call', [1, 2]); // 3
 * ```
 *
 * @template In The message type.
 * @template Out The result type.
 * @param {IProcessorModule<In, Out>} module The processor, the same module the virtual host loads.
 * @param {object} [options] `scope`: the worker scope (defaults to `globalThis`); `sliceBudgetMs`: the slice budget (default 5).
 *
 * @public
 */
export function serveProcessor<In, Out>(
  module: IProcessorModule<In, Out>,
  options: { readonly scope?: TWorkerScopeLike; readonly sliceBudgetMs?: number } = {},
): void {
  const scope = options.scope ?? (globalThis as unknown as TWorkerScopeLike);
  const scheduler = createScheduler();
  const isShared = 'onconnect' in scope;
  const kind: THostKind = isShared ? 'shared' : 'dedicated';
  const endpoints = new Set<RpcEndpoint>();

  // One processor scope per worker; posts go to every connected tab.
  const processorScope = createSliceScope(
    kind,
    scheduler,
    options.sliceBudgetMs ?? 5,
    (message) => {
      for (const endpoint of endpoints) endpoint.notify('post', message);
    },
  );
  let ready: Promise<void> | null = null;
  // The first hello brings the config (ARCHITECTURE §8.7). A failed setup fails every handshake.
  const setup = (config?: unknown) =>
    (ready ??= Promise.resolve().then(() => module.setup?.(processorScope, config)));

  const serve = (port: IPortLike) => {
    const endpoint = new RpcEndpoint(port);
    endpoints.add(endpoint);
    endpoint.handle('hello', async (data) => {
      await setup((data as { config?: unknown } | undefined)?.config);
      return { ok: true, host: kind };
    });
    endpoint.handle('call', async (message) => {
      await setup();
      processorScope.startSlice();
      return module.handle(message as In, processorScope);
    });
    endpoint.handle('ping', (beat) => beat);
    endpoint.onNote('close', () => {
      endpoints.delete(endpoint);
      endpoint.close();
      if (!isShared) void module.teardown?.();
    });
  };

  if (isShared)
    scope.addEventListener('connect', (event) => serve(event.ports[0] as unknown as IPortLike));
  else serve(scope);
}

/**
 * @summary The process-wide worker budget, created on first use.
 * @internal
 */
let sharedBudget: WorkerBudget | null = null;

/**
 * @summary Returns the process-wide worker budget, sized for this device.
 *
 * @description
 * Created on first use with `WorkerBudget.forDevice()`, then shared by every
 * runner that is not given its own budget, so workers stay bounded across
 * the whole platform.
 *
 * @example
 * Example 1: Inspecting usage
 * ```ts
 * defaultBudget().used; // physical workers currently running
 * ```
 *
 * @example
 * Example 2: Runners share it by default
 * ```ts
 * new ProcessorRunner(a); new ProcessorRunner(b); // both count against defaultBudget()
 * ```
 *
 * @returns {WorkerBudget} The shared budget.
 *
 * @public
 */
export function defaultBudget(): WorkerBudget {
  return (sharedBudget ??= WorkerBudget.forDevice());
}
