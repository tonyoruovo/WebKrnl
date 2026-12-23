/**
 * @fileoverview
 * @module @webkrnl/translation
 * @summary The public API of `@webkrnl/translation`.
 * @description
 * Re-exports the Translation subsystem ({@linkcode createTranslation}), the
 * ICU MessageFormat parser and formatter, the locale rules, the processor
 * that compiles catalogs, and the types.
 *
 * ```text
 *   @webkrnl/translation
 *   +-- createTranslation      the subsystem: id 'translation', featurized, Tab scope
 *   +-- parseMessage, formatMessage, createFormatContext, escapeHtml, MessageSyntaxError   the ICU subset
 *   +-- resolveLocaleChain, canonicalLocale, textDirection                              the locale rules
 *   +-- compileCatalog, createCompileProcessor                                          the processor 'compile'
 *   +-- LOCALE_CHANGED, MISSING_KEY, CATALOG_COLLECTION, MissingTranslationError
 *   +-- types                  ITranslationControl, ITranslationData, ITranslationOptions, IMessageCatalog, ...
 *   ```
 *
 * @example
 * Registering it
 * ```ts
 * import { createTranslation } from '@webkrnl/translation';
 *
 * const kernel = new Kernel([...centralized, createTranslation({ supportedLocales: ['en', 'fr'], url: '/i18n/{locale}/{namespace}.json' })]);
 * ```
 *
 * @example
 * Formatting a message without the subsystem
 * ```ts
 * import { createFormatContext, formatMessage, parseMessage } from '@webkrnl/translation';
 *
 * formatMessage(parseMessage('{n, plural, one {# day} other {# days}}'), { n: 2 }, createFormatContext('en'));
 * ```
 *
 * @author MathAid
 */

export { compileCatalog, createCompileProcessor } from './compile';
export { createFormatContext, escapeHtml, formatMessage, parseMessage } from './icu';
export { canonicalLocale, resolveLocaleChain, textDirection } from './locale';
export {
  CATALOG_COLLECTION,
  LOCALE_CHANGED,
  MISSING_KEY,
  TRANSLATION_ID,
} from './translation.const';
export {
  CatalogFetchError,
  LocaleTagError,
  MessageSyntaxError,
  MissingTranslationError,
  TranslationNotRunningError,
} from './translation.error';
export { createTranslation } from './translation';
export type {
  IArgumentNode,
  ICompileRequest,
  ICompileResult,
  TCompiledMessage,
  IDateNode,
  IFormatContext,
  ILocaleChange,
  ILookupOptions,
  IMessageCatalog,
  TMessageNode,
  IMissingKey,
  INumberNode,
  IPluralNode,
  IPoundNode,
  ISelectNode,
  ITranslationControl,
  ITranslationData,
  ITranslationOptions,
  TDateNodeType,
  TCurrencyDisplay,
} from './translation.types';
export {
  isDateNodeType,
  isCurrencyDisplay,
  isMessageCatalog,
  assertMessageCatalog,
  isCompileRequest,
  assertCompileRequest,
  isLocaleChange,
  assertLocaleChange,
  isMissingKey,
  assertMissingKey,
} from './translation.schema';
export {
  createMessageCatalog,
  createCompileRequest,
  createLocaleChange,
  createMissingKey,
} from './translation.utils';
