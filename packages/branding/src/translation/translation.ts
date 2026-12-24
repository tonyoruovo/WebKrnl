/**
 * @fileoverview
 * @summary The Translation subsystem: localized messages and locale-aware formatting, offline.
 * @description
 * Implements docs/ARCHITECTURE.md §21.2 (amended proposal:
 * `old-docs/proposals/translation_PROPOSAL.md`). `t()` is synchronous, because
 * templates call it while they render. Catalogs load before, in the
 * background, and `views.state` tells the UI when to render again.
 *
 * ```text
 *   locale   setting 'locale' (Settings) --> navigator.languages --> defaultLocale
 *            matched against supportedLocales --> chain, e.g. ['fr-CA', 'fr', 'en']
 *
 *   catalog  (locale, namespace), first found:
 *            options.catalogs --> Storage 'translation.catalogs' --> options.load() --> options.url (Network, ETag)
 *            --> processor 'compile' (dedicated worker, or the main thread) --> registry (LRU, maxCatalogs)
 *            a catalog from Storage is checked again with its ETag in the background
 *
 *   t(key, params)   each locale of the chain, each namespace --> formatMessage
 *                    not found --> the key (or MissingTranslationError in strict mode),
 *                                  'translation:missing-key' once for each key and locale
 *   ```
 *
 * @example
 * Rendering a label
 * ```ts
 * const i18n = kernel.unit<ITranslationControl>('translation').control!;
 * label.textContent = i18n.commands.t('cart.items', { count: 3 });
 * ```
 *
 * @author MathAid
 */

import {
  defineSubsystem,
  type ISubsystemDefinition,
  type IProcessorDef,
  withFeatures,
} from '@webkrnl/core';
import { DEPENDENCY_KIND, IMPORTANCE, SCOPE, HOST_KIND, SUBSYSTEM_KIND } from '@webkrnl/core';

import { createCompileProcessor } from './compile/compile';
import { createFormatContext, formatMessage } from './icu/icu';
import { canonicalLocale, resolveLocaleChain, textDirection } from './locale/locale';
import {
  TRANSLATION_ID,
  LOCALE_CHANGED,
  MISSING_KEY,
  CATALOG_COLLECTION,
  SETTINGS_ID,
  STORAGE_ID,
  NETWORK_ID,
  COMPILE_PROCESSOR_ID,
  NUMBER_STYLE,
  LOCALE_SETTING,
} from './translation.const';
import {
  MissingTranslationError,
  CatalogFetchError,
  LocaleTagError,
  TranslationNotRunningError,
} from './translation.error';
import { browserLanguages, fetchJson, wait, startCompileWorker } from './translation.io';
import type {
  ITranslationOptions,
  ITranslationData,
  ITranslationControl,
  IMessageCatalog,
  ICompileRequest,
  ICompileResult,
  TCompiledMessage,
  IFormatContext,
  IEntry,
  IStoredCollection,
  ISettingsLike,
  IStoredCatalog,
  INetworkLike,
  ILocaleChange,
  IMissingKey,
  IStorageLike,
  TCurrencyDisplay,
} from './translation.types';

const idOf = (locale: string, namespace: string) => `${locale}/${namespace}`;

/**
 * @summary Creates the Translation subsystem.
 *
 * @description
 * Returns the subsystem definition (id {@linkcode TRANSLATION_ID},
 * featurized, Tab scope). Settings, Storage and Network are optional and
 * late-bound: with Settings, the setting `locale` chooses the locale; with
 * Storage, fetched catalogs work offline; with Network, catalog files come
 * through it (retries, the offline check), otherwise through `fetch`.
 *
 * @example
 * Example 1: Registering
 * ```ts
 * new Kernel([...centralized, createConsent(), createSettings(), createTranslation({ supportedLocales: ['en', 'fr'], url: '/i18n/{locale}/{namespace}.json' })], { router: queue.router });
 * ```
 *
 * @example
 * Example 2: Inline catalogs, for tests
 * ```ts
 * createTranslation({ catalogs: [{ locale: 'en', namespace: 'common', messages: { hi: 'Hi!' } }] });
 * ```
 *
 * @param {ITranslationOptions} [options] The locales, the catalog sources and the format rules.
 * @returns {ISubsystemDefinition<ITranslationData, ITranslationControl>} The subsystem.
 *
 * @public
 */
