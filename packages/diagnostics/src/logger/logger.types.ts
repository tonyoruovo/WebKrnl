/**
 * @fileoverview
 * @summary The types of `@webkrnl/diagnostics`.
 * @author MathAid
 */

import type {
  IControlInterface,
  IFingerprintTrail,
  IUnitDefinition,
  IView,
  TLogLevel,
} from '@webkrnl/core';

import type { EXPORT_FORMATS, TRACE_KINDS } from './logger.const';

/**
 * @summary The part of a Storage collection that the Logger uses.
 * @description The Logger does not import `@webkrnl/state`. Any control
 * with this shape works.
 * @public
 */
export interface IStoredLog {
  /**
   * @summary Writes an entry.
   * @example
   * Writing
   * ```ts
   * await stored.set(`${entry.sessionId}:${entry.id}`, entry);
   * ```
   * @param {string} key The key.
   * @param {ILogEntry} value The entry.
   * @returns {Promise<void>} Resolves when the entry is stored.
   */
  set(key: string, value: ILogEntry): Promise<void>;
  /**
   * @summary Returns the stored entries, oldest first.
   * @example
   * Reading
   * ```ts
   * const rows = await stored.entries();
   * ```
   * @returns {Promise<Array<{ key: string; value: ILogEntry }>>} The entries.
   */
  entries(): Promise<Array<{ key: string; value: ILogEntry }>>;
  /**
   * @summary Deletes every entry. The Logger calls it on sign-out (ARCHITECTURE §5.1).
   * @example
   * On sign-out
   * ```ts
   * await stored.clear();
   * ```
   * @returns {Promise<void>} Resolves when the entries are deleted.
   */
  clear(): Promise<void>;
}

/**
 * @summary The part of the Storage control that the Logger uses.
 * @example
 * Example 1: Watching Storage
 * ```ts
 * ctx.watch<ILogStorage>('storage', (storage) => storage?.commands.collection({ name: LOG_COLLECTION }));
 * ```
 * @example
 * Example 2: A fake for a test
 * ```ts
 * const storage: ILogStorage = { commands: { collection: () => fakeLog }, views: {} };
 * ```
 * @public
 */
export interface ILogStorage extends IControlInterface {
  /**
   * @summary The commands that the Logger uses.
   */
  readonly commands: {
    /**
     * @summary Returns a collection.
     * @example
     * Getting the log collection
     * ```ts
     * storage.commands.collection({ name: LOG_COLLECTION, maxEntries: 1000 });
     * ```
     * @param definition The name and the largest number of entries.
     * @returns {IStoredLog} The collection.
     */
    collection(definition: { name: string; maxEntries?: number }): IStoredLog;
  };
}

/**
 * @summary One log entry.
 *
 * @description
 * `id` is unique in the session. `subsystemId` and `componentId` say who
 * logged (`componentId` is a feature or `null`). `traceId` links the entry to
 * a packet's trace, or is `null`. `context` is the sanitized context, or
 * `null`. Entries are frozen.
 *
 * @example
 * Example 1: An entry
 * ```ts
 * // { id: 'log-7', level: 'WARN', message: 'Quota low', subsystemId: 'storage', componentId: 'idb',
 * //   timestamp: 1700000000000, sessionId: 's1', traceId: null, context: { used: 90 } }
 * ```
 *
 * @example
 * Example 2: Showing errors only
 * ```ts
 * entries.getSnapshot().filter((e) => LEVEL_RANK[e.level] >= LEVEL_RANK.ERROR);
 * ```
 *
 * @public
 */
export interface ILogEntry {
  /**
   * @summary The id of the entry, unique in the session, for example `log-7`.
   */
  readonly id: string;
  /**
   * @summary The level of the entry.
   */
  readonly level: TLogLevel;
  /**
   * @summary The text of the entry.
   */
  readonly message: string;
  /**
   * @summary The id of the subsystem that logged the entry.
   * @description The default is `app`.
   */
  readonly subsystemId: string;
  /**
   * @summary The feature that logged the entry, or `null`.
   */
  readonly componentId: string | null;
  /**
   * @summary The time of the entry, in Unix milliseconds.
   */
  readonly timestamp: number;
  /**
   * @summary The id of the session: one value for each run of the Logger.
   */
  readonly sessionId: string;
  /**
   * @summary The id of the trace that the entry belongs to, or `null`.
   * @description `trace(traceId)` returns the entry with the trails of the same trace.
   */
  readonly traceId: string | null;
  /**
   * @summary The sanitized context of the entry, or `null`.
   * @description The Logger removes the values of sensitive keys before it keeps the entry.
   */
  readonly context: Readonly<Record<string, unknown>> | null;
}

