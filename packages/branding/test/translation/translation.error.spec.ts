import { describe, expect, it } from 'vitest';

import {
  CatalogFetchError,
  LocaleTagError,
  TranslationNotRunningError,
} from '../../src/translation';

describe('the errors of Translation', () => {
  it('carry the facts of the failure', () => {
    const fetchError = new CatalogFetchError('/locales/fr.json', 503);
    expect(fetchError.status).toBe(503);
    expect(fetchError.message).toBe('The catalog /locales/fr.json answered 503.');
    expect(new LocaleTagError('en US')).toBeInstanceOf(RangeError);
    expect(new LocaleTagError('en US').message).toBe('"en US" is not a BCP 47 locale tag.');
    expect(new TranslationNotRunningError().name).toBe('TranslationNotRunningError');
  });
});
