/**
 * @fileoverview
 * @summary The Transport group: one unit with the hub, the Notification Center, the Queue, Realtime and Network as its members.
 * @description
 * Implements ARCHITECTURE §26.3. Each member keeps its own scope and the
 * kernel addresses it by its full id:
 *
 * ```text
 *   transport                  the group (centralized, because the Queue and the Notification Center are)
 *     transport/queue          admission, priority, retry, dead letters: the router of the kernel (centralized)
 *     transport/notification   the fan-out of broadcasts, subscriptions, access control (centralized)
 *     transport/window         the hub: Window scope across the subdomains of a site (with its options only)
 *     transport/realtime       sockets, topics, presence and the Global transport (with its options only)
 *     transport/network        requests with retry, deduplication, caching and interceptors
 *   ```
 *
 * @author MathAid
 */

import {
  defineGroup,
  withFeatures,
  type ISubsystemDefinition,
  type TDefinedGroup,
} from '@webkrnl/core';

import { createWindowTransport } from './hub/transport/transport';
import { createNetwork } from './network/network';
import { createNotificationCenter } from './notification/notification';
import { createQueue } from './queue/queue';
import { createRealtime } from './realtime/realtime';
import { TRANSPORT_ID } from './transport.const';
import type { ITransport, ITransportOptions, TTransportMembers } from './transport.types';

/**
 * @summary Creates the Transport group, and the router of its Queue.
 *
 * @description
 * The Queue and the Notification Center are centralized, so the group is
 * centralized: it starts first, and it cannot be disabled or unloaded.
 * Network is on by default, and `false` leaves it out. The hub and Realtime
 * need options (an origin, a URL), so they are in the group only with them.
 * Give `router` to the kernel: the Queue routes every packet, with the
 * fan-out of the Notification Center. `@webkrnl/platform` does both.
 *
 * @example
 * Example 1: In a kernel
 * ```ts
 * const transport = createTransport({ network: { baseUrl: 'https://api.example/' } });
 * const kernel = new Kernel([transport.subsystem], { router: transport.router });
 * await kernel.start();
 * ```
 *
 * @example
 * Example 2: With Realtime
 * ```ts
 * createTransport({ realtime: { url: 'wss://rt.example/socket', auth: 'message' } });
 * ```
 *
 * @param {ITransportOptions} [options] The options of each member, and more members.
 * @returns {ITransport} The group and the router.
 * @throws {FeatureConflictError} When a member of `features` has the id of a built-in member.
 *
 * @public
 */
export function createTransport(options: ITransportOptions = {}): ITransport {
  const notification = createNotificationCenter(options.notification);
  const queue = createQueue({ ...options.queue, fanOut: notification.fanOut });
  const members: ISubsystemDefinition[] = [queue.subsystem, notification.subsystem];
  if (options.hub) members.push(createWindowTransport(options.hub) as ISubsystemDefinition);
  if (options.realtime) members.push(createRealtime(options.realtime) as ISubsystemDefinition);
  if (options.network !== false)
    members.push(createNetwork(options.network) as ISubsystemDefinition);
  const subsystem = withFeatures(
    defineGroup({ id: TRANSPORT_ID, members }),
    options.features,
  ) as unknown as TDefinedGroup<typeof TRANSPORT_ID, TTransportMembers>;
  return { subsystem, router: queue.router };
}
