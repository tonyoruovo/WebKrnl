/**
 * @fileoverview
 * @summary The orchestrator: one call that boots a chosen set of WebKrnl subsystems, wired together.
 * @description
 * Implements docs/ARCHITECTURE.md §22.2. Each subsystem package leaves some
 * wiring to the app: the Queue router, the fan-out of the Notification
 * Center, the kernel persistence, the appearance settings. The platform does
 * it once, with the defaults of the design.
 *
 * ```text
 *   createPlatform({ appName, state: {...}, security: { auth: {...} }, branding: {...}, units })
 *     always    State (Device always in), Queue + Notification Center (router, fan-out), Logger
 *     default   window (hub), crypto, storage, consent, settings, network, sync, translation, design-system
 *     on demand auth (handlers), realtime (url), analytics (endpoint or send)
 *     wiring    persistence = createStatePersistence('<appName>-state'), APPEARANCE_SETTINGS in Settings,
 *               onError, the route source; then the units of the app
 *   platform.start() --> kernel.start(); platform.unit('state/settings') --> SettingsControl
 *   platform.controls['state/settings'] --> SettingsControl | undefined (a known unit, ARCHITECTURE §24.3)
 *   platform.load(unit) / platform.unload(id) --> kernel.load / kernel.unload (§24.2)
 *   ```
 *
 * @example
 * A shop
 * ```ts
 * const platform = createPlatform({ appName: 'shop', branding: { translation: { supportedLocales: ['en', 'fr'] } } });
 * await platform.start();
 * platform.unit('state/settings')?.commands.set('dataSaver', true);
 * ```
 *
 * @author MathAid
 */

import {
  APPEARANCE_SETTINGS,
  BRANDING_ID,
  DESIGN_SYSTEM_ID,
  TRANSLATION_ID,
  createBranding,
} from '@webkrnl/branding';
import { Kernel, type IControlInterface, type ISubsystemDefinition } from '@webkrnl/core';
import { LOG_LEVEL } from '@webkrnl/core';
import {
  ANALYTICS_ID,
  DIAGNOSTICS_ID,
  LOGGER_ID,
  createDiagnostics,
  type ILoggerControl,
} from '@webkrnl/diagnostics';
import { AUTH_ID, CONSENT_ID, CRYPTO_ID, SECURITY_ID, createSecurity } from '@webkrnl/security';
import {
  DEVICE_ID,
  SETTINGS_ID,
  STATE_ID,
  STORAGE_ID,
  SYNC_ID,
  createState,
  createStatePersistence,
} from '@webkrnl/state';
import {
  NETWORK_ID,
  NOTIFICATION_ID,
  QUEUE_ID,
  REALTIME_ID,
  TRANSPORT_ID,
  WINDOW_TRANSPORT_ID,
  createTransport,
} from '@webkrnl/transport';

import { PlatformUnitIdError } from './platform.error';
import { hasIndexedDB, hasPageLocation } from './platform.io';
import type { IPlatformOptions, IPlatform } from './platform.types';

/** The ids of the catalogue, which the units of the app must not use. */
let catalogIds: readonly string[] | undefined;

/** The ids of the subsystems of the catalogue, the members of the groups by full id. */
let catalogUnitIds: readonly string[] | undefined;

/**
 * @summary Returns the ids of the catalogue, which the units of the app must not use.
 * @description Created on first use, then kept (C-06).
 * @returns {readonly string[]} The value.
 */
function catalogIdList(): readonly string[] {
  return (catalogIds ??= [STATE_ID, SECURITY_ID, TRANSPORT_ID, DIAGNOSTICS_ID, BRANDING_ID]);
}

/**
 * @summary Returns the ids of the subsystems of the catalogue: the members of the groups by full id.
 * @description They are the keys of `platform.controls`. Created on first use, then kept (C-06).
 * @returns {readonly string[]} The value.
 */
function catalogUnitIdList(): readonly string[] {
  const groups: Readonly<Record<string, readonly string[]>> = {
    [STATE_ID]: [DEVICE_ID, SETTINGS_ID, STORAGE_ID, SYNC_ID],
    [SECURITY_ID]: [AUTH_ID, CRYPTO_ID, CONSENT_ID],
    [BRANDING_ID]: [DESIGN_SYSTEM_ID, TRANSLATION_ID],
    [DIAGNOSTICS_ID]: [LOGGER_ID, ANALYTICS_ID],
    [TRANSPORT_ID]: [QUEUE_ID, NOTIFICATION_ID, WINDOW_TRANSPORT_ID, REALTIME_ID, NETWORK_ID],
  };
  return (catalogUnitIds ??= catalogIdList().flatMap((id) =>
    groups[id] ? groups[id].map((member) => `${id}/${member}`) : [id],
  ));
}

