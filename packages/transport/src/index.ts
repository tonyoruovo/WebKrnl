/**
 * @fileoverview
 * @summary `@webkrnl/transport`: the Transport group of WebKrnl, with the hub, the Notification Center, the Queue, Realtime and Network as members.
 * @description
 * One unit, `transport`, with five members (ARCHITECTURE §26.3). Each member
 * is a module of this package, and the root exports all of them:
 *
 * ```text
 *   createTransport            the group and the router of the Queue
 *   queue/         §10.1       createQueue: admission, priority, retry, dead letters
 *   notification/  §10.1       createNotificationCenter: the fan-out, subscriptions, access control
 *   hub/           §11.3       createWindowTransport and the hub page: Window scope across subdomains
 *   realtime/      §19.4, §20  createRealtime: sockets, topics, presence, the Global transport
 *   network/       §19.1       createNetwork: requests, retry, the cache, interceptors
 *   @webkrnl/transport/realtime-worker   the worker entry of the socket of Realtime
 *   @webkrnl/transport/conformance       the conformance runner of the wire protocol
 *   ```
 *
 * @example
 * The group in a kernel
 * ```ts
 * import { Kernel } from '@webkrnl/core';
 * import { createTransport } from '@webkrnl/transport';
 *
 * const transport = createTransport();
 * const kernel = new Kernel([transport.subsystem], { router: transport.router });
 * await kernel.start();
 * ```
 *
 * @author MathAid
 */

export * from './hub';
export * from './network';
export * from './notification';
export * from './queue';
export * from './realtime';
export { TRANSPORT_ID } from './transport.const';
export type { ITransport, ITransportOptions, TTransportMembers } from './transport.types';
export { createTransport } from './transport';