/**
 * @summary Who logged, and what to attach, for `commands.log`.
 *
 * @description
 * `subsystemId` defaults to `'app'`; `componentId` to `null`. `context` is
 * sanitized before it is kept. `traceId` links the entry to a trace (pass
 * `packet.header.metadata.traceId` from a `receive` handler).
 *
 * @example
 * Example 1: From a feature
 * ```ts
 * log('ERROR', 'Open failed', { subsystemId: 'storage', componentId: 'idb', context: { error } });
 * ```
 *
 * @example
 * Example 2: Inside a packet handler
 * ```ts
 * log('INFO', 'Pulled', { subsystemId: 'sync', traceId: packet.header.metadata.traceId });
 * ```
 *
 * @public
 */
export interface ILogOptions {
  /**
   * @summary The id of the subsystem that logs.
   * @description The default is `app`. The per-subsystem levels use this id.
   */
  readonly subsystemId?: string;
  /**
   * @summary The feature that logs, or `null`.
   * @description The default is `null`.
   */
  readonly componentId?: string | null;
  /**
   * @summary Data that explains the entry.
   * @description The Logger sanitizes a copy. The original object does not change.
   */
  readonly context?: Readonly<Record<string, unknown>>;
  /**
   * @summary The id of the trace that the entry belongs to.
   * @description In a `receive` handler, use `packet.header.metadata.traceId`.
   */
  readonly traceId?: string;
}

/**
 * @summary What a trace record follows: a packet, or a broadcast.
 * @public
 */
export type TTraceKind = (typeof TRACE_KINDS)[number];

/**
 * @summary A packet's trail, as the Logger keeps it.
 *
 * @description
 * `kind` is `packet` (settled by the Queue) or `broadcast` (fanned out by the
 * Notification Center; its trail has one entry per delivery). A broadcast
 * appears as both: the Queue settles it and the Notification Center fans it
 * out. `outcome` and `reason` are the recorder's. `timestamp` is when the
 * Logger received it.
 *
 * @example
 * Example 1: A failed request
 * ```ts
 * // { kind: 'packet', eventId: 'sync:pull', source: 'sync', outcome: 'failed', reason: 'HTTP 503', trail, ... }
 * ```
 *
 * @example
 * Example 2: Printing a trail
 * ```ts
 * console.table(record.trail.entries);
 * ```
 *
 * @public
 */
export interface ITraceRecord {
  /**
   * @summary Where the trail comes from.
   * @description `packet` is a packet that the Queue settled. `broadcast` is a fan-out of the Notification Center.
   */
  readonly kind: TTraceKind;
  /**
   * @summary The id of the packet.
   */
  readonly messageId: string;
  /**
   * @summary The id of the trace of the packet.
   */
  readonly traceId: string;
  /**
   * @summary The id of the event.
   */
  readonly eventId: string;
  /**
   * @summary The id of the subsystem that sent the packet.
   */
  readonly source: string;
  /**
   * @summary The result that the recorder gave, for example `completed` or `fanned-out`.
   */
  readonly outcome: string;
  /**
   * @summary Why the packet did not complete, or `null`.
   */
  readonly reason: string | null;
  /**
   * @summary The full fingerprint trail of the packet.
   */
  readonly trail: IFingerprintTrail;
  /**
   * @summary The time when the Logger got the record, in Unix milliseconds.
   */
  readonly timestamp: number;
}

/**
 * @summary Everything the Logger holds for one `traceId`: trails and entries, oldest first.
 *
 * @example
 * Example 1: Following a user action
 * ```ts
 * const { records, entries } = logger.commands.trace(traceId);
 * ```
 *
 * @example
 * Example 2: Was anything in the trace an error?
 * ```ts
 * trace.entries.some((e) => e.level === 'ERROR');
 * ```
 *
 * @public
 */