/**
 * @summary Lists the subsystems of some definitions: each one, and the members of a group by full id.
 * @param {readonly ISubsystemDefinition[]} definitions The definitions.
 * @returns {string[]} The ids.
 */
function subsystemIds(definitions: readonly ISubsystemDefinition[]): string[] {
  return definitions.flatMap((definition) => [
    definition.id,
    ...(definition.group ? (definition.features ?? []).map((m) => `${definition.id}/${m.id}`) : []),
  ]);
}

/** The options of a subsystem that is on by default: `undefined` and `true` mean the defaults. */
function on<T extends object>(value: boolean | T | undefined): T | null {
  if (value === false) return null;
  return value === true || value === undefined ? ({} as T) : value;
}

/**
 * @summary Creates a platform: a kernel with the chosen subsystems, wired together.
 *
 * @description
 * Nothing starts until `start()`. The subsystems start in the order of the
 * design (ARCHITECTURE §12): the centralized ones first, then the others in
 * dependency order.
 *
 * @example
 * Example 1: The defaults
 * ```ts
 * const platform = createPlatform({ appName: 'notes' });
 * await platform.start();
 * ```
 *
 * @example
 * Example 2: Tests in Node, without persistence or a route source
 * ```ts
 * createPlatform({ persistence: false, routes: null, security: { crypto: false }, state: { storage: { hosts: ['virtual'], keys: null } } });
 * ```
 *
 * @example
 * Example 3: The typed controls of the units of the app
 * ```ts
 * const platform = createPlatform({ units: [cart] });
 * platform.controls.cart; // TCartControl | undefined
 * ```
 *
 * @template TUnits The units of the app, inferred from `options.units`.
 * @template TOptional The controls of the units that the app can load later, by id.
 * @param {IPlatformOptions<TUnits>} [options] The subsystems and their options, and the units of the app.
 * @returns {IPlatform<TUnits, TOptional>} The platform.
 * @throws {PlatformUnitIdError} When a unit of the app has the id of a subsystem of the catalogue. It extends `RangeError`.
 * @throws {CentralizedDisableError} When `kernel.disabled` lists a centralized subsystem.
 *
 * @public
 */
export function createPlatform<
  const TUnits extends readonly ISubsystemDefinition[] = readonly [],
  TOptional extends object = Record<never, never>,
