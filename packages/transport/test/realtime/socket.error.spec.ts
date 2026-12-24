import { describe, expect, it } from 'vitest';

import { createSocketProcessor, SocketOperationError } from '../../src/realtime';

describe('the socket processor', () => {
  it('throws SocketOperationError for an unknown operation', async () => {
    const processor = createSocketProcessor({ socket: () => ({}) as never });
    const call = async () => processor.handle({ op: 'sned' } as never, {} as never);
    await expect(call()).rejects.toThrow(SocketOperationError);
    await expect(call()).rejects.toThrow('Unknown Realtime operation "sned".');
  });
});
