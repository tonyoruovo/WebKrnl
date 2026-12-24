import * as Branding from '@webkrnl/branding';
import * as Security from '@webkrnl/security';
import * as State from '@webkrnl/state';
import * as Transport from '@webkrnl/transport';
import { describe, expect, it } from 'vitest';

import * as Angular from '../../angular/src/angular.const';
import * as DesignSystem from '../../branding/src/design-system/design-system.const';
import * as Translation from '../../branding/src/translation/translation.const';
import * as Analytics from '../../diagnostics/src/analytics/analytics.const';
import * as Logger from '../../diagnostics/src/logger/logger.const';
import * as React from '../../react/src/react.const';
import * as Auth from '../../security/src/auth/auth.const';
import * as Consent from '../../security/src/consent/consent.const';
import * as Device from '../../state/src/device/device.const';
import * as Settings from '../../state/src/settings/settings.const';
import * as Sync from '../../state/src/sync/sync.const';
import * as Svelte from '../../svelte/src/svelte.const';
import * as Hub from '../../transport/src/hub/hub.const';
import * as Network from '../../transport/src/network/network.const';
import * as Queue from '../../transport/src/queue/queue.const';
import * as Realtime from '../../transport/src/realtime/realtime.const';
import * as Vue from '../../vue/src/vue.const';