>(options: IPlatformOptions<TUnits> = {}): IPlatform<TUnits, TOptional> {
  const appName = options.appName ?? 'app';
  /**
   * @throws {PlatformUnitIdError} When the id is the id of a subsystem of the catalogue.
   */
  const assertAppId = (id: string) => {
    if (catalogIdList().includes(id)) throw new PlatformUnitIdError(id);
  };
  for (const unit of options.units ?? []) assertAppId(unit.id);

  const { state: stateOptions = {}, security: securityOptions = {} } = options;
  const { transport: transportOptions = {}, diagnostics: diagnosticsOptions = {} } = options;
  const { branding: brandingOptions = {} } = options;
  // The Window transport needs an origin: the page's, or one in the options (Node).
  const hub =
    transportOptions.hub === undefined && !hasPageLocation() ? null : on(transportOptions.hub);
  const network = on(transportOptions.network);
  // The Transport group (ARCHITECTURE §26.3): the Queue routes every packet of the kernel.
  const transport = createTransport({
    ...(transportOptions.queue ? { queue: transportOptions.queue } : {}),
    ...(transportOptions.notification ? { notification: transportOptions.notification } : {}),
    ...(hub ? { hub } : {}),
    ...(transportOptions.realtime ? { realtime: transportOptions.realtime } : {}),
    network: network ?? false,
    ...(transportOptions.features ? { features: transportOptions.features } : {}),
  });
  const designSystem = on(brandingOptions.designSystem);
  const crypto = on(securityOptions.crypto);
  const storage = on(stateOptions.storage);
  const settings = on(stateOptions.settings);
  const sync = on(stateOptions.sync);
  // Storage encrypts with the keys of Crypto: the same source and the same key store (§18.1).
  // Without IndexedDB (Node), keys live in memory and cannot be shared: Storage does not encrypt.
  const keys = !crypto
    ? undefined
    : !hasIndexedDB()
      ? null
      : {
          source: crypto.keys ?? { kind: 'device' as const },
          database: crypto.database ?? `${appName}-keys`,
        };
  // The State group (ARCHITECTURE §26.3): Device is always in, the other members can be off.
  const state = createState({
    ...(stateOptions.device ? { device: stateOptions.device } : {}),
    settings: settings
      ? {
          ...settings,
          definitions: { ...(designSystem ? APPEARANCE_SETTINGS : {}), ...settings.definitions },
        }
      : false,
    storage: storage ? { database: `${appName}-data`, keys, ...storage } : false,
    sync: sync ?? false,
    ...(stateOptions.features ? { features: stateOptions.features } : {}),
  });
  const units: ISubsystemDefinition[] = [
    state as ISubsystemDefinition,
    transport.subsystem as ISubsystemDefinition,
    // The Diagnostics group (ARCHITECTURE §26.3): the Logger always, Analytics with its options.
    createDiagnostics({
      ...(diagnosticsOptions.logger ? { logger: diagnosticsOptions.logger } : {}),
      ...(diagnosticsOptions.analytics ? { analytics: diagnosticsOptions.analytics } : {}),
      ...(diagnosticsOptions.features ? { features: diagnosticsOptions.features } : {}),
    }) as ISubsystemDefinition,
  ];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const add = (unit: ISubsystemDefinition<any, any> | null) => {
    if (unit) units.push(unit);
  };

  const consent = on(securityOptions.consent);
  const translation = on(brandingOptions.translation);

  // The Security group (ARCHITECTURE §26.3): Auth only with its options.
  add(
    createSecurity({
      ...(securityOptions.auth ? { auth: securityOptions.auth } : {}),
      crypto: crypto ? { database: `${appName}-keys`, ...crypto } : false,
      consent: consent ?? false,
      ...(securityOptions.features ? { features: securityOptions.features } : {}),
    }),
  );
  // The Branding group (ARCHITECTURE §26.3).
  add(
    createBranding({
      designSystem: designSystem ?? false,
      translation: translation ?? false,
      ...(brandingOptions.features ? { features: brandingOptions.features } : {}),
    }),
  );
  units.push(...(options.units ?? []));

  // The full id of the Logger, a member of the Diagnostics group: errors without a caller go to it.
  const loggerId = `${DIAGNOSTICS_ID}/${LOGGER_ID}`;
  const onError =
    options.onError ??
    ((error: unknown, unitId: string) => {
      console.error(`[webkrnl] ${unitId}:`, error);
      if (unitId === loggerId) return;
      try {
        kernel
          .unit<ILoggerControl>(loggerId)
          .control?.commands.log(LOG_LEVEL.ERROR, String((error as Error)?.message ?? error), {
            subsystemId: unitId,
          });
      } catch {
        // No kernel or no Logger yet, or the Logger cannot take it: the console has it.
      }
    });
  const persistence =
    options.persistence === false
      ? undefined
      : (options.persistence ?? createStatePersistence({ database: `${appName}-state` }));
  const kernel: Kernel = new Kernel(units, {
    ...options.kernel,
    router: transport.router,
    persistence,
    onError,
    ...(options.routes !== undefined ? { routes: options.routes } : {}),
  });

  const ids = new Set(subsystemIds(units));
  // The known units (ARCHITECTURE §24.3): the catalogue and the units of the options keep their property.
  const known = new Set([...catalogUnitIdList(), ...ids]);
  const controls: Record<string, IControlInterface | undefined> = {};
  const defineControl = (id: string) =>
    Object.defineProperty(controls, id, {
      get: () => (ids.has(id) ? kernel.unit(id).control : undefined),
      enumerable: true,
      configurable: true,
    });
  known.forEach(defineControl);

  let started: Promise<void> | null = null;
  let markReady: () => void = () => {};
  const ready = new Promise<void>((resolve) => (markReady = resolve));
  return {
    kernel,
    get ids() {
      return [...ids];
    },
    controls,
    ready,
    start() {
      started ??= kernel.start().then(markReady);
      return started;
    },
    stop: () => kernel.stop(),
    unit: <C>(id: string) => (ids.has(id) ? (kernel.unit(id).control as C | undefined) : undefined),
    async load(definition: ISubsystemDefinition) {
      assertAppId(definition.id);
      const handle = await kernel.load(definition);
      for (const id of subsystemIds([definition])) {
        ids.add(id);
        if (!known.has(id)) defineControl(id);
      }
      return handle;
    },
    async unload(id: string) {
      const removed = [...ids].filter((unit) => unit === id || unit.startsWith(`${id}/`));
      await kernel.unload(id);
      for (const unit of removed) {
        ids.delete(unit);
        if (!known.has(unit)) delete controls[unit];
      }
    },
  } as unknown as IPlatform<TUnits, TOptional>;
}
