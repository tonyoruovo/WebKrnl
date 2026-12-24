/**
 * A coordinator that dies (`self.close()`) when it receives a write of the
 * key "die", before it writes anything. The gate test of M6 uses it.
 */
import { fromPortable } from '@webkrnl/core';
import { serveProcessor } from '@webkrnl/core/worker';

import { createCoordinator } from '../../../src/storage/coordinator/coordinator';
import type { TStorageRequest } from '../../../src/storage/storage.types';

const coordinator = createCoordinator();
serveProcessor({
  ...coordinator,
  handle(message, scope) {
    const request = fromPortable<TStorageRequest>(message);
    if (request.op === 'set' && request.key === 'die') {
      (self as unknown as { close(): void }).close();
      return new Promise<never>(() => {});
    }
    return coordinator.handle(message as TStorageRequest, scope);
  },
});