export interface ITrace {
  /**
   * @summary The id of the trace.
   */
  readonly traceId: string;
  /**
   * @summary The trails of the trace, oldest first.
   */
  readonly records: readonly ITraceRecord[];
  /**
   * @summary The log entries of the trace, oldest first.
   */
  readonly entries: readonly ILogEntry[];
}

/**
 * @summary Criteria for `commands.query` and `commands.export`; every field narrows the result.
 *
 * @description
 * `levels` and `subsystems` keep matching entries; `since` and `until` bound
 * the timestamp (inclusive); `traceId` keeps one trace; `text` keeps entries
 * whose message contains it (case-insensitive); `limit` keeps the newest N.
 *
 * @example
 * Example 1: Recent errors from Storage
 * ```ts
 * query({ levels: ['ERROR', 'FATAL'], subsystems: ['storage'], limit: 20 });
 * ```
 *
 * @example
 * Example 2: The last hour
 * ```ts
 * query({ since: Date.now() - 3_600_000 });
 * ```
 *
 * @public
 */
export interface ILogQuery {
  /**
   * @summary Keeps the entries with one of these levels.
   */
  readonly levels?: readonly TLogLevel[];
  /**
   * @summary Keeps the entries from one of these subsystems.
   */
  readonly subsystems?: readonly string[];
  /**
   * @summary Keeps the entries at or after this time, in Unix milliseconds.
   */
  readonly since?: number;
  /**
   * @summary Keeps the entries at or before this time, in Unix milliseconds.
   */
  readonly until?: number;
  /**
   * @summary Keeps the entries of one trace.
   */
  readonly traceId?: string;
  /**
   * @summary Keeps the entries whose message contains this text.
   * @description The match ignores case.
   */
  readonly text?: string;
  /**
   * @summary Keeps only the newest entries, up to this number.
   */
  readonly limit?: number;
}

/**
 * @summary A settled packet or a broadcast record, as the Queue and the Notification Center push them.
 * @description Only the fields the Logger reads. `deliveries` is present on broadcast records.
 * @public
 */
export interface IObservedPacket {
  /**
   * @summary The id of the packet.
   */
  readonly messageId: string;
  /**
   * @summary The id of the trace of the packet.
   */
  readonly traceId: string;
  /**
   * @summary The id of the event.
   */
  readonly eventId: string;
  /**
   * @summary The id of the subsystem that sent the packet.
   */
  readonly source: string;
  /**
   * @summary The result of the packet.
   */
  readonly outcome: string;
  /**
   * @summary Why the packet did not complete, or `null`.
   */
  readonly reason: string | null;
  /**
   * @summary The full fingerprint trail of the packet.
   */
  readonly trail: IFingerprintTrail;
  /**
   * @summary The deliveries of a broadcast.
   * @description Only broadcast records have them.
   */
  readonly deliveries?: readonly {
    /**
     * @summary The name of the subscriber.
     */
    readonly subscriber: string;
    /**
     * @summary The result of the delivery: `delivered`, `failed` or `skipped`.
     */
    readonly outcome: string;
    /**
     * @summary Why the delivery failed or was skipped, or `null`.
     */
    readonly reason: string | null;
  }[];
}

/**
 * @summary The part of the Queue's and the Notification Center's control interfaces the Logger uses.
 *
 * @example
 * Example 1: What the Logger calls
 * ```ts
 * const stop = source.commands.observe((packet) => record(packet));
 * ```
 *
 * @example
 * Example 2: A stand-in for tests
 * ```ts
 * const source: ITrailSource = { commands: { observe: () => () => {} }, views: {} };
 * ```
 *
 * @public
 */
export interface ITrailSource extends IControlInterface {
  /**
   * @summary The commands that the Logger uses.
   */
  readonly commands: {
    /**
     * @summary Calls an observer with each settled packet or broadcast record.
     * @param {(packet: IObservedPacket) => void} observer Called with each record.
     * @returns {() => void} Stops the observer.
     */
    observe(observer: (packet: IObservedPacket) => void): () => void;
  };
}

