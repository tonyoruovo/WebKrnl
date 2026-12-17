import { describe, expect, it } from 'vitest';

import { CreateUsageError, parseArguments, scaffold, ScaffoldError } from '../src/index.ts';

describe('the errors of the scaffolder', () => {
  it('parseArguments throws CreateUsageError for arguments it cannot use', () => {
    expect(() => parseArguments([])).toThrow(CreateUsageError);
    expect(() => parseArguments(['app', '--colour', 'red'])).toThrow(CreateUsageError);
    expect(() => parseArguments(['app', '--template'])).toThrow(CreateUsageError);
  });

  it('scaffold throws ScaffoldError for a bad template or name', async () => {
    await expect(
      scaffold({ directory: 'never-written', template: 'angular' as never }),
    ).rejects.toThrow(ScaffoldError);
    await expect(scaffold({ directory: 'never-written', name: 'Bad Name' })).rejects.toThrow(
      ScaffoldError,
    );
  });
});
