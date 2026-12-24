/**
 * @fileoverview
 * @module @webkrnl/transport
 * @summary The public API of `@webkrnl/transport`: Window scope across a site's subdomains.
 * @description
 * Re-exports the hub page renderer, the Window client, its links, the window
 * cookie that detects partitioning, and the Window transport subsystem
 * (docs/ARCHITECTURE.md §11.3).
 *
 * ```text
 *   @webkrnl/transport
 *   +-- renderHubPage           the static hub page for the apex, and its CSP
 *   +-- createWindowClient      one tab's connection: iframe | direct | single-origin
 *   |   +-- IWindowRelay         the relay where the browser partitions the hub (Global transport, M8)
 *   +-- createWindowTransport   the subsystem: id 'window', wires the client to the kernel
 *   +-- iframeLink, channelLink how a client reaches the channel
 *   +-- window cookie           window id and partition detection
 *   +-- originAllowed, readPartitionId, isWindowBroadcast, protocol types
 *   ```
 *
 * @example
 * A subdomain app
 * ```ts
 * import { createWindowTransport } from '@webkrnl/transport';
 *
 * const kernel = new Kernel(
 *   [...centralized, createWindowTransport({ hubUrl: 'https://example.com/__platform/hub.html' }), ...subsystems],
 *   { router: queue.router },
 * );
 * ```
 *
 * @example
 * Rendering the hub page at build time
 * ```ts
 * import { renderHubPage } from '@webkrnl/transport';
 *
 * const { html, csp } = await renderHubPage({ allowedOrigins: ['https://example.com', 'https://*.example.com'] });
 * ```
 *
 * @author MathAid
 */

export { createWindowClient } from './client';
export {
  channelLink,
  documentCookies,
  iframeLink,
  readWindowCookie,
  recordConnection,
  writeWindowCookie,
} from './hub.io';
export { DEFAULT_CHANNEL, HUB_TAG, WINDOW_COOKIE, WINDOW_TRANSPORT_ID } from './hub.const';
export {
  HubClientClosedError,
  HubConfigError,
  HubScopeError,
  HubUnavailableError,
} from './hub.error';
export {
  isHubMessage,
  isWindowBroadcast,
  isWindowMode,
  isWindowReach,
  isHubPartition,
  isWindowConnection,
  isRelayStatus,
  isWindowCookie,
  assertWindowCookie,
  assertHubMessage,
} from './hub.schema';
export type {
  IChannelLinkOptions,
  ICookieJar,
  IHubConfig,
  IHubLink,
  THubMessage,
  IHubPage,
  IHubPageOptions,
  THubPartition,
  IIframeLinkOptions,
  IIngestTarget,
  IRelayHost,
  IRelaySource,
  IWindowClient,
  IWindowClientOptions,
  IWindowTransportOptions,
  IWindowCookie,
  TWindowMode,
  TWindowReach,
  IWindowRelay,
  IWindowStatus,
  IWindowTransportControl,
  IWindowTransportData,
  TWindowConnection,
  TRelayStatus,
} from './hub.types';
export { hubMain, renderHubPage } from './page';
export { originAllowed, readPartitionId } from './shared';
export { createWindowTransport } from './transport';
export { createWindowCookie } from './hub.utils';
