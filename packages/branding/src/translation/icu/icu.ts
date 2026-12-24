/**
 * @fileoverview
 * @summary An ICU MessageFormat subset: a parser that makes plain data, and a formatter.
 * @description
 * Implements the message format of docs/ARCHITECTURE.md §21.2. The parser
 * turns a message into an array of nodes (plain data), so a worker can parse
 * a whole catalog and send the result back. The formatter renders the nodes
 * with the parameters and the `Intl` formatters of a locale.
 *
 * ```text
 *   'You have {count, plural, =0 {no messages} one {# message} other {# messages}}.'
 *     --> ['You have ', { type: 'plural', name: 'count', offset: 0, ordinal: false, options: { '=0': [...], one: [...], other: [...] } }, '.']
 *     --> formatMessage(nodes, { count: 3 }, context) --> 'You have 3 messages.'
 *
 *   supported   {name}   {n, number[, integer|percent|currency|::skeleton]}   {d, date|time[, short|medium|long|full]}
 *               {n, plural|selectordinal, [offset:N] =N {...} one {...} other {...}}   # inside plural
 *               {g, select, a {...} other {...}}   nested messages   '' and '{...}' quoting
 *   ```
 *
 * @example
 * Parse and format
 * ```ts
 * const nodes = parseMessage('Hello, {name}!');
 * formatMessage(nodes, { name: 'Ada' }, createFormatContext('en')); // 'Hello, Ada!'
 * ```
 *
 * @author MathAid
 */

import { ICU_SYNTAX, ICU_ARGUMENT_TYPE, NUMBER_STYLE } from '../translation.const';
import { MessageSyntaxError } from '../translation.error';
import type {
  TMessageNode,
  TCompiledMessage,
  IFormatContext,
  TDateNodeType,
} from '../translation.types';

const WHITESPACE = /\s/;

