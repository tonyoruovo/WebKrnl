/**
 * @fileoverview
 * @summary The types of the Transport group.
 * @author MathAid
 */

import type { IPacketRouter, ISubsystemDefinition, Kernel, TDefinedGroup } from '@webkrnl/core';

import type { IWindowTransportOptions } from './hub/hub.types';
import type { createWindowTransport } from './hub/transport/transport';
import type { createNetwork } from './network/network';
import type { INetworkOptions } from './network/network.types';
import type { NOTIFICATION_ID } from './notification/notification.const';
import type {
  INotificationControl,
  INotificationData,
  INotificationOptions,
} from './notification/notification.types';
import type { QUEUE_ID } from './queue/queue.const';
import type { IQueueControl, IQueueData, IQueueOptions } from './queue/queue.types';
import type { createRealtime } from './realtime/realtime';
import type { IRealtimeOptions } from './realtime/realtime.types';
import type { TRANSPORT_ID } from './transport.const';

/**
 * @summary The members of the Transport group, as a tuple of their definitions.
 * @description The tuple keeps the literal id of each member, so `kernel.controls`
 * keys them by full id (`'transport/queue'`).
 * @example
 * Example 1: The control of the Queue
 * ```ts
 * type TQueue = TControlsOf<[ITransport['subsystem']]>['transport/queue'];
 * ```
 * @example
 * Example 2: The members
 * ```ts
 * type TMembers = TTransportMembers; // the Queue, the Notification Center, the hub, Realtime, Network
 * ```
 * @public
 */
export type TTransportMembers = readonly [
  ISubsystemDefinition<IQueueData, IQueueControl, never, typeof QUEUE_ID>,
  ISubsystemDefinition<INotificationData, INotificationControl, never, typeof NOTIFICATION_ID>,
  ReturnType<typeof createWindowTransport>,
  ReturnType<typeof createRealtime>,
  ReturnType<typeof createNetwork>,
];

/**
 * @summary Options of {@linkcode createTransport}: the options of each member.
 * @description The Queue and the Notification Center are centralized, so they
 * are always in the group. Network is on by default, and `false` leaves it
 * out. The hub (the Window transport) and Realtime are in the group only with
 * their options.
 * @example
 * Example 1: The defaults: the Queue, the Notification Center and Network
 * ```ts
 * const options: ITransportOptions = {};
 * ```
 * @example
 * Example 2: With the hub and Realtime
 * ```ts
 * const options: ITransportOptions = { hub: { hubUrl }, realtime: { url: 'wss://rt.example/socket' } };
 * ```
 * @public
 */
export interface ITransportOptions {
  /**
   * @summary The options of the Queue. The Notification Center gives the fan-out.
   */
  readonly queue?: Omit<IQueueOptions, 'fanOut'>;
  /**
   * @summary The options of the Notification Center.
   */
  readonly notification?: INotificationOptions;
  /**
   * @summary The options of the hub (the Window transport). Without them, the group has no hub.
   */
  readonly hub?: IWindowTransportOptions;
  /**
   * @summary The options of Realtime. Without them, the group has no Realtime.
   */
  readonly realtime?: IRealtimeOptions;
  /**
   * @summary The options of Network, or `false` to leave it out.
   */
  readonly network?: INetworkOptions | false;
  /**
   * @summary More members of the group, from the application (ARCHITECTURE §24.5, §26.3).
   * @description Each one is a subsystem definition. Its id must not be the id of a built-in member.
   */
  readonly features?: readonly ISubsystemDefinition[];
}

/**
 * @summary What {@linkcode createTransport} returns: the group, and the router of the Queue.
 * @example
 * Example 1: Wiring the group
 * ```ts
 * const transport = createTransport();
 * const kernel = new Kernel([transport.subsystem, ...subsystems], { router: transport.router });
 * ```
 * @example
 * Example 2: The Queue of the group
 * ```ts
 * kernel.controls['transport/queue']?.views.state.getSnapshot().depth;
 * ```
 * @public
 */
export interface ITransport {
  /**
   * @summary The group to register with the kernel: id `transport`, centralized (the Queue and the Notification Center are).
   */
  readonly subsystem: TDefinedGroup<typeof TRANSPORT_ID, TTransportMembers>;
  /**
   * @summary Builds the packet router of the kernel: the Queue, with the fan-out of the Notification Center.
   * @description Give it to the kernel as the `router` option. The kernel calls it one time.
   * @example
   * Wiring the router
   * ```ts
   * new Kernel([transport.subsystem], { router: transport.router });
   * ```
   * @param {Kernel} kernel The kernel that will route through it.
   * @returns {IPacketRouter} The router.
   */
  router(kernel: Kernel): IPacketRouter;
}
