/**
 * @fileoverview
 * @summary The page of the tab identity e2e test: it resolves the identity and keeps it open.
 * @author MathAid
 */

import { resolveTabIdentity } from '../../../src/device';

const stored = sessionStorage.getItem('platform:tab-id');
const started = performance.now();
void resolveTabIdentity().then((identity) => {
  (window as unknown as Record<string, unknown>).__identity = {
    id: identity.id,
    stored,
    ms: performance.now() - started,
  };
});