const NAME = /[^\s{}#,:='|]/;

/** A recursive descent parser over one message. */
class Parser {
  private at = 0;

  constructor(private readonly source: string) {}

  /**
   * @throws {MessageSyntaxError} When a message is not valid ICU MessageFormat.
   */
  parse(): TMessageNode[] {
    const nodes = this.message(0, false);
    if (this.at < this.source.length) throw new MessageSyntaxError('Unmatched "}"', this.at);
    return nodes;
  }

  /**
   * Text and arguments, until the end or an unmatched `}` (when nested).
   * @throws {MessageSyntaxError} When a message is not valid ICU MessageFormat.
   */
  private message(depth: number, inPlural: boolean): TMessageNode[] {
    const nodes: TMessageNode[] = [];
    let text = '';
    const flush = () => {
      if (text !== '') nodes.push(text);
      text = '';
    };
    const { source } = this;
    while (this.at < source.length) {
      const char = source[this.at]!;
      if (char === ICU_SYNTAX.OPEN) {
        flush();
        nodes.push(this.argument(depth, inPlural));
        continue;
      }
      if (char === ICU_SYNTAX.CLOSE) {
        if (depth > 0) break;
        throw new MessageSyntaxError('Unmatched "}"', this.at);
      }
      if (char === ICU_SYNTAX.POUND && inPlural) {
        flush();
        nodes.push({ type: 'pound' });
        this.at++;
        continue;
      }
      if (char === ICU_SYNTAX.QUOTE) {
        const next = source[this.at + 1];
        if (next === ICU_SYNTAX.QUOTE) {
          text += ICU_SYNTAX.QUOTE;
          this.at += 2;
          continue;
        }
        if (
          next === ICU_SYNTAX.OPEN ||
          next === ICU_SYNTAX.CLOSE ||
          next === ICU_SYNTAX.PIPE ||
          (inPlural && next === ICU_SYNTAX.POUND)
        ) {
          // A quoted literal: up to the next lone apostrophe.
          this.at++;
          while (this.at < source.length) {
            if (source[this.at] === ICU_SYNTAX.QUOTE) {
              if (source[this.at + 1] === ICU_SYNTAX.QUOTE) {
                text += ICU_SYNTAX.QUOTE;
                this.at += 2;
                continue;
              }
              this.at++;
              break;
            }
            text += source[this.at++];
          }
          continue;
        }
      }
      text += char;
      this.at++;
    }
    flush();
    return nodes;
  }

  private spaces(): void {
    while (this.at < this.source.length && WHITESPACE.test(this.source[this.at]!)) this.at++;
  }

  /**
   * @throws {MessageSyntaxError} When a message is not valid ICU MessageFormat.
   */
  private expect(char: string): void {
    this.spaces();
    if (this.source[this.at] !== char) {
      throw new MessageSyntaxError(
        this.at >= this.source.length ? `Missing "${char}"` : `Expected "${char}"`,
        this.at,
      );
    }
    this.at++;
  }

  /**
   * @throws {MessageSyntaxError} When a message is not valid ICU MessageFormat.
   */
  private word(what: string): string {
    this.spaces();
    const start = this.at;
    while (this.at < this.source.length && NAME.test(this.source[this.at]!)) this.at++;
    if (this.at === start) throw new MessageSyntaxError(`Expected ${what}`, start);
    return this.source.slice(start, this.at);
  }

  /**
   * `{name}`, `{name, type}` or `{name, type, style or options}`.
   * @throws {MessageSyntaxError} When a message is not valid ICU MessageFormat.
   */
  private argument(depth: number, inPlural: boolean): TMessageNode {
    this.at++; // {
    const name = this.word('an argument name');
    this.spaces();
    if (this.at >= this.source.length) throw new MessageSyntaxError('Missing "}"', this.at);
    if (this.source[this.at] === ICU_SYNTAX.CLOSE) {
      this.at++;
      return { type: 'argument', name };
    }
    this.expect(',');
    const typeAt = this.at;
    const type = this.word('an argument type');
    if (
      type === ICU_ARGUMENT_TYPE.NUMBER ||
      type === ICU_ARGUMENT_TYPE.DATE ||
      type === ICU_ARGUMENT_TYPE.TIME
    ) {
      this.spaces();
      let style: string | undefined;
      if (this.source[this.at] === ',') {
        this.at++;
        const end = this.source.indexOf(ICU_SYNTAX.CLOSE, this.at);
        if (end < 0) throw new MessageSyntaxError('Missing "}"', this.source.length);
        style = this.source.slice(this.at, end).trim();
        this.at = end;
      }
      this.expect(ICU_SYNTAX.CLOSE);
      return style ? { type, name, style } : { type, name };
    }
    if (
      type === ICU_ARGUMENT_TYPE.PLURAL ||
      type === ICU_ARGUMENT_TYPE.SELECTORDINAL ||
      type === ICU_ARGUMENT_TYPE.SELECT
    ) {
      this.expect(',');
      let offset = 0;
      const plural = type !== ICU_ARGUMENT_TYPE.SELECT;
      this.spaces();
      if (plural && this.source.startsWith('offset:', this.at)) {
        this.at += 'offset:'.length;
        this.spaces();
        const match = /^\d+/.exec(this.source.slice(this.at));
        if (!match) throw new MessageSyntaxError('Expected a number after "offset:"', this.at);
        offset = Number(match[0]);
        this.at += match[0].length;
      }
      const options: Record<string, TCompiledMessage> = {};
      for (;;) {
        this.spaces();
        if (this.source[this.at] === ICU_SYNTAX.CLOSE) break;
        if (this.at >= this.source.length) throw new MessageSyntaxError('Missing "}"', this.at);
        const selectorAt = this.at;
        let selector: string;
        if (plural && this.source[this.at] === '=') {
          const match = /^=\d+(\.\d+)?/.exec(this.source.slice(this.at));
          if (!match) throw new MessageSyntaxError('Expected a number after "="', this.at);
          selector = match[0];
          this.at += selector.length;
        } else {
          selector = this.word('a selector');
        }
        if (selector in options)
          throw new MessageSyntaxError(`Repeated selector "${selector}"`, selectorAt);
        this.expect(ICU_SYNTAX.OPEN);
        options[selector] = this.message(depth + 1, plural || inPlural);
        this.expect(ICU_SYNTAX.CLOSE);
      }
      this.at++; // }
      if (!('other' in options)) throw new MessageSyntaxError('Missing the "other" option', typeAt);
      return plural
        ? {
            type: ICU_ARGUMENT_TYPE.PLURAL,
            name,
            ordinal: type === ICU_ARGUMENT_TYPE.SELECTORDINAL,
            offset,
            options,
          }
        : { type: ICU_ARGUMENT_TYPE.SELECT, name, options };
    }
    throw new MessageSyntaxError(`Unknown argument type "${type}"`, typeAt);
  }
}

/**
 * @summary Parses an ICU message into nodes.
 *
 * @description
 * Text outside arguments is kept as strings. An apostrophe quotes a `{`,
 * `}`, `|` or (in a plural) `#` and the text after it, up to the next
 * apostrophe; two apostrophes make one. A `plural`, `selectordinal` or
 * `select` must have an `other` option.
 *
 * @example
 * Example 1: A plural
 * ```ts
 * parseMessage('{n, plural, one {# item} other {# items}}');
 * ```
 *
 * @example
 * Example 2: Quoting a brace
 * ```ts
 * parseMessage("Use '{name}' as a placeholder."); // ['Use {name} as a placeholder.']
 * ```
 *
 * @param {string} source The message.
 * @returns {TCompiledMessage} The nodes.
 * @throws {MessageSyntaxError} When the message is not valid.
 *
 * @public
 */
export function parseMessage(source: string): TCompiledMessage {
  return new Parser(source).parse();
}

/**
 * @summary Makes a format context for a locale, with cached `Intl` formatters.
 *
 * @example
 * Example 1: English
 * ```ts
 * formatMessage(parseMessage('{n, number}'), { n: 1234.5 }, createFormatContext('en')); // '1,234.5'
 * ```
 *
 * @example
 * Example 2: German, with euros
 * ```ts
 * formatMessage(parseMessage('{p, number, currency}'), { p: 5 }, createFormatContext('de', { currency: 'EUR' })); // '5,00 €'
 * ```
 *
 * @param {string} locale The locale.
 * @param {{ escape?: boolean; currency?: string }} [options] Escaping (default `true`) and the currency (default `USD`).
 * @returns {IFormatContext} The context.
 *
 * @public
 */
export function createFormatContext(
  locale: string,
  options: { escape?: boolean; currency?: string } = {},
): IFormatContext {
  const numbers = new Map<string, Intl.NumberFormat>();
  const dates = new Map<string, Intl.DateTimeFormat>();
  const plurals = new Map<boolean, Intl.PluralRules>();
  const cached = <F>(cache: Map<string, F>, key: object, make: () => F): F => {
    const id = JSON.stringify(key);
    let formatter = cache.get(id);
    if (!formatter) cache.set(id, (formatter = make()));
    return formatter;
  };
  return {
    locale,
    escape: options.escape ?? true,
    currency: options.currency ?? 'USD',
    number: (o) => cached(numbers, o, () => new Intl.NumberFormat(locale, o)),
    date: (o) => cached(dates, o, () => new Intl.DateTimeFormat(locale, o)),
    plural(ordinal) {
      let rules = plurals.get(ordinal);
      if (!rules) {
        rules = new Intl.PluralRules(locale, { type: ordinal ? 'ordinal' : 'cardinal' });
        plurals.set(ordinal, rules);
      }
      return rules;
    },
  };
}

/**
 * @summary Escapes the HTML special characters of a text.
 *
 * @example
 * Example 1: A tag
 * ```ts
 * escapeHtml('<b>'); // '&lt;b&gt;'
 * ```
 *
 * @example
 * Example 2: Quotes
 * ```ts
 * escapeHtml(`"it's"`); // '&quot;it&#39;s&quot;'
 * ```
 *
 * @param {string} text The text.
 * @returns {string} The escaped text.
 *
 * @public
 */
export function escapeHtml(text: string): string {
  return text.replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char,
  );
}

