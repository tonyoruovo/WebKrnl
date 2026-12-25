/**
 * The WebKrnl platform of {{name}}: one createPlatform call. Turn subsystems
 * on and off here; see the README of @webkrnl/platform for every option.
 */
import { createReachabilityProbe } from '@webkrnl/state';
import {
  assertControlInterface,
  createPlatform,
  type IPlatform,
  type IPlatformOptions,
} from '@webkrnl/platform';

/**
 * The URL that the reachability probe requests. Global State shows "offline"
 * while it does not answer, also when the browser still has a connection.
 * Use the health endpoint of your server: any answer counts, also a 404, and
 * the server needs no CORS headers. It must not be localhost. The default is
 * a public connectivity check, so each user of the app sends it a request
 * every 30 seconds (less with the data saver of Settings).
 */
export const PROBE_URL = '{{probeUrl}}';

export interface Note {
  readonly text: string;
}

export function createAppPlatform(overrides: IPlatformOptions = {}): IPlatform {
  return createPlatform({
    appName: '{{name}}',
    routes: null, // Page scope follows the Angular Router (src/main.ts)
    ...overrides,
    // The options of a subsystem merge with these, one feature at a time.
    branding: {
      translation: {
        supportedLocales: ['en', 'fr'],
        url: '/i18n/{locale}/{namespace}.json',
        escapeParams: false, // Angular escapes interpolation itself
      },
      ...overrides.branding,
    },
    state: {
      sync: { intervalMs: false },
      device: { features: [createReachabilityProbe({ url: PROBE_URL })] },
      ...overrides.state,
    },
    // transport: { hub: { hubUrl: 'https://example.com/__platform/hub.html' } }, // a site on subdomains
    // security: { auth: { handlers } }, diagnostics: { analytics: { endpoint } } // on demand
  });
}

/** The notes of the app: kept in the Sync outbox while offline, sent to /api/notes when online. */
export function notes(platform: IPlatform) {
  const sync = platform.controls['state/sync'];
  assertControlInterface(sync); // Sync must run: it throws ValidationError otherwise
  return sync.commands.entity<Note>({
    name: 'notes',
    push: async (change, { network }) => {
      const response = await network.commands.request({
        url: `/api/notes/${encodeURIComponent(change.entityId)}`,
        method: change.op === 'delete' ? 'DELETE' : 'PUT',
        body: change.data ?? undefined,
        idempotencyKey: change.id,
        allowErrorStatus: true,
      });
      if (response.status >= 400) {
        throw Object.assign(new Error(`The server answered ${response.status}.`), {
          status: response.status,
        });
      }
    },
  });
}
