import { ValidationError } from '@webkrnl/core';
import { describe, expect, it } from 'vitest';

import {
  assertCompileRequest,
  assertLocaleChange,
  assertMessageCatalog,
  assertMissingKey,
  createCompileRequest,
  createLocaleChange,
  createMessageCatalog,
  createMissingKey,
  isCompileRequest,
  isLocaleChange,
  isMessageCatalog,
  isMissingKey,
} from '../../src/translation';

describe('validators and constructors of the boundary types (M15)', () => {
  it('IMessageCatalog: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createMessageCatalog({ locale: 'fr', messages: { hello: 'Bonjour' } });
    expect(isMessageCatalog(value)).toBe(true);
    expect(() => assertMessageCatalog(value)).not.toThrow();
    expect(isMessageCatalog({ locale: 'fr', namespace: 'common', messages: { hello: 1 } })).toBe(
      false,
    );
    expect(() =>
      assertMessageCatalog({ locale: 'fr', namespace: 'common', messages: { hello: 1 } }),
    ).toThrow(ValidationError);
    expect(() =>
      createMessageCatalog({ locale: 'fr', namespace: 'common', messages: { hello: 1 } } as never),
    ).toThrow(ValidationError);
  });
  it('ICompileRequest: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createCompileRequest({ messages: { hello: 'Hello, {name}!' } });
    expect(isCompileRequest(value)).toBe(true);
    expect(() => assertCompileRequest(value)).not.toThrow();
    expect(isCompileRequest({ messages: [] })).toBe(false);
    expect(() => assertCompileRequest({ messages: [] })).toThrow(ValidationError);
    expect(() => createCompileRequest({ messages: [] } as never)).toThrow(ValidationError);
  });
  it('ILocaleChange: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createLocaleChange({ oldLocale: 'en', newLocale: 'ar', direction: 'rtl' });
    expect(isLocaleChange(value)).toBe(true);
    expect(() => assertLocaleChange(value)).not.toThrow();
    expect(isLocaleChange({ oldLocale: 'en', newLocale: 'ar', direction: 'right' })).toBe(false);
    expect(() =>
      assertLocaleChange({ oldLocale: 'en', newLocale: 'ar', direction: 'right' }),
    ).toThrow(ValidationError);
    expect(() =>
      createLocaleChange({ oldLocale: 'en', newLocale: 'ar', direction: 'right' } as never),
    ).toThrow(ValidationError);
  });
  it('IMissingKey: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createMissingKey({ key: 'cart.title', locale: 'fr' });
    expect(isMissingKey(value)).toBe(true);
    expect(() => assertMissingKey(value)).not.toThrow();
    expect(isMissingKey({ key: 'cart.title' })).toBe(false);
    expect(() => assertMissingKey({ key: 'cart.title' })).toThrow(ValidationError);
    expect(() => createMissingKey({ key: 'cart.title' } as never)).toThrow(ValidationError);
  });
});
