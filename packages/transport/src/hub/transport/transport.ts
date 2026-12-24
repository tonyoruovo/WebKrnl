/**
 * @fileoverview
 * @summary The Window transport subsystem: connects the kernel's Window broadcasts to the other tabs.
 * @description
 * Implements "in the kernel" of docs/ARCHITECTURE.md §11.3.
 *
 * ```text
 *   this tab:   NotificationCenter --(scope relay 'window')--> client.publish --> hub / relay --> other tabs
 *   other tabs: hub / relay --> client.onEnvelope --> Queue.ingest --> NotificationCenter (remote fan-out)
 *   ```
 *
 * The subsystem (id `window`, Tab scope) has no required dependency. It
 * follows the NotificationCenter with `ctx.watch` to attach itself as the
 * Window relay, and hands what arrives to the Queue's `ingest`.
 *
 * @example
 * Registering it
 * ```ts
 * const kernel = new Kernel(
 *   [...centralized, createWindowTransport({ hubUrl: 'https://example.com/__platform/hub.html' }), ...subsystems],
 *   { router: queue.router },
 * );
 * ```
 *
 * @example
 * Showing the reach
 * ```ts
 * const { views } = kernel.unit<IWindowTransportControl>('window').control!;
 * views.state.getSnapshot().reach; // 'site' | 'origin' | 'unknown'
 * ```
 *
 * @author MathAid
 */

import { defineSubsystem, type ISubsystemDefinition, withFeatures } from '@webkrnl/core';
import { DEPENDENCY_KIND, SCOPE, SUBSYSTEM_KIND } from '@webkrnl/core';

import { createWindowClient } from '../client/client';
import {
  WINDOW_TRANSPORT_ID,
  QUEUE_ID,
  NOTIFICATION_ID,
  REALTIME_ID,
  WINDOW_MODE,
  HUB_PARTITION,
  WINDOW_CONNECTION,
  RELAY_STATUS,
} from '../hub.const';
import type {
  IWindowTransportOptions,
  IWindowTransportData,
  IWindowTransportControl,
  IWindowClient,
  IIngestTarget,
  IRelayHost,
  IRelaySource,
} from '../hub.types';

/**
 * @summary Creates the Window transport subsystem.
 *
 * @description
 * Builds a {@linkcode IWindowClient} from `options` each time it starts, and
 * connects it without waiting (the client keeps reconnecting in the
 * background, and a failure is reported). Closes it on teardown.
 *
 * @example
 * Example 1: With a hub on the apex
 * ```ts
 * createWindowTransport({ hubUrl: 'https://example.com/__platform/hub.html' });
 * ```
 *
 * @example
 * Example 2: A single-origin app
 * ```ts
 * createWindowTransport({});
 * ```
 *
 * @param {IWindowTransportOptions} [options] The client's options, and extra features.
 * @returns {ISubsystemDefinition<IWindowTransportData, IWindowTransportControl>} The subsystem.
 *
 * @public
 */
export function createWindowTransport(
  options: IWindowTransportOptions = {},
): ISubsystemDefinition<
  IWindowTransportData,
  IWindowTransportControl,
  keyof IWindowTransportData,
  typeof WINDOW_TRANSPORT_ID
> {
  let client: IWindowClient | null = null;
  const readable = { readable: true } as const;

  return withFeatures(
    defineSubsystem({
      id: WINDOW_TRANSPORT_ID,
      scope: SCOPE.TAB,
      kind: SUBSYSTEM_KIND.FEATURIZED,
      requires: [
        { target: QUEUE_ID, kind: DEPENDENCY_KIND.OPTIONAL },
        { target: NOTIFICATION_ID, kind: DEPENDENCY_KIND.OPTIONAL },
        { target: REALTIME_ID, kind: DEPENDENCY_KIND.OPTIONAL },
      ],
      state: {
        initial: {
          mode: WINDOW_MODE.SINGLE_ORIGIN,
          connection: WINDOW_CONNECTION.IDLE,
          hub: HUB_PARTITION.UNKNOWN,
          relay: RELAY_STATUS.NONE,
          reach: 'unknown',
          windowId: null,
          sent: 0,
          received: 0,
          dropped: 0,
        } as IWindowTransportData,
        policy: {
          mode: readable,
          connection: readable,
          hub: readable,
          relay: readable,
          reach: readable,
          windowId: readable,
          sent: readable,
          received: readable,
          dropped: readable,
        },
      },
      init(ctx) {
        const current = createWindowClient({
          ...options,
          random: options.random ?? (() => ctx.random()),
        });
        client = current;
        const sync = () =>
          ctx.state.update((s) => void Object.assign(s, current.status.getSnapshot()));
        const stopStatus = current.status.subscribe(sync);
        sync();

        const stopReceiving = current.onEnvelope((envelope) => {
          const queue = ctx.dependency<IIngestTarget>(QUEUE_ID);
          if (!queue) {
            ctx.state.update((s) => void s.dropped++);
            return;
          }
          ctx.state.update((s) => void s.received++);
          queue.commands.ingest(envelope).catch((error: unknown) => ctx.report(error));
        });

        let detach: (() => void) | undefined;
        ctx.watch<IRelayHost>(NOTIFICATION_ID, (notification) => {
          detach?.();
          detach = notification?.commands.attachRelay({
            scope: SCOPE.WINDOW,
            publish: (envelope) => {
              current.publish(envelope);
              ctx.state.update((s) => void s.sent++);
            },
          });
        });

        // The Global transport of Realtime is the relay, when it runs (docs/ARCHITECTURE.md §20.2).
        ctx.watch<IRelaySource>(REALTIME_ID, (realtime) => {
          current.setRelay(realtime?.commands.windowRelay?.() ?? options.relay ?? null);
        });

        current.connect().catch((error: unknown) => ctx.report(error));
        return () => {
          detach?.();
          stopReceiving();
          stopStatus();
          current.close();
          client = null;
        };
      },
      control: (ctx) => ({
        commands: {
          reconnect: () => client?.connect() ?? Promise.resolve(),
        },
        views: { state: ctx.state.readable },
      }),
    }),
    options.features,
  );
}