/** The options of a `number` style, or a skeleton (`::currency/EUR`, `::percent`, `::compact-short`, `::.00`). */
function numberOptions(style: string | undefined, currency: string): Intl.NumberFormatOptions {
  if (!style) return {};
  if (style === 'integer') return { maximumFractionDigits: 0 };
  if (style === NUMBER_STYLE.PERCENT) return { style: NUMBER_STYLE.PERCENT };
  if (style === NUMBER_STYLE.CURRENCY) return { style: NUMBER_STYLE.CURRENCY, currency };
  const options: Intl.NumberFormatOptions = {};
  if (style.startsWith('::')) {
    for (const stem of style.slice(2).trim().split(/\s+/)) {
      if (stem.startsWith('currency/'))
        Object.assign(options, { style: NUMBER_STYLE.CURRENCY, currency: stem.slice(9) });
      else if (stem === NUMBER_STYLE.PERCENT) options.style = NUMBER_STYLE.PERCENT;
      else if (stem === 'compact-short')
        Object.assign(options, { notation: 'compact', compactDisplay: 'short' });
      else if (stem === 'compact-long')
        Object.assign(options, { notation: 'compact', compactDisplay: 'long' });
      else if (/^\.0+$/.test(stem)) {
        options.minimumFractionDigits = options.maximumFractionDigits = stem.length - 1;
      } else if (/^\.0*#+$/.test(stem)) {
        options.minimumFractionDigits = stem.indexOf('#') - 1;
        options.maximumFractionDigits = stem.length - 1;
      }
    }
  }
  return options;
}