export function createTranslation(
  options: ITranslationOptions = {},
): ISubsystemDefinition<
  ITranslationData,
  ITranslationControl,
  keyof ITranslationData,
  typeof TRANSLATION_ID
> {
  const defaultLocale = canonicalLocale(options.defaultLocale) ?? 'en';
  const supported = [
    ...new Set(
      [...(options.supportedLocales ?? []), defaultLocale]
        .map(canonicalLocale)
        .filter((t): t is string => t !== null),
    ),
  ];
  const maxCatalogs = options.maxCatalogs ?? 50;
  const escape = options.escapeParams ?? true;
  const currency = options.currency ?? 'USD';
  const inline = new Map<string, IMessageCatalog>();
  for (const catalog of options.catalogs ?? []) {
    const locale = canonicalLocale(catalog.locale);
    if (locale) inline.set(idOf(locale, catalog.namespace), { ...catalog, locale });
  }
  const languages = options.languages ?? browserLanguages;
  const compile: IProcessorDef<ICompileRequest, ICompileResult> = {
    id: COMPILE_PROCESSOR_ID,
    job: 'scheduler',
    hosts: options.hosts ?? [HOST_KIND.DEDICATED, HOST_KIND.VIRTUAL],
    load: async () => createCompileProcessor(),
    dedicated: startCompileWorker,
  };
  const initialChain = resolveLocaleChain([], supported, defaultLocale);

  // What init builds and control uses.
  let api: {
    lookup(key: string, namespace?: string): { message: TCompiledMessage; locale: string } | null;
    missed(key: string): void;
    context(locale: string): IFormatContext;
    setLocale(locale: string | null): Promise<void>;
    load(namespace: string): Promise<void>;
    unload(namespace: string): void;
    add(catalog: IMessageCatalog): Promise<void>;
    ready(): Promise<void>;
    missing(): string[];
  } | null = null;

  return withFeatures(
    defineSubsystem({
      id: TRANSLATION_ID,
      scope: SCOPE.TAB,
      kind: SUBSYSTEM_KIND.FEATURIZED,
      requires: [
        { target: SETTINGS_ID, kind: DEPENDENCY_KIND.OPTIONAL },
        { target: STORAGE_ID, kind: DEPENDENCY_KIND.OPTIONAL },
        { target: NETWORK_ID, kind: DEPENDENCY_KIND.OPTIONAL },
      ],
      processors: [compile],
      state: {
        initial: {
          locale: initialChain[0]!,
          chain: initialChain,
          direction: textDirection(initialChain[0]!),
          namespaces: [...(options.namespaces ?? ['common'])],
          loading: 0,
          revision: 0,
          missing: 0,
          lastError: null,
          compiler: null,
        } as ITranslationData,
        policy: {
          locale: { readable: true },
          chain: { readable: true },
          direction: { readable: true },
          namespaces: { readable: true },
          loading: { readable: true },
          revision: { readable: true },
          missing: { readable: true },
          lastError: { readable: true },
          compiler: { readable: true },
        },
      },
      async init(ctx) {
        const processor = ctx.processor<ICompileRequest, ICompileResult>(COMPILE_PROCESSOR_ID);
        const showHost = () => {
          const host = processor.status.getSnapshot().host;
          if (ctx.state.get().compiler !== host) ctx.state.update((s) => void (s.compiler = host));
        };
        const stopHost = processor.status.subscribe(showHost);
        showHost();
        const registry = new Map<string, IEntry>();
        const inFlight = new Map<string, Promise<void>>();
        const missing = new Set<string>();
        const contexts = new Map<string, IFormatContext>();
        let override: string | null = null; // the locale without Settings
        let collection: IStoredCollection | null = null;
        let idle: Promise<void> = Promise.resolve();
        let stopped = false;

        const settings = () => ctx.dependency<ISettingsLike>(SETTINGS_ID);
        const preferred = (): (string | null | undefined)[] => {
          const fromSettings = settings();
          const chosen = fromSettings?.commands.keys().includes(LOCALE_SETTING)
            ? (fromSettings.commands.get(LOCALE_SETTING) as string | null)
            : override;
          return [chosen, ...languages()];
        };

        const fail = (error: unknown) => {
          ctx.state.update((s) => void (s.lastError = (error as Error)?.message ?? String(error)));
          ctx.report(error);
        };

        const register = async (
          locale: string,
          namespace: string,
          messages: Readonly<Record<string, string>>,
          version?: string | number,
        ) => {
          const result = await processor.call({ messages });
          if (stopped) return;
          for (const { key, message } of result.errors) {
            ctx.report(
              new Error(
                `The message "${key}" of ${idOf(locale, namespace)} is not valid: ${message}`,
              ),
            );
          }
          registry.set(idOf(locale, namespace), {
            messages: result.messages,
            version,
            usedAt: Date.now(),
          });
          evict();
          ctx.state.update((s) => void s.revision++);
        };

        /** Removes the least recently used catalogs that the chain does not need now. */
        const evict = () => {
          if (registry.size <= maxCatalogs) return;
          const { chain, namespaces } = ctx.state.get();
          const needed = new Set(chain.flatMap((l) => namespaces.map((n) => idOf(l, n))));
          const candidates = [...registry.entries()]
            .filter(([id]) => !needed.has(id))
            .sort((a, b) => a[1].usedAt - b[1].usedAt);
          while (registry.size > maxCatalogs && candidates.length > 0) {
            registry.delete(candidates.shift()![0]);
          }
        };

        /**
         * @throws {CatalogFetchError} When the catalog server answers with an error status.
         */
        const fetchCatalog = async (
          locale: string,
          namespace: string,
          etag?: string,
        ): Promise<{ catalog: IStoredCatalog } | 'not-modified' | null> => {
          const url = options
            .url!.replaceAll('{locale}', encodeURIComponent(locale))
            .replaceAll('{namespace}', encodeURIComponent(namespace));
          const headers: Record<string, string> = etag ? { 'If-None-Match': etag } : {};
          const network = ctx.dependency<INetworkLike>(NETWORK_ID);
          let status: number;
          let data: unknown;
          let tag: string | undefined;
          if (network) {
            const response = await network.commands.request({
              url,
              headers,
              responseType: 'json',
              allowErrorStatus: true,
              background: true,
              importance: IMPORTANCE.LOW,
            });
            status = response.status;
            data = response.data;
            tag = response.headers.etag;
          } else {
            ({ status, data, tag } = await fetchJson(url, headers));
          }
          if (status === 304) return 'not-modified';
          if (status === 404) return null;
          if (status < 200 || status >= 300) throw new CatalogFetchError(url, status);
          const body = (data ?? {}) as {
            messages?: Record<string, string>;
            version?: string | number;
          };
          const messages =
            body.messages && typeof body.messages === 'object'
              ? body.messages
              : (body as Record<string, string>);
          return { catalog: { messages, version: body.version, etag: tag } };
        };

        /** Checks a catalog from Storage against the server, in the background. */
        const revalidate = (locale: string, namespace: string, stored: IStoredCatalog) => {
          fetchCatalog(locale, namespace, stored.etag)
            .then(async (result) => {
              if (!result || result === 'not-modified' || stopped) return;
              await register(locale, namespace, result.catalog.messages, result.catalog.version);
              await collection?.set(idOf(locale, namespace), result.catalog);
            })
            .catch(() => {}); // Offline, or the server is down: the stored catalog stays.
        };

        /** Loads one catalog, from the first source that has it. */
        const ensure = (locale: string, namespace: string): Promise<void> => {
          const id = idOf(locale, namespace);
          if (registry.has(id)) return Promise.resolve();
          const running = inFlight.get(id);
          if (running) return running;
          const task = (async () => {
            const fromOptions = inline.get(id);
            if (fromOptions)
              return register(locale, namespace, fromOptions.messages, fromOptions.version);
            const stored = await collection?.get(id).catch(() => undefined);
            if (stored) {
              await register(locale, namespace, stored.messages, stored.version);
              if (options.url) revalidate(locale, namespace, stored);
              return;
            }
            if (options.load) {
              const loaded = await options.load(locale, namespace);
              if (loaded) return register(locale, namespace, loaded.messages, loaded.version);
            }
            if (options.url) {
              const result = await fetchCatalog(locale, namespace);
              if (result && result !== 'not-modified') {
                await register(locale, namespace, result.catalog.messages, result.catalog.version);
                await collection
                  ?.set(id, result.catalog)
                  .catch((error: unknown) => ctx.report(error));
              }
            }
          })()
            .catch(fail)
            .finally(() => inFlight.delete(id));
          inFlight.set(id, task);
          return task;
        };

        /** Loads what the current chain and namespaces need. */
        const loadAll = (pairs: Array<[string, string]>) => {
          if (pairs.length === 0) return idle;
          ctx.state.update((s) => void s.loading++);
          const run = Promise.all(pairs.map(([l, n]) => ensure(l, n))).then(() => {
            if (!stopped) ctx.state.update((s) => void s.loading--);
          });
          idle = Promise.all([idle, run]).then(() => {});
          return run;
        };

        /** Resolves the chain again, and loads its catalogs. */
        const refresh = () => {
          const chain = resolveLocaleChain(preferred(), supported, defaultLocale);
          const before = ctx.state.get();
          const locale = chain[0]!;
          if (chain.join() !== before.chain.join()) {
            const direction = textDirection(locale);
            ctx.state.update((s) => {
              s.chain = chain;
              s.locale = locale;
              s.direction = direction;
            });
            if (locale !== before.locale) {
              const change: ILocaleChange = {
                oldLocale: before.locale,
                newLocale: locale,
                direction,
              };
              ctx.port
                .send({ eventId: LOCALE_CHANGED, payload: change, importance: IMPORTANCE.HIGH })
                .catch((error: unknown) => ctx.report(error));
            }
          }
          const { namespaces } = ctx.state.get();
          return loadAll(chain.flatMap((l) => namespaces.map((n): [string, string] => [l, n])));
        };

        api = {
          lookup(key, namespace) {
            const { chain, namespaces } = ctx.state.get();
            for (const locale of chain) {
              for (const ns of namespace ? [namespace] : namespaces) {
                const entry = registry.get(idOf(locale, ns));
                const message = entry?.messages[key];
                if (entry && message) {
                  entry.usedAt = Date.now();
                  return { message, locale };
                }
              }
            }
            return null;
          },
          missed(key) {
            const locale = ctx.state.get().locale;
            const id = `${key} (${locale})`;
            if (missing.has(id)) return;
            missing.add(id);
            ctx.state.update((s) => void (s.missing = missing.size));
            const payload: IMissingKey = { key, locale };
            ctx.port
              .send({ eventId: MISSING_KEY, payload, importance: IMPORTANCE.LOW })
              .catch((error: unknown) => ctx.report(error));
          },
          context(locale) {
            let context = contexts.get(locale);
            if (!context)
              contexts.set(locale, (context = createFormatContext(locale, { escape, currency })));
            return context;
          },
          async setLocale(locale) {
            if (locale !== null && canonicalLocale(locale) === null) {
              throw new LocaleTagError(locale);
            }
            const fromSettings = settings();
            if (fromSettings?.commands.keys().includes(LOCALE_SETTING)) {
              await fromSettings.commands.set(
                LOCALE_SETTING,
                locale === null ? null : canonicalLocale(locale),
              );
            } else {
              override = locale === null ? null : canonicalLocale(locale);
            }
            await refresh();
          },
          async load(namespace) {
            if (!ctx.state.get().namespaces.includes(namespace)) {
              ctx.state.update((s) => void s.namespaces.push(namespace));
            }
            await refresh();
          },
          unload(namespace) {
            ctx.state.update(
              (s) => void (s.namespaces = s.namespaces.filter((n) => n !== namespace)),
            );
            let removed = false;
            for (const id of [...registry.keys()]) {
              if (id.endsWith(`/${namespace}`)) removed = registry.delete(id) || removed;
            }
            if (removed) ctx.state.update((s) => void s.revision++);
          },
          async add(catalog) {
            const locale = canonicalLocale(catalog.locale);
            if (!locale) throw new LocaleTagError(catalog.locale);
            inline.set(idOf(locale, catalog.namespace), { ...catalog, locale });
            await register(locale, catalog.namespace, catalog.messages, catalog.version);
          },
          ready: async () => {
            let seen: Promise<void> | null = null;
            while (seen !== idle) {
              seen = idle;
              await idle;
            }
          },
          missing: () => [...missing],
        };

        // Use Storage when it runs, and follow the setting 'locale'. The watches
        // call back at once; the first refresh waits until both are set up.
        let watching = false;
        const stopStorage = ctx.watch<IStorageLike>(STORAGE_ID, (storage) => {
          collection =
            typeof storage?.commands?.collection === 'function'
              ? storage.commands.collection({ name: CATALOG_COLLECTION, encrypt: false })
              : null;
          if (collection && watching) void refresh(); // Catalogs that could not load may be in Storage.
        });
        let stopValues: (() => void) | undefined;
        const stopSettings = ctx.watch<ISettingsLike>(SETTINGS_ID, (next) => {
          stopValues?.();
          stopValues = undefined;
          if (typeof next?.views?.values?.subscribe === 'function') {
            let last = next.commands.keys().includes(LOCALE_SETTING)
              ? next.commands.get(LOCALE_SETTING)
              : null;
            stopValues = next.views.values.subscribe(() => {
              const value = next.views.values.getSnapshot().locale;
              if (value === last) return;
              last = value;
              void refresh();
            });
          }
          if (watching) void refresh();
        });
        watching = true;

        // A slow catalog server must not hold the boot.
        const startWait = wait(options.startWaitMs ?? 2000);
        await Promise.race([refresh(), startWait.done]);
        startWait.cancel();
        return () => {
          stopped = true;
          stopHost();
          stopSettings();
          stopStorage();
          stopValues?.();
          api = null;
        };
      },
      control: (ctx) => {
        /**
         * @throws {TranslationNotRunningError} When a command needs the running subsystem and Translation does not run.
         */
        const running = () => {
          if (!api) throw new TranslationNotRunningError();
          return api;
        };
        const locale = () => ctx.state.get().locale;
        const context = () => running().context(locale());
        /**
         * @throws {MissingTranslationError} When `t()` meets a missing key in strict mode.
         */
        const t = (
          key: string,
          params: Readonly<Record<string, unknown>> = {},
          lookupOptions: { namespace?: string } = {},
        ) => {
          const found = running().lookup(key, lookupOptions.namespace);
          if (!found) {
            running().missed(key);
            if (options.strict) throw new MissingTranslationError(key, locale());
            return key;
          }
          try {
            return formatMessage(found.message, params, running().context(found.locale));
          } catch (error) {
            ctx.report(error);
            return key;
          }
        };
        return {
          commands: {
            t,
            has: (key: string, lookupOptions: { namespace?: string } = {}) =>
              running().lookup(key, lookupOptions.namespace) !== null,
            setLocale: (next: string | null) => running().setLocale(next),
            loadNamespace: (namespace: string) => running().load(namespace),
            unloadNamespace: (namespace: string) => running().unload(namespace),
            addCatalog: (catalog: IMessageCatalog) => running().add(catalog),
            ready: () => running().ready(),
            missingKeys: () => running().missing(),
            formatNumber: (value: number | bigint, o: Intl.NumberFormatOptions = {}) =>
              context().number(o).format(value),
            formatCurrency: (
              value: number,
              code = currency,
              display: TCurrencyDisplay = 'symbol',
            ) =>
              context()
                .number({ style: NUMBER_STYLE.CURRENCY, currency: code, currencyDisplay: display })
                .format(value),
            formatDate: (
              value: Date | number | string,
              o: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
            ) =>
              context()
                .date(o)
                .format(value instanceof Date ? value : new Date(value)),
            formatRelativeTime: (
              value: number,
              unit: Intl.RelativeTimeFormatUnit,
              o: Intl.RelativeTimeFormatOptions = { numeric: 'auto' },
            ) => new Intl.RelativeTimeFormat(locale(), o).format(value, unit),
            formatList: (items: readonly string[], o: Intl.ListFormatOptions = {}) =>
              new Intl.ListFormat(locale(), o).format(items),
            compare: (a: string, b: string) => new Intl.Collator(locale()).compare(a, b),
          },
          views: { state: ctx.state.readable },
        };
      },
    }),
    options.features,
  );
}
