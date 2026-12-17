/**
 * @fileoverview
 * @summary The errors of `@webkrnl/translation`.
 * @author MathAid
 */

/**
 * @summary The error for a message that is not valid ICU MessageFormat.
 *
 * @example
 * Example 1: A missing brace
 * ```ts
 * parseMessage('Hello, {name'); // throws MessageSyntaxError: Missing "}" at 12.
 * ```
 *
 * @example
 * Example 2: Reading the position
 * ```ts
 * try { parseMessage(text); } catch (error) { if (error instanceof MessageSyntaxError) mark(error.offset); }
 * ```
 *
 * @public
 */
export class MessageSyntaxError extends Error {
  /**
   * @summary The position of the problem in the message, from 0.
   */
  readonly offset: number;

  /**
   * @summary Creates the error.
   * @param {string} problem What is wrong.
   * @param {number} offset The position in the message.
   */
  constructor(problem: string, offset: number) {
    super(`${problem} at ${offset}.`);
    this.name = 'MessageSyntaxError';
    this.offset = offset;
  }
}

/**
 * @summary The error of `t()` for a missing key, in strict mode.
 *
 * @example
 * Example 1: In a test, to find gaps
 * ```ts
 * createTranslation({ strict: true });
 * expect(() => i18n.commands.t('nope')).toThrow(MissingTranslationError);
 * ```
 *
 * @example
 * Example 2: Reading the key
 * ```ts
 * catch (error) { if (error instanceof MissingTranslationError) report(error.key); }
 * ```
 *
 * @public
 */
export class MissingTranslationError extends Error {
  /**
   * @summary The key that is missing.
   */
  readonly key: string;

  /**
   * @summary Creates the error.
   * @param {string} key The key.
   * @param {string} locale The locale.
   */
  constructor(key: string, locale: string) {
    super(`No translation for "${key}" in ${locale}.`);
    this.name = 'MissingTranslationError';
    this.key = key;
  }
}

/**
 * @summary Thrown when the catalog server answers with an error status.
 * @description Translation keeps the catalog that it has, and tries again later.
 * @example
 * Example 1: A server error
 * ```ts
 * // GET /locales/fr/common.json --> 503: CatalogFetchError, the old catalog stays
 * ```
 * @public
 */
export class CatalogFetchError extends Error {
  /**
   * @summary The name of the error class: `'CatalogFetchError'`.
   */
  override readonly name = 'CatalogFetchError';

  /**
   * @summary The HTTP status of the answer.
   */
  readonly status: number;

  /**
   * @summary Creates the error for one catalog URL.
   * @param {string} url The URL of the catalog.
   * @param {number} status The HTTP status of the answer.
   */
  constructor(url: string, status: number) {
    super(`The catalog ${url} answered ${status}.`);
    this.status = status;
  }
}

/**
 * @summary Thrown for a locale tag that is not a valid BCP 47 tag.
 * @description It extends `RangeError`, so code that catches a `RangeError` still works.
 * @example
 * Example 1: A tag with a space
 * ```ts
 * await commands.setLocale('en US'); // throws LocaleTagError
 * ```
 * @public
 */
export class LocaleTagError extends RangeError {
  /**
   * @summary The name of the error class: `'LocaleTagError'`.
   */
  override readonly name = 'LocaleTagError';

  /**
   * @summary Creates the error for one tag.
   * @param {string} tag The tag.
   */
  constructor(tag: string) {
    super(`"${tag}" is not a BCP 47 locale tag.`);
  }
}

/**
 * @summary Thrown when a command needs the running subsystem and Translation does not run.
 * @example
 * Example 1: After the kernel stopped
 * ```ts
 * await kernel.stop(); await commands.setLocale('fr'); // throws TranslationNotRunningError
 * ```
 * @public
 */
export class TranslationNotRunningError extends Error {
  /**
   * @summary The name of the error class: `'TranslationNotRunningError'`.
   */
  override readonly name = 'TranslationNotRunningError';

  /**
   * @summary Creates the error.
   */
  constructor() {
    super('Translation does not run.');
  }
}