/**
 * @summary Options for {@linkcode createLogger}.
 *
 * @description
 * - `minLevel` (default `INFO`): the threshold until changed (the change is persisted).
 * - `maxEntries` (default 1000) and `maxTraces` (default 200): ring sizes.
 * - `sinkCapacity` (default 500): entries buffered until a sink is bound.
 * - `console` (default `false`): mirror entries at or above this level to the console.
 * - `sanitize`: extra patterns or depth for {@linkcode sanitize}.
 * - `sessionId`, `now`: replace the session id and the clock.
 *
 * @example
 * Example 1: Development
 * ```ts
 * createLogger({ minLevel: 'DEBUG', console: 'DEBUG' });
 * ```
 *
 * @example
 * Example 2: Also redacting card numbers
 * ```ts
 * createLogger({ sanitize: { patterns: [...DEFAULT_SENSITIVE_PATTERNS, 'card'] } });
 * ```
 *
 * @public
 */
export interface ILoggerOptions {
  /**
   * @summary The global level until `setLevel` changes it.
   * @description The default is `INFO`. A change with `setLevel` is persisted and wins over this option.
   */
  readonly minLevel?: TLogLevel;
  /**
   * @summary The number of entries that the Logger keeps.
   * @description The default is 1000.
   */
  readonly maxEntries?: number;
  /**
   * @summary The number of trace records that the Logger keeps.
   * @description The default is 200.
   */
  readonly maxTraces?: number;
  /**
   * @summary The number of entries that the Logger buffers until a sink is bound.
   * @description The default is 500.
   */
  readonly sinkCapacity?: number;
  /**
   * @summary Keeps entries in Storage when Storage runs, or `false` to keep them in memory only.
   * @description The default keeps the last 1000 entries of level `INFO` and higher,
   * in the collection `logger.entries`. `history()` reads them, also from earlier sessions.
   */
  readonly persist?:
    | {
        /**
         * @summary The largest number of stored entries. The default is 1000.
         */
        readonly maxEntries?: number;
        /**
         * @summary The lowest level to store. The default is `INFO`.
         */
        readonly minLevel?: TLogLevel;
      }
    | false;
  /**
   * @summary Writes the entries at or above this level to the console as well.
   * @description The default is `false`: no console output.
   */
  readonly console?: TLogLevel | false;
  /**
   * @summary Extra sensitive patterns, or another depth, for the sanitizer.
   */
  readonly sanitize?: ISanitizeOptions;
  /**
   * @summary The id of the session.
   * @description The default is `crypto.randomUUID()`.
   */
  readonly sessionId?: string;
  /**
   * @summary The clock, in Unix milliseconds.
   * @description The default is the clock of the kernel (`ctx.now()`).
   * @deprecated Give `now` to the kernel (`IKernelOptions.now`). The unit reads it with `ctx.now()`. This option still wins when it is set. A later release removes it (CC-09).
   */
  readonly now?: () => number;
  /**
   * @summary Extra features of the subsystem (ARCHITECTURE §24.5).
   * @description A feature brings its own state, processors and features. It
   * cannot replace a built-in feature (`FeatureConflictError`). To switch a
   * built-in feature off, use the kernel option `disabled`.
   */
  readonly features?: readonly IUnitDefinition[];
}

/**
 * @summary The Logger's state.
 *
 * @description
 * `minLevel` and `levels` (per-subsystem thresholds) are persisted.
 * `sessionId` identifies this run. `entries`, `traces` and `dropped` count
 * what the rings hold and what they evicted. `sinkBound` says whether entries
 * go to a sink or are buffered.
 *
 * @example
 * Example 1: A fresh logger
 * ```ts
 * // { minLevel: 'INFO', levels: {}, sessionId: 's1', entries: 0, traces: 0, dropped: 0, sinkBound: false }
 * ```
 *
 * @example
 * Example 2: Showing the threshold in a debug panel
 * ```ts
 * state.getSnapshot().minLevel;
 * ```
 *
 * @public
 */
export interface ILoggerData {
  /**
   * @summary The global level.
   * @description The kernel persists this key.
   */
  minLevel: TLogLevel;
  /**
   * @summary The level of each subsystem that has its own level.
   * @description The kernel persists this key.
   */
  levels: Record<string, TLogLevel>;
  /**
   * @summary The id of the session.
   */
  sessionId: string;
  /**
   * @summary The number of entries in the ring.
   */
  entries: number;
  /**
   * @summary The number of trace records in the ring.
   */
  traces: number;
  /**
   * @summary The number of entries that the ring removed because it was full.
   */
  dropped: number;
  /**
   * @summary Tells if a sink receives the entries.
   * @description When it is `false`, the Logger buffers the entries.
   */
  sinkBound: boolean;
}

