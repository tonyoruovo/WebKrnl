/**
 * The orchestrator (docs/ARCHITECTURE.md §22.2): the default set, the
 * subsystems on demand, the wiring, the units of the app, and persistence.
 */
import 'fake-indexeddb/auto';

import { NO_CONTROL, defineSubsystem, type ISubsystemDefinition } from '@webkrnl/core';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createPlatform, type IPlatform, type IPlatformOptions, PlatformUnitIdError } from '../src';

const platforms: IPlatform[] = [];
afterEach(async () => {
  for (const platform of platforms.splice(0)) await platform.stop();
});

let n = 0;
async function boot(options: IPlatformOptions = {}) {
  const platform = createPlatform({
    appName: `test-${Date.now()}-${++n}`,
    routes: null,
    onError: () => {},
    ...options,
  });
  platforms.push(platform);
  await platform.start();
  return platform;
}

describe('createPlatform', () => {
  it('boots the default set, wired together', async () => {
    const platform = await boot();
    // Node has no location: the Window transport is on only with an origin.
    // The State group and its members by full id (ARCHITECTURE §26.3).
    expect(platform.ids).toEqual([
      'state',
      'state/device',
      'state/settings',
      'state/storage',
      'state/sync',
      'transport',
      'transport/queue',
      'transport/notification',
      'transport/network',
      'diagnostics',
      'diagnostics/logger',
      'security',
      'security/crypto',
      'security/consent',
      'branding',
      'branding/design-system',
      'branding/translation',
    ]);
    const statuses = platform.kernel.statuses.getSnapshot();
    expect(
      Object.entries(statuses).filter(([, s]) => !['READY', 'BUSY'].includes(s.status)),
    ).toEqual([]);
    await platform.ready;
    // The Design System added its appearance settings to Settings.
    expect(platform.unit('state/settings')!.commands.keys()).toContain('appearance.colorScheme');
    await platform.unit('state/settings')!.commands.set('appearance.colorScheme', 'dark');
    await vi.waitFor(() =>
      expect(platform.unit('branding/design-system')!.views.theme.getSnapshot().colorScheme).toBe(
        'dark',
      ),
    );
    expect(platform.unit('security/auth')).toBeUndefined(); // not registered
  });

  it('turns subsystems off and on', async () => {
    const platform = await boot({
      branding: { designSystem: false },
      state: { sync: false, storage: false },
      security: { crypto: false },
      diagnostics: { analytics: { send: async () => {} } },
      transport: {
        realtime: { url: 'wss://rt.test/', hosts: ['virtual'], autoConnect: false },
      },
    });
    expect(platform.ids).toContain('diagnostics/analytics');
    const withHub = await boot({
      transport: {
        hub: { origin: 'https://app.test', channel: `hub-${Date.now()}` },
      },
    });
    expect(withHub.ids).toContain('transport/window');
    expect(platform.ids).toContain('transport/realtime');
    expect(platform.ids).not.toContain('branding/design-system');
    expect(platform.ids).not.toContain('state/sync');
    expect(platform.unit('state/settings')!.commands.keys()).not.toContain(
      'appearance.colorScheme',
    );
  });

  it('adds the units of the app, and refuses the ids of the catalogue', async () => {
    const cart: ISubsystemDefinition = {
      id: 'cart',
      scope: 'tab',
      kind: 'featurized',
      state: { initial: {} },
      control: () => ({ commands: { size: () => 3 }, views: {} }),
    };
    const platform = await boot({ units: [cart] });
    expect(platform.unit<{ commands: { size(): number } }>('cart')!.commands.size()).toBe(3);
    expect(platform.unit('nothing')).toBeUndefined();
    expect(() =>
      createPlatform({
        units: [{ ...cart, id: 'state', control: () => NO_CONTROL }],
      }),
    ).toThrow(PlatformUnitIdError);
  });

  it('keeps persisted state between two starts of the same app', async () => {
    const appName = `persist-${Date.now()}`;
    const first = createPlatform({ appName, routes: null, onError: () => {} });
    await first.start();
    first.unit('security/consent')!.commands.grant('analytics');
    await new Promise((resolve) => setTimeout(resolve, 50)); // the automatic save
    await first.stop();

    const second = createPlatform({ appName, routes: null, onError: () => {} });
    platforms.push(second);
    await second.start();
    expect(second.unit('security/consent')!.commands.isGranted('analytics')).toBe(true);
  });

  it('sends errors without a caller to the Logger', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const noisy: ISubsystemDefinition = {
      id: 'noisy',
      scope: 'tab',
      kind: 'featurized',
      state: { initial: {} },
      init: (ctx) => ctx.report(new Error('the disk is full')),
      control: () => NO_CONTROL,
    };
    const platform = createPlatform({ appName: `log-${Date.now()}`, routes: null, units: [noisy] });
    platforms.push(platform);
    await platform.start();
    const entries = platform.unit('diagnostics/logger')!.commands.query({ levels: ['ERROR'] });
    expect(entries.map((e) => [e.subsystemId, e.message])).toContainEqual([
      'noisy',
      'the disk is full',
    ]);
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('Kernel capabilities through the platform (ARCHITECTURE §24)', () => {
  // defineSubsystem keeps the literal id, so the platform knows the unit.
  const cart = defineSubsystem({
    id: 'cart',
    scope: 'tab',
    kind: 'featurized',
    state: { initial: {} },
    control: () => NO_CONTROL,
  });

  it('keeps a disabled subsystem off, with its property in the controls', async () => {
    const platform = await boot({ kernel: { disabled: ['state/sync'] } });
    expect(platform.kernel.unit('state/sync').lifecycle.getSnapshot().status).toBe('DISABLED');
    expect('state/sync' in platform.controls).toBe(true);
    expect(platform.controls['state/sync']).toBeUndefined();
    // A known subsystem that the options turn off also keeps its property.
    expect('security/auth' in platform.controls).toBe(true);
    expect(platform.controls['security/auth']).toBeUndefined();
    expect(platform.controls['state/settings']).toBeDefined();
  });

  it('loads and unloads a unit of the app', async () => {
    const platform = await boot();
    const handle = await platform.load(cart);
    expect(handle.lifecycle.getSnapshot().status).toBe('READY');
    expect(platform.ids).toContain('cart');
    expect(platform.unit('cart')).toBe(NO_CONTROL);
    expect('cart' in platform.controls).toBe(true);
    await platform.unload('cart');
    expect(platform.ids).not.toContain('cart');
    expect('cart' in platform.controls).toBe(false);
    await expect(platform.load({ ...cart, id: 'transport' })).rejects.toBeInstanceOf(
      PlatformUnitIdError,
    );
  });

  it('types the units of the options as known', () => {
    const platform = createPlatform({ routes: null, persistence: false, units: [cart] });
    const control: typeof NO_CONTROL | undefined = platform.controls.cart;
    expect(control).toBeUndefined();
  });
});
