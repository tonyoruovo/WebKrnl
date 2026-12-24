/**
 * @fileoverview
 * @summary The Settings subsystem: the preferences of the user and of the device, shared by every tab of the site.
 * @description
 * Implements docs/ARCHITECTURE.md §21.1 (amended proposal:
 * `old-docs/proposals/settings_PROPOSAL.md`). A setting is a definition (a default, a
 * check, a kind) and, after a change, a record (the value and the time of the
 * change). The records are persisted state, so they survive a reload.
 *
 * ```text
 *   set / update / reset
 *     --> check every value (RangeError)
 *     --> records (persisted) --> views.values, at once
 *     --> 'settings:changed' (Window) --> the Settings of every other tab: the newer record wins
 *     --> user settings: handlers.save(changes); a failure rolls the change back
 *
 *   a user signs in   --> handlers.load() --> the user settings of the server
 *   the user signs out --> the user settings go back to their defaults (ARCHITECTURE §5.1)
 *   this tab starts   --> 'settings:sync' --> other tabs answer 'settings:state' with their records
 *   ```
 *
 * @example
 * A data saver switch
 * ```ts
 * const { commands, views } = kernel.unit<ISettingsControl>('settings').control!;
 * saver.checked = views.values.getSnapshot().dataSaver as boolean;
 * saver.onchange = () => void commands.set('dataSaver', saver.checked);
 * ```
 *
 * @author MathAid
 */

import {
  defineSubsystem,
  watchSignOut,
  deriveView,
  type ISubsystemDefinition,
  deepFreeze,
  withFeatures,
} from '@webkrnl/core';
import { DEPENDENCY_KIND, IMPORTANCE, SCOPE, SUBSYSTEM_KIND } from '@webkrnl/core';

import { optimisticUpdate } from './optimistic/optimistic';
import {
  SETTINGS_ID,
  SETTINGS_CHANGED,
  SETTINGS_SYNC,
  SETTINGS_STATE,
  CONSENT_ID,
  WINDOW_TRANSPORT_ID,
  AUTH_ID,
} from './settings.const';
import { SettingValueError } from './settings.error';
import { isLocale } from './settings.schema';
import type {
  ISettingDefinition,
  TBandwidthMode,
  ISettingRecord,
  ISettingsOptions,
  ISettingsData,
  ISettingsControl,
  TSettingValue,
  IAuthLike,
  IConsentLike,
} from './settings.types';

/**
 * @summary The settings that every Settings has, as the proposal defines them.
 *
 * @description
 * `syncInterval` (ms, at least 1000, default 300 000), `bandwidthMode`
 * (default `FULL`) and `dataSaver` (default `false`) are `device` settings.
 * `locale` (a BCP 47 tag, or `null` to let the device decide) is a `user`
 * setting. Give a definition with the same key to change one.
 *
 * @example
 * Reading a default
 * ```ts
 * BUILT_IN_SETTINGS.bandwidthMode.default; // 'FULL'
 * ```
 *
 * @public
 */
export const BUILT_IN_SETTINGS: Readonly<Record<string, Readonly<ISettingDefinition>>> = deepFreeze(
  {
    syncInterval: {
      default: 300_000,
      validate: (value) => Number.isInteger(value) && (value as number) >= 1000,
    },
    bandwidthMode: {
      default: 'FULL' satisfies TBandwidthMode,
      validate: (value) => value === 'FULL' || value === 'CONSERVATIVE' || value === 'MINIMAL',
    },
    dataSaver: { default: false },
    locale: {
      default: null,
      kind: 'user',
      validate: (value) => value === null || isLocale(value),
    },
  },
);

/**
 * @summary The JSON type of a value: `null`, `array`, or the `typeof` result.
 * @param {unknown} value The value.
 * @returns {string} The type.
 * @internal
 */
