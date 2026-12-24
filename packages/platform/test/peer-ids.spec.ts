import { AUTH_ID } from '@webkrnl/auth';
import { CONSENT_ID } from '@webkrnl/consent';
import { GLOBAL_STATE_ID } from '@webkrnl/global-state';
import { WINDOW_TRANSPORT_ID } from '@webkrnl/hub';
import { NETWORK_ID } from '@webkrnl/network';
import { NOTIFICATION_ID } from '@webkrnl/notification';
import { QUEUE_ID } from '@webkrnl/queue';
import { REALTIME_ID } from '@webkrnl/realtime';
import { SETTINGS_ID } from '@webkrnl/settings';
import { STORAGE_ID } from '@webkrnl/storage';
import { TRANSLATION_ID } from '@webkrnl/translation';
import { describe, expect, it } from 'vitest';

import * as Analytics from '../../analytics/src/analytics.const';
import * as Angular from '../../angular/src/angular.const';
import * as Auth from '../../auth/src/auth.const';
import * as Consent from '../../consent/src/consent.const';
import * as DesignSystem from '../../design-system/src/design-system.const';
import * as Hub from '../../hub/src/hub.const';
import * as Logger from '../../logger/src/logger.const';
import * as Network from '../../network/src/network.const';
import * as Queue from '../../queue/src/queue.const';
import * as React from '../../react/src/react.const';
import * as Realtime from '../../realtime/src/realtime.const';
import * as Settings from '../../settings/src/settings.const';
import * as Svelte from '../../svelte/src/svelte.const';
import * as Sync from '../../sync/src/sync.const';
import * as Translation from '../../translation/src/translation.const';
import * as Vue from '../../vue/src/vue.const';

// A package that does not depend on another package keeps a copy of its id (CC-08).
// Each copy must equal the id that the owner package exports.
describe('the copies of the subsystem ids', () => {
  const cases: [string, string, string, string][] = [
    ['analytics', 'CONSENT_ID', Analytics.CONSENT_ID, CONSENT_ID],
    ['analytics', 'NETWORK_ID', Analytics.NETWORK_ID, NETWORK_ID],
    ['analytics', 'STORAGE_ID', Analytics.STORAGE_ID, STORAGE_ID],
    ['analytics', 'SETTINGS_ID', Analytics.SETTINGS_ID, SETTINGS_ID],
    ['analytics', 'GLOBAL_STATE_ID', Analytics.GLOBAL_STATE_ID, GLOBAL_STATE_ID],
    ['analytics', 'AUTH_ID', Analytics.AUTH_ID, AUTH_ID],
    ['auth', 'NETWORK_ID', Auth.NETWORK_ID, NETWORK_ID],
    ['auth', 'STORAGE_ID', Auth.STORAGE_ID, STORAGE_ID],
    ['auth', 'WINDOW_TRANSPORT_ID', Auth.WINDOW_TRANSPORT_ID, WINDOW_TRANSPORT_ID],
    ['consent', 'WINDOW_TRANSPORT_ID', Consent.WINDOW_TRANSPORT_ID, WINDOW_TRANSPORT_ID],
    ['design-system', 'TRANSLATION_ID', DesignSystem.TRANSLATION_ID, TRANSLATION_ID],
    ['hub', 'QUEUE_ID', Hub.QUEUE_ID, QUEUE_ID],
    ['hub', 'NOTIFICATION_ID', Hub.NOTIFICATION_ID, NOTIFICATION_ID],
    ['hub', 'REALTIME_ID', Hub.REALTIME_ID, REALTIME_ID],
    ['logger', 'QUEUE_ID', Logger.QUEUE_ID, QUEUE_ID],
    ['logger', 'NOTIFICATION_ID', Logger.NOTIFICATION_ID, NOTIFICATION_ID],
    ['logger', 'STORAGE_ID', Logger.STORAGE_ID, STORAGE_ID],
    ['logger', 'AUTH_ID', Logger.AUTH_ID, AUTH_ID],
    ['network', 'GLOBAL_STATE_ID', Network.GLOBAL_STATE_ID, GLOBAL_STATE_ID],
    ['network', 'STORAGE_ID', Network.STORAGE_ID, STORAGE_ID],
    ['network', 'AUTH_ID', Network.AUTH_ID, AUTH_ID],
    ['queue', 'GLOBAL_STATE_ID', Queue.GLOBAL_STATE_ID, GLOBAL_STATE_ID],
    ['queue', 'STORAGE_ID', Queue.STORAGE_ID, STORAGE_ID],
    ['queue', 'AUTH_ID', Queue.AUTH_ID, AUTH_ID],
    ['realtime', 'NOTIFICATION_ID', Realtime.NOTIFICATION_ID, NOTIFICATION_ID],
    ['realtime', 'QUEUE_ID', Realtime.QUEUE_ID, QUEUE_ID],
    ['realtime', 'STORAGE_ID', Realtime.STORAGE_ID, STORAGE_ID],
    ['realtime', 'NETWORK_ID', Realtime.NETWORK_ID, NETWORK_ID],
    ['realtime', 'AUTH_ID', Realtime.AUTH_ID, AUTH_ID],
    ['realtime', 'GLOBAL_STATE_ID', Realtime.GLOBAL_STATE_ID, GLOBAL_STATE_ID],
    ['settings', 'CONSENT_ID', Settings.CONSENT_ID, CONSENT_ID],
    ['settings', 'WINDOW_TRANSPORT_ID', Settings.WINDOW_TRANSPORT_ID, WINDOW_TRANSPORT_ID],
    ['settings', 'AUTH_ID', Settings.AUTH_ID, AUTH_ID],
    ['sync', 'GLOBAL_STATE_ID', Sync.GLOBAL_STATE_ID, GLOBAL_STATE_ID],
    ['sync', 'STORAGE_ID', Sync.STORAGE_ID, STORAGE_ID],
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
