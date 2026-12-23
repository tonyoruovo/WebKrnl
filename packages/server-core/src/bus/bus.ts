/**
 * @fileoverview
 * @summary The bus in memory: carries accepted messages between the cores of one process.
 * @description
 * Implements the bus of docs/ARCHITECTURE.md §25.1. A core sends each
 * accepted message to its bus, and delivers to its own connections only what
 * the bus gives back. Give one bus to several cores, and a message of one core
 * reaches the connections of the others.
 *
 * ```text
 *   core A --publish--> memory bus --listener--> core A (its connections)
 *                                  --listener--> core B (its connections)
 *   ```
 *
 * @example
 * Two cores in one process
 * ```ts
 * const bus = createMemoryBus();
 * const a = createServerCore({ authenticate, bus });
 * const b = createServerCore({ authenticate, bus });
 * ```
 *
 * @author MathAid
 */

import type { IBusMessage, IServerBus } from '../server-core.types';

/**
 * @summary Creates a bus in memory.
 * @description `publish` calls every listener at once, in the order of
 * subscription. An error of a listener does not stop the others.
 * @example
 * Example 1: One bus for two cores
 * ```ts
 * const bus = createMemoryBus();
 * const cores = [createServerCore({ authenticate, bus }), createServerCore({ authenticate, bus })];
 * ```
 * @example
 * Example 2: Watching the messages
 * ```ts
 * createMemoryBus().subscribe((message) => console.log(message.topic));
 * ```
 * @returns {IServerBus} The bus.
 * @public
 */
export function createMemoryBus(): IServerBus {
  const listeners = new Set<(message: IBusMessage) => void>();
  return {
    publish(message) {
      for (const listener of [...listeners]) {
        try {
          listener(message);
        } catch {
          // A core reports its own errors; one listener does not stop the others.
        }
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