function jsonType(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

/**
 * @summary Tells if a value is allowed for a definition.
 * @param {ISettingDefinition} definition The definition.
 * @param {unknown} value The value.
 * @returns {boolean} `true` when it is allowed.
 * @internal
 */
function allowed(definition: ISettingDefinition, value: unknown): boolean {
  if (value === undefined || (typeof value === 'number' && !Number.isFinite(value))) return false;
  if (definition.validate) return definition.validate(value);
  return jsonType(value) === jsonType(definition.default);
}

/**
 * @summary Tells if two values are the same JSON data.
 * @param {unknown} a One value.
 * @param {unknown} b The other.
 * @returns {boolean} `true` when they are equal.
 * @internal
 */
function same(a: unknown, b: unknown): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

/**
 * @summary Merges records from another tab: for each key, the newer record wins.
 *
 * @description
 * Returns the merged records and the incoming records that won. An incoming
 * record for a defined key whose value fails the check is ignored. Records
 * for keys without a definition are kept, so that a tab with a newer version
 * of the app does not lose them. On equal timestamps, the local record stays.
 *
 * @example
 * Example 1: A newer change from another tab
 * ```ts
 * mergeSettingRecords({}, [{ key: 'dataSaver', value: true, timestamp: 2 }], BUILT_IN_SETTINGS).applied.length; // 1
 * ```
 *
 * @example
 * Example 2: An older one loses
 * ```ts
 * mergeSettingRecords({ dataSaver: newer }, [older], BUILT_IN_SETTINGS).applied; // []
 * ```
 *
 * @param {Readonly<Record<string, ISettingRecord>>} local The records of this tab.
 * @param {readonly ISettingRecord[]} incoming The records from another tab.
 * @param {Readonly<Record<string, ISettingDefinition>>} definitions The definitions.
 * @returns {{ records: Record<string, ISettingRecord>; applied: ISettingRecord[] }} The merge and the records that won.
 *
 * @public
 */
export function mergeSettingRecords(
  local: Readonly<Record<string, ISettingRecord>>,
  incoming: readonly ISettingRecord[],
  definitions: Readonly<Record<string, ISettingDefinition>>,
): { records: Record<string, ISettingRecord>; applied: ISettingRecord[] } {
  const records = { ...local };
  const applied: ISettingRecord[] = [];
  for (const record of incoming) {
    if (typeof record?.key !== 'string' || typeof record.timestamp !== 'number') continue;
    const definition = definitions[record.key];
    if (definition && !allowed(definition, record.value)) continue;
    const current = records[record.key];
    if (current && current.timestamp >= record.timestamp) continue;
    records[record.key] = record;
    applied.push(record);
  }
  return { records, applied };
}

/**
 * @summary Creates the Settings subsystem.
 *
 * @description
 * Returns the subsystem definition (id {@linkcode SETTINGS_ID}, featurized,
 * Window scope). It requires Consent. Auth and the Window transport are
 * optional: with Auth, the user settings load at sign-in and return to their
 * defaults at sign-out; with the Window transport, every tab of the site
 * shares the settings.
 *
 * @example
 * Example 1: Registering
 * ```ts
 * new Kernel([...centralized, createWindowTransport({ hubUrl }), createConsent(), createSettings()], { router: queue.router, persistence });
 * ```
 *
 * @example
 * Example 2: Following a setting from another subsystem
 * ```ts
 * ctx.watch<ISettingsControl>('settings', (settings) => settings?.views.values.subscribe(apply));
 * ```
 *
 * @param {ISettingsOptions} [options] More definitions, the server handlers, and the clock.
 * @returns {ISubsystemDefinition<ISettingsData, ISettingsControl>} The subsystem.
 * @throws {SettingValueError} When a default fails the check of its own definition. It extends `RangeError`.
 *
 * @public
 */
export function createSettings(
  options: ISettingsOptions = {},
): ISubsystemDefinition<ISettingsData, ISettingsControl, keyof ISettingsData, typeof SETTINGS_ID> {
  // The `now` option wins. Otherwise `init` binds the clock of the kernel (CC-09).
  let now: () => number = options.now ?? Date.now;
  const definitions: Readonly<Record<string, ISettingDefinition>> = {
    ...BUILT_IN_SETTINGS,
    ...options.definitions,
  };
  for (const [key, definition] of Object.entries(definitions)) {
    if (!allowed(definition, definition.default)) {
      throw new SettingValueError(`The default of the setting "${key}" fails its own check.`);
    }
  }
  const keys = Object.keys(definitions);
  const isUser = (key: string) => definitions[key]?.kind === 'user';
  /**
   * @throws {SettingValueError} For a setting that does not exist, or a value or default that fails the check of its setting.
   */
  const definitionOf = (key: string) => {
    const definition = definitions[key];
    if (!definition) throw new SettingValueError(`Unknown setting "${key}".`);
    return definition;
  };

  // Shared by init and control: set in init, used by the commands.
  let load: () => Promise<void> = async () => {};
  let signedIn: () => boolean = () => true;

  return withFeatures(
    defineSubsystem({
      id: SETTINGS_ID,
      scope: SCOPE.WINDOW,
      kind: SUBSYSTEM_KIND.FEATURIZED,
      requires: [
        { target: CONSENT_ID },
        { target: WINDOW_TRANSPORT_ID, kind: DEPENDENCY_KIND.OPTIONAL },
        { target: AUTH_ID, kind: DEPENDENCY_KIND.OPTIONAL },
      ],
      subscribes: [SETTINGS_CHANGED, SETTINGS_SYNC, SETTINGS_STATE],
      state: {
        initial: { records: {}, saving: 0, lastError: null } as ISettingsData,
        policy: {
          records: { readable: true, persisted: true },
          saving: { readable: true },
          lastError: { readable: true },
        },
        version: 1,
      },
      init(ctx) {
        now = options.now ?? (() => ctx.now());
        ctx.port
          .send({ eventId: SETTINGS_SYNC, payload: null, importance: IMPORTANCE.MEDIUM })
          .catch((error: unknown) => ctx.report(error));

        // A sign-out raises the generation, so a load that it overtook is dropped.
        let generation = 0;
        let authRunning = false;
        let userId: string | null = null;

        load = async () => {
          const handler = options.handlers?.load;
          if (!handler) return;
          const started = generation;
          let values: Readonly<Record<string, TSettingValue>>;
          try {
            values = await handler();
          } catch (error) {
            ctx.state.update(
              (s) => void (s.lastError = (error as Error)?.message ?? String(error)),
            );
            ctx.report(error);
            return;
          }
          if (started !== generation) return;
          const timestamp = now();
          const loaded: ISettingRecord[] = [];
          for (const [key, value] of Object.entries(values ?? {})) {
            const definition = definitions[key];
            if (!definition || definition.kind !== 'user') continue;
            if (!allowed(definition, value)) {
              ctx.report(
                new RangeError(`The server sent a value that fails the check of "${key}".`),
              );
              continue;
            }
            loaded.push({ key, value, timestamp });
          }
          if (loaded.length === 0) return;
          ctx.state.update((s) => {
            for (const record of loaded) s.records[record.key] = record;
            s.lastError = null;
          });
          ctx.port
            .send({ eventId: SETTINGS_CHANGED, payload: loaded, importance: IMPORTANCE.MEDIUM })
            .catch((error: unknown) => ctx.report(error));
        };

        let stopView: (() => void) | undefined;
        const stopAuth = ctx.watch<IAuthLike>(AUTH_ID, (auth) => {
          stopView?.();
          stopView = undefined;
          authRunning = typeof auth?.views?.state?.subscribe === 'function';
          if (!authRunning) return;
          const read = () => {
            const { status, user } = auth!.views.state.getSnapshot();
            const id =
              status === 'AUTHENTICATED' || status === 'EXPIRED' ? (user?.id ?? null) : null;
            if (id !== null && id !== userId) {
              userId = id;
              void load();
            } else if (id === null) {
              userId = null;
            }
          };
          stopView = auth!.views.state.subscribe(read);
          read();
        });
        signedIn = () => !authRunning || userId !== null;

        const stopSignOut = watchSignOut(ctx, () => {
          generation++;
          // The user settings return to their defaults; the device settings stay (§5.1).
          ctx.state.update((s) => {
            for (const key of Object.keys(s.records)) if (isUser(key)) delete s.records[key];
          });
        });

        return () => {
          stopSignOut();
          stopAuth();
          stopView?.();
          load = async () => {};
          signedIn = () => true;
        };
      },
      receive(packet, ctx) {
        const { eventId } = packet.header;
        if (eventId === SETTINGS_SYNC) {
          const mine = Object.values(ctx.state.get().records);
          if (mine.length === 0) return;
          ctx.port
            .send({ eventId: SETTINGS_STATE, payload: mine, importance: IMPORTANCE.MEDIUM })
            .catch((error: unknown) => ctx.report(error));
          return;
        }
        // settings:changed or settings:state from another tab (a tab never hears its own).
        const incoming = packet.take();
        if (!Array.isArray(incoming)) return;
        const { records, applied } = mergeSettingRecords(
          ctx.state.get().records,
          incoming as ISettingRecord[],
          definitions,
        );
        if (applied.length > 0) ctx.state.update((s) => void (s.records = records));
      },
      control: (ctx) => {
        const consent = () => ctx.dependency<IConsentLike>(CONSENT_ID);
        const valueOf = (records: Readonly<Record<string, ISettingRecord>>, key: string) =>
          records[key] ? records[key].value : definitions[key]!.default;

        /** Writes records in this tab and sends them to the other tabs. */
        const write = (records: readonly ISettingRecord[]) => {
          ctx.state.update((s) => {
            for (const record of records) s.records[record.key] = record;
          });
          ctx.port
            .send({ eventId: SETTINGS_CHANGED, payload: records, importance: IMPORTANCE.MEDIUM })
            .catch((error: unknown) => ctx.report(error));
        };

        /**
         * @throws {SettingValueError} For a setting that does not exist, or a value or default that fails the check of its setting.
         */
        const update = (changes: Readonly<Record<string, TSettingValue>>): Promise<boolean> => {
          for (const [key, value] of Object.entries(changes)) {
            if (!allowed(definitionOf(key), value)) {
              throw new SettingValueError(`The value of the setting "${key}" fails its check.`);
            }
          }
          const before = ctx.state.get().records;
          const timestamp = now();
          const written: ISettingRecord[] = Object.entries(changes)
            .filter(([key, value]) => !same(valueOf(before, key), value))
            .map(([key, value]) => ({ key, value: structuredClone(value), timestamp }));
          if (written.length === 0) return Promise.resolve(true);

          const save = options.handlers?.save;
          const forServer = written.filter((record) => isUser(record.key));
          if (!save || forServer.length === 0 || !signedIn()) {
            write(written);
            return Promise.resolve(true);
          }
          ctx.state.update((s) => void s.saving++);
          return optimisticUpdate(
            () => write(written),
            () => save(Object.fromEntries(forServer.map((record) => [record.key, record.value]))),
            () => {
              // Roll back only the records that nobody changed since.
              const current = ctx.state.get().records;
              const at = now();
              const reverts = written
                .filter(
                  (record) => current[record.key] === record || same(current[record.key], record),
                )
                .map((record) => ({
                  key: record.key,
                  value: valueOf(before, record.key),
                  timestamp: at,
                }));
              if (reverts.length > 0) write(reverts);
            },
          ).then(
            () => {
              ctx.state.update((s) => {
                s.saving--;
                s.lastError = null;
              });
              return true;
            },
            (error: unknown) => {
              ctx.state.update((s) => {
                s.saving--;
                s.lastError = (error as Error)?.message ?? String(error);
              });
              ctx.report(error);
              return false;
            },
          );
        };

        const records$ = deriveView(ctx.state.readable, (s) => s.records ?? {});
        return {
          commands: {
            get: (key: string) => {
              definitionOf(key);
              return valueOf(ctx.state.get().records, key);
            },
            set: (key: string, value: TSettingValue) => update({ [key]: value }),
            update,
            reset: (resetKeys: readonly string[] = keys) =>
              update(Object.fromEntries(resetKeys.map((key) => [key, definitionOf(key).default]))),
            load: () => load(),
            keys: () => keys,
            isAnalyticsEnabled: () => consent()?.commands.isGranted('analytics') ?? false,
            enableAnalytics: () => consent()?.commands.grant('analytics') ?? false,
            disableAnalytics: () => consent()?.commands.revoke('analytics') ?? false,
          },
          views: {
            state: ctx.state.readable,
            values: deriveView(records$, (records) =>
              Object.fromEntries(keys.map((key) => [key, valueOf(records, key)])),
            ),
          },
        };
      },
    }),
    options.features,
  );
}
