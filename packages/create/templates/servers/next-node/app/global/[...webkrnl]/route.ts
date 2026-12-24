/**
 * The HTTP fallback of WebKrnl (/global/publish, /global/poll), for a
 * deployment without the custom server. The custom server answers these
 * paths itself.
 */
import { createNextHandlers } from '@webkrnl/next';

import { core } from '../../../src/core.ts';

export const dynamic = 'force-dynamic'; // a poll must not be cached
export const { GET, POST } = createNextHandlers(core);