/** The options of a `date` or `time` style. */
function dateOptions(type: TDateNodeType, style: string | undefined): Intl.DateTimeFormatOptions {
  const known = style === 'short' || style === 'medium' || style === 'long' || style === 'full';
  const chosen = (
    known ? style : type === ICU_ARGUMENT_TYPE.DATE ? 'medium' : 'short'
  ) as Intl.DateTimeFormatOptions['dateStyle'];
  return type === ICU_ARGUMENT_TYPE.DATE ? { dateStyle: chosen } : { timeStyle: chosen };
}

/** A value as a date. */
function toDate(value: unknown): Date {
  return value instanceof Date ? value : new Date(value as string | number);
}

/**
 * @summary Formats a parsed message with parameters.
 *
 * @description
 * A missing parameter renders as `{name}`, so the gap shows and nothing
 * breaks. Numbers in a plain argument use the number format of the locale,
 * and dates use the date format. With `context.escape`, the text of each
 * parameter value is HTML-escaped. The text of the message is not: catalogs
 * are trusted.
 *
 * @example
 * Example 1: A select inside a plural
 * ```ts
 * const nodes = parseMessage('{g, select, female {She has} other {They have}} {n, plural, one {# cat} other {# cats}}.');
 * formatMessage(nodes, { g: 'female', n: 2 }, createFormatContext('en')); // 'She has 2 cats.'
 * ```
 *
 * @example
 * Example 2: An ordinal
 * ```ts
 * formatMessage(parseMessage('{n, selectordinal, one {#st} two {#nd} few {#rd} other {#th}}'), { n: 22 }, createFormatContext('en')); // '22nd'
 * ```
 *
 * @param {TCompiledMessage} message The parsed message.
 * @param {Readonly<Record<string, unknown>>} params The parameters.
 * @param {IFormatContext} context The locale and its formatters.
 * @returns {string} The text.
 *
 * @public
 */
export function formatMessage(
  message: TCompiledMessage,
  params: Readonly<Record<string, unknown>>,
  context: IFormatContext,
): string {
  return render(message, params, context, null);
}

/** Renders nodes; `pound` is the number of the nearest plural, or null. */
function render(
  nodes: TCompiledMessage,
  params: Readonly<Record<string, unknown>>,
  context: IFormatContext,
  pound: number | null,
): string {
  let out = '';
  const text = (value: string) => (context.escape ? escapeHtml(value) : value);
  for (const node of nodes) {
    if (typeof node === 'string') {
      out += node;
      continue;
    }
    if (node.type === 'pound') {
      out += pound === null ? ICU_SYNTAX.POUND : context.number({}).format(pound);
      continue;
    }
    if (!(node.name in params)) {
      out += `{${node.name}}`;
      continue;
    }
    const value = params[node.name];
    switch (node.type) {
      case 'argument':
        out +=
          typeof value === 'number' || typeof value === 'bigint'
            ? context.number({}).format(value)
            : value instanceof Date
              ? context.date({}).format(value)
              : text(String(value));
        break;
      case ICU_ARGUMENT_TYPE.NUMBER:
        out += context.number(numberOptions(node.style, context.currency)).format(Number(value));
        break;
      case ICU_ARGUMENT_TYPE.DATE:
      case ICU_ARGUMENT_TYPE.TIME:
        out += context.date(dateOptions(node.type, node.style)).format(toDate(value));
        break;
      case ICU_ARGUMENT_TYPE.PLURAL: {
        const n = Number(value);
        const exact = node.options[`=${n}`];
        const category = context.plural(node.ordinal).select(n - node.offset);
        const option = exact ?? node.options[category] ?? node.options.other!;
        out += render(option, params, context, n - node.offset);
        break;
      }
      case ICU_ARGUMENT_TYPE.SELECT: {
        const option = node.options[String(value)] ?? node.options.other!;
        out += render(option, params, context, pound);
        break;
      }
    }
  }
  return out;
}
