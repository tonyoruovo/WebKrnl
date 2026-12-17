import { describe, expect, it } from 'vitest';

import { isTemplate, TEMPLATES } from '../src/index.ts';

describe('isTemplate', () => {
  it('accepts every template', () => {
    for (const template of TEMPLATES) expect(isTemplate(template)).toBe(true);
  });

  it('refuses unknown values, other cases and other types', () => {
    expect(isTemplate('react')).toBe(false);
    expect(isTemplate('VUE')).toBe(false);
    expect(isTemplate(1)).toBe(false);
    expect(isTemplate(null)).toBe(false);
  });

  it('keeps the public tuple frozen', () => {
    expect(Object.isFrozen(TEMPLATES)).toBe(true);
  });
});