/**
 * @summary The format of an export of the log.
 * @public
 */
export type TExportFormat = (typeof EXPORT_FORMATS)[number];

/**
 * @summary The Logger's control interface.
 *
 * @description
 * - `log(level, message, options)`: keeps an entry, returning it, or `null` when filtered out.
 * - `isEnabled(level, subsystemId)`: whether `log` would keep it (skip building costly context).
 * - `setLevel(level, subsystemId?)` / `resetLevel(subsystemId)`: the global or a per-subsystem threshold.
 * - `query(criteria)`, `trace(traceId)`, `export(format, criteria)`: read the log.
 * - `recordTrail(record)`: adds a trail from elsewhere (another tab, a server) to join by `traceId`.
 * - `clear()`: empties both rings.
 * - `bindSink(sink)` / `unbindSink()`: send entries to a sink (Storage, from M6), buffered until bound.
 *
 * Views: `state`, `entries` (oldest first) and `traces`.
 *
 * @example
 * Example 1: Quieter logs, but everything from Sync
 * ```ts
 * commands.setLevel('WARN');
 * commands.setLevel('DEBUG', 'sync');
 * ```
 *
 * @example
 * Example 2: A diagnostic bundle
 * ```ts
 * const text = commands.export('text', { since: Date.now() - 600_000 });
 * ```
 *
 * @public
 */