// A package that does not depend on another package keeps a copy of its id (CC-08).
// Each copy must equal the id that the owner package exports. A copy of a member of a
// group holds its full id (ARCHITECTURE §26.3): the id of the group, then the id of the member.
const DEVICE_ID = `${State.STATE_ID}/${State.DEVICE_ID}`;
const SETTINGS_ID = `${State.STATE_ID}/${State.SETTINGS_ID}`;
const STORAGE_ID = `${State.STATE_ID}/${State.STORAGE_ID}`;
const AUTH_ID = `${Security.SECURITY_ID}/${Security.AUTH_ID}`;
const CONSENT_ID = `${Security.SECURITY_ID}/${Security.CONSENT_ID}`;
const TRANSLATION_ID = `${Branding.BRANDING_ID}/${Branding.TRANSLATION_ID}`;
const full = (id: string) => `${Transport.TRANSPORT_ID}/${id}`;
const WINDOW_TRANSPORT_ID = full(Transport.WINDOW_TRANSPORT_ID);
const NETWORK_ID = full(Transport.NETWORK_ID);
const NOTIFICATION_ID = full(Transport.NOTIFICATION_ID);
const QUEUE_ID = full(Transport.QUEUE_ID);
describe('the copies of the subsystem ids', () => {
  const cases: [string, string, string, string][] = [
    ['analytics', 'CONSENT_ID', Analytics.CONSENT_ID, CONSENT_ID],
    ['analytics', 'NETWORK_ID', Analytics.NETWORK_ID, NETWORK_ID],
    ['analytics', 'STORAGE_ID', Analytics.STORAGE_ID, STORAGE_ID],
    ['analytics', 'SETTINGS_ID', Analytics.SETTINGS_ID, SETTINGS_ID],
    ['analytics', 'DEVICE_ID', Analytics.DEVICE_ID, DEVICE_ID],
    ['analytics', 'AUTH_ID', Analytics.AUTH_ID, AUTH_ID],
    ['auth', 'NETWORK_ID', Auth.NETWORK_ID, NETWORK_ID],
    ['auth', 'STORAGE_ID', Auth.STORAGE_ID, STORAGE_ID],
    ['auth', 'WINDOW_TRANSPORT_ID', Auth.WINDOW_TRANSPORT_ID, WINDOW_TRANSPORT_ID],
    ['consent', 'WINDOW_TRANSPORT_ID', Consent.WINDOW_TRANSPORT_ID, WINDOW_TRANSPORT_ID],
    // A sibling in the same group: the short id.
    ['design-system', 'TRANSLATION_ID', DesignSystem.TRANSLATION_ID, Branding.TRANSLATION_ID],
    ['design-system', 'SETTINGS_ID', DesignSystem.SETTINGS_ID, SETTINGS_ID],
    // Siblings in the Transport group: the short ids.
    ['hub', 'QUEUE_ID', Hub.QUEUE_ID, Transport.QUEUE_ID],
    ['hub', 'NOTIFICATION_ID', Hub.NOTIFICATION_ID, Transport.NOTIFICATION_ID],
    ['hub', 'REALTIME_ID', Hub.REALTIME_ID, Transport.REALTIME_ID],
    ['logger', 'QUEUE_ID', Logger.QUEUE_ID, QUEUE_ID],
    ['logger', 'NOTIFICATION_ID', Logger.NOTIFICATION_ID, NOTIFICATION_ID],
    ['logger', 'STORAGE_ID', Logger.STORAGE_ID, STORAGE_ID],
    ['logger', 'AUTH_ID', Logger.AUTH_ID, AUTH_ID],
    ['network', 'DEVICE_ID', Network.DEVICE_ID, DEVICE_ID],
    ['network', 'STORAGE_ID', Network.STORAGE_ID, STORAGE_ID],
    ['network', 'AUTH_ID', Network.AUTH_ID, AUTH_ID],
    ['queue', 'DEVICE_ID', Queue.DEVICE_ID, DEVICE_ID],
    ['queue', 'STORAGE_ID', Queue.STORAGE_ID, STORAGE_ID],
    ['queue', 'AUTH_ID', Queue.AUTH_ID, AUTH_ID],
    ['realtime', 'NOTIFICATION_ID', Realtime.NOTIFICATION_ID, Transport.NOTIFICATION_ID],
    ['realtime', 'QUEUE_ID', Realtime.QUEUE_ID, Transport.QUEUE_ID],
    ['realtime', 'STORAGE_ID', Realtime.STORAGE_ID, STORAGE_ID],
    ['realtime', 'NETWORK_ID', Realtime.NETWORK_ID, Transport.NETWORK_ID],
    ['realtime', 'AUTH_ID', Realtime.AUTH_ID, AUTH_ID],
    ['realtime', 'DEVICE_ID', Realtime.DEVICE_ID, DEVICE_ID],
    ['settings', 'CONSENT_ID', Settings.CONSENT_ID, CONSENT_ID],
    ['settings', 'WINDOW_TRANSPORT_ID', Settings.WINDOW_TRANSPORT_ID, WINDOW_TRANSPORT_ID],
    ['settings', 'AUTH_ID', Settings.AUTH_ID, AUTH_ID],
    // A member names a sibling of its group by the short id (ARCHITECTURE §26.3.2).
    ['device', 'SETTINGS_ID', Device.SETTINGS_ID, State.SETTINGS_ID],
    ['sync', 'DEVICE_ID', Sync.DEVICE_ID, State.DEVICE_ID],
    ['sync', 'STORAGE_ID', Sync.STORAGE_ID, State.STORAGE_ID],
    ['sync', 'AUTH_ID', Sync.AUTH_ID, AUTH_ID],
    ['translation', 'SETTINGS_ID', Translation.SETTINGS_ID, SETTINGS_ID],
    ['translation', 'STORAGE_ID', Translation.STORAGE_ID, STORAGE_ID],
    ['translation', 'NETWORK_ID', Translation.NETWORK_ID, NETWORK_ID],
    ['vue', 'TRANSLATION_ID', Vue.TRANSLATION_ID, TRANSLATION_ID],
    ['react', 'TRANSLATION_ID', React.TRANSLATION_ID, TRANSLATION_ID],
    ['svelte', 'TRANSLATION_ID', Svelte.TRANSLATION_ID, TRANSLATION_ID],
    ['angular', 'TRANSLATION_ID', Angular.TRANSLATION_ID, TRANSLATION_ID],
  ];

  it.each(cases)('%s: %s equals the id of the owner package', (_pkg, _name, copy, original) => {
    expect(copy).toBe(original);
  });
});