export interface ILoggerControl {
  /**
   * @summary The commands of the Logger.
   */
  readonly commands: {
    /**
     * @summary Keeps a log entry.
     * @description The Logger drops the entry when its level is below the
     * threshold. It sanitizes the context, then writes the entry to the ring, the
     * console mirror and the sink.
     * @example
     * Logging from a feature
     * ```ts
     * commands.log('WARN', 'Quota low', { subsystemId: 'storage', componentId: 'idb', context: { used } });
     * ```
     * @param {TLogLevel} level The level of the entry.
     * @param {string} message The text of the entry.
     * @param {ILogOptions} [options] The subsystem, feature, context and trace of the entry.
     * @returns {ILogEntry | null} The entry, or `null` when the level filtered it out.
     */
    log(level: TLogLevel, message: string, options?: ILogOptions): ILogEntry | null;
    /**
     * @summary Tells if `log` keeps an entry of this level from this subsystem.
     * @description Use it to skip building a costly context.
     * @example
     * Building context only when needed
     * ```ts
     * if (commands.isEnabled('DEBUG', 'sync')) commands.log('DEBUG', 'State', { subsystemId: 'sync', context: dump() });
     * ```
     * @param {TLogLevel} level The level.
     * @param {string} [subsystemId] The id of the subsystem. The default is `app`.
     * @returns {boolean} `true` when the entry is kept.
     */
    isEnabled(level: TLogLevel, subsystemId?: string): boolean;
    /**
     * @summary Sets the global level, or the level of one subsystem.
     * @description The kernel persists the levels.
     * @example
     * Quieter logs, except for Sync
     * ```ts
     * commands.setLevel('WARN');
     * commands.setLevel('DEBUG', 'sync');
     * ```
     * @param {TLogLevel} level The new level.
     * @param {string} [subsystemId] The subsystem. Without it, the global level changes.
     */
    setLevel(level: TLogLevel, subsystemId?: string): void;
    /**
     * @summary Removes the level of one subsystem, so it uses the global level again.
     * @example
     * Ending a debug session
     * ```ts
     * commands.resetLevel('sync');
     * ```
     * @param {string} subsystemId The subsystem.
     */
    resetLevel(subsystemId: string): void;
    /**
     * @summary Returns the entries that match the criteria, oldest first.
     * @example
     * The last errors from Storage
     * ```ts
     * commands.query({ levels: ['ERROR', 'FATAL'], subsystems: ['storage'], limit: 20 });
     * ```
     * @param {ILogQuery} [criteria] The criteria. Without them, all entries match.
     * @returns {ILogEntry[]} The matching entries.
     */
    query(criteria?: ILogQuery): ILogEntry[];
    /**
     * @summary Returns the trails and the entries of one trace.
     * @example
     * Following a user action
     * ```ts
     * const { records, entries } = commands.trace(traceId);
     * ```
     * @param {string} traceId The id of the trace.
     * @returns {ITrace} The trails and the entries, oldest first.
     */
    trace(traceId: string): ITrace;
    /**
     * @summary Returns the matching entries as JSON or as text.
     * @description The text format has one line for each entry (see {@linkcode formatEntry}).
     * @example
     * A diagnostic bundle of the last 10 minutes
     * ```ts
     * const text = commands.export('text', { since: Date.now() - 600_000 });
     * ```
     * @param {'json' | 'text'} format The format.
     * @param {ILogQuery} [criteria] The criteria. Without them, all entries are exported.
     * @returns {string} The export.
     */
    export(format: TExportFormat, criteria?: ILogQuery): string;
    /**
     * @summary Adds a trail from another tab or a server, to join it by `traceId`.
     * @example
     * Adding a trail that a server sent
     * ```ts
     * commands.recordTrail({ kind: 'packet', ...serverTrail });
     * ```
     * @param {Omit<ITraceRecord, 'timestamp'>} record The trail. The Logger sets the time.
     */
    recordTrail(record: Omit<ITraceRecord, 'timestamp'>): void;
    /**
     * @summary Removes all entries and all trace records.
     * @example
     * Clearing the log after an export
     * ```ts
     * commands.clear();
     * ```
     */
    clear(): void;
    /**
     * @summary Sends the buffered and the future entries to a sink.
     * @description Storage binds a sink from M6. If the sink throws while the
     * buffer drains, the Logger goes back to buffering and the promise rejects.
     * @example
     * Persisting the log
     * ```ts
     * await commands.bindSink((entry) => storage.commands.append('logs', entry));
     * ```
     * @param {(entry: ILogEntry) => void | Promise<void>} sink Receives each entry.
     * @returns {Promise<void>} Resolves after the buffer drains.
     */
    bindSink(sink: (entry: ILogEntry) => void | Promise<void>): Promise<void>;
    /**
     * @summary Stops the sink. New entries go to the buffer again.
     * @example
     * Unbinding when Storage stops
     * ```ts
     * commands.unbindSink();
     * ```
     */
    unbindSink(): void;
    /**
     * @summary Returns the stored entries, from this session and earlier sessions.
     * @description Without Storage, it returns the entries in memory.
     * @example
     * The errors of the last session
     * ```ts
     * const errors = (await commands.history()).filter((entry) => entry.level === 'ERROR');
     * ```
     * @param {number} [limit] The largest number of entries, newest kept.
     * @returns {Promise<ILogEntry[]>} The entries, oldest first.
     */
    history(limit?: number): Promise<ILogEntry[]>;
  };
  /**
   * @summary The views of the Logger.
   */
  readonly views: {
    /**
     * @summary The state of the Logger: levels, session and counters.
     */
    readonly state: IView<ILoggerData>;
    /**
     * @summary The entries in the ring, oldest first.
     */
    readonly entries: IView<readonly ILogEntry[]>;
    /**
     * @summary The trace records in the ring, oldest first.
     */
    readonly traces: IView<readonly ITraceRecord[]>;
  };
}

/**
 * @summary Options for {@linkcode sanitize}.
 *
 * @description
 * `patterns` are key fragments, matched case-insensitively anywhere in a key
 * (default {@linkcode DEFAULT_SENSITIVE_PATTERNS}). `maxDepth` is how deep
 * nested objects are copied; deeper ones become `'[Truncated]'` (default 6).
 *
 * @example
 * Example 1: Also redacting card numbers
 * ```ts
 * const options: ISanitizeOptions = { patterns: [...DEFAULT_SENSITIVE_PATTERNS, 'card'] };
 * ```
 *
 * @example
 * Example 2: Shallow copies only
 * ```ts
 * sanitize(context, { maxDepth: 1 });
 * ```
 *
 * @public
 */
export interface ISanitizeOptions {
  /**
   * @summary The key fragments to treat as sensitive.
   * @description The match ignores case and looks anywhere in the key. The default is {@linkcode DEFAULT_SENSITIVE_PATTERNS}.
   */
  readonly patterns?: readonly string[];
  /**
   * @summary The depth up to which nested objects are copied.
   * @description Deeper objects become `[Truncated]`. The default is 6.
   */
  readonly maxDepth?: number;
}

/**
 * @summary Any function value, as `sanitize` sees it.
 * @internal
 */
export type TAnyFunction = (...args: never[]) => unknown;
