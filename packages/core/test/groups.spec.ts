/**
 * The members of a group (ARCHITECTURE §26.3.2): a member keeps its own
 * scope, kind and `receive`, the kernel addresses it by its full id, and the
 * centralized rule holds for a centralized member and for its group.
 */
import { describe, expect, it } from 'vitest';

import {
  CentralizedDestroyError,
  CentralizedDisableError,
  Kernel,
  UnitDefinitionError,
  defineGroup,
  defineSubsystem,
  directRouter,
  isControlInterface,
  type IPacketEnvelope,
  type ISubsystemDefinition,
  type TScope,
} from '../src';
import { createMemoryRouteSource } from '../src/testing';

/** A member that answers `<id>:ping`, records what it receives, and can broadcast. */
function member<const TId extends string>(
  id: TId,
  scope: TScope,
  kind: 'centralized' | 'featurized' = 'featurized',
) {
  const received: string[] = [];
  let inits = 0;
  let broadcast: () => Promise<void> = async () => {};
  const definition = defineSubsystem({
    id,
    scope,
    kind,
    subscribes: ['news'],
    state: { initial: { starts: 0 }, policy: { starts: { readable: true } } },
    init: (ctx) => {
      inits++;
      ctx.state.update((s) => void s.starts++);
      broadcast = () => ctx.port.send({ eventId: 'news', payload: id });
    },
    receive: (packet) => {
      received.push(`${packet.header.eventId}:${String(packet.take())}`);
      return `pong from ${id}`;
    },
    control: (ctx) => ({
      commands: {
        broadcast: () => broadcast(),
        ask: (target: string) => ctx.port.request<string>({ eventId: 'ping', payload: id, target }),
      },
      views: { state: ctx.state.readable },
    }),
  });
  return { definition, received, inits: () => inits };
}

/** A router that records each envelope and delivers it in the same realm. */
function recording(seen: IPacketEnvelope[]) {
  return (kernel: Kernel) => {
    const direct = directRouter(kernel);
    return {
      route: (envelope: IPacketEnvelope, expectsReply: boolean) => {
        seen.push(envelope);
        return direct.route(envelope, expectsReply);
      },
    };
  };
}

describe('groups and members (ARCHITECTURE §26.3)', () => {
  it('keeps the scope and the identity of each member, and addresses a member by its full id', async () => {
    const settings = member('settings', 'window');
    const device = member('device', 'tab');
    const outside = member('outside', 'tab');
    const seen: IPacketEnvelope[] = [];
    const kernel = new Kernel(
      [
        defineGroup({ id: 'state', members: [settings.definition, device.definition] }),
        outside.definition,
      ],
      { router: recording(seen), routes: null },
    );
    await kernel.start();
    expect(kernel.statuses.getSnapshot().state?.status).toBe('READY');
    expect(kernel.scopeOf('state/settings')).toBe('window');
    expect(kernel.scopeOf('state/device')).toBe('tab');

    const control = kernel.controls['state/settings'];
    if (!isControlInterface(control)) throw new Error('state/settings does not run');
    await control.commands.broadcast();
    const news = seen.find((envelope) => envelope.eventId === 'news')!;
    expect([news.metadata.source, news.metadata.scope]).toEqual(['state/settings', 'window']);
    // Every other subscriber gets it, the member of the same group too, the sender does not.
    expect(device.received).toEqual(['news:settings']);
    expect(outside.received).toEqual(['news:settings']);
    expect(settings.received).toEqual([]);

    const asker = kernel.controls.outside;
    if (!isControlInterface(asker)) throw new Error('outside does not run');
    expect(await asker.commands.ask('state/device')).toBe('pong from device');
    expect(kernel.subscribers('news')).toEqual(['state/settings', 'state/device', 'outside']);
    await kernel.stop();
  });

  it('keeps the centralized rule for a centralized member and for its group', async () => {
    const queue = member('queue', 'tab', 'centralized');
    const network = member('network', 'tab');
    const group = defineGroup({ id: 'transport', members: [queue.definition, network.definition] });
    expect(group.kind).toBe('centralized');
    const kernel = new Kernel([group], { routes: null });
    await kernel.start();

    await expect(kernel.unit('transport/queue').disable()).rejects.toThrow(CentralizedDisableError);
    await expect(kernel.unit('transport').disable()).rejects.toThrow(CentralizedDisableError);
    await expect(kernel.unload('transport')).rejects.toThrow(CentralizedDestroyError);
    await expect(kernel.unload('transport/network')).rejects.toThrow(
      'is a member of a group: disable it, or unload the group.',
    );
    // A featurized member can be switched off and on.
    await kernel.unit('transport/network').disable();
    expect(kernel.statuses.getSnapshot()['transport/network']?.status).toBe('DISABLED');
    await kernel.unit('transport/network').enable();
    expect(kernel.statuses.getSnapshot()['transport/network']?.status).toBe('READY');
    await kernel.stop();

    expect(() => new Kernel([group], { disabled: ['transport/queue'] })).toThrow(
      CentralizedDisableError,
    );
  });

  it('starts a centralized group first, and unloads a featurized group with its members', async () => {
    const log: string[] = [];
    const watch = (id: string, kind: 'centralized' | 'featurized'): ISubsystemDefinition => ({
      id,
      scope: 'tab',
      kind,
      state: { initial: {} },
      init: () => void log.push(id),
      control: () => ({ commands: {}, views: {} }),
    });
    const diagnostics = defineGroup({
      id: 'diagnostics',
      members: [watch('logger', 'featurized')],
    });
    const state = defineGroup({ id: 'state', members: [watch('device', 'centralized')] });
    const kernel = new Kernel([diagnostics, state], { routes: null });
    await kernel.start();
    expect(log).toEqual(['device', 'logger']);
    await kernel.unload('diagnostics');
    expect(kernel.unitIds).toEqual(['state', 'state/device']);
    await kernel.stop();
  });

  it('refuses a centralized member that requires a featurized unit', () => {
    const settings = member('settings', 'window');
    const device = defineSubsystem({
      ...member('device', 'tab', 'centralized').definition,
      requires: [{ target: 'state/settings' }],
    });
    expect(
      () => new Kernel([defineGroup({ id: 'state', members: [device, settings.definition] })]),
    ).toThrow('cannot require "state/settings": it is not centralized.');
  });

  it('refuses a member without a scope, and a group inside a group', () => {
    const plain = {
      id: 'plain',
      state: { initial: {} },
      control: () => ({ commands: {}, views: {} }),
    };
    expect(
      () =>
        new Kernel([defineGroup({ id: 'g', members: [plain as unknown as ISubsystemDefinition] })]),
    ).toThrow(UnitDefinitionError);
    const inner = defineGroup({ id: 'inner', members: [member('a', 'tab').definition] });
    expect(() => new Kernel([defineGroup({ id: 'outer', members: [inner] })])).toThrow(
      'groups are one level deep',
    );
  });

  it('resolves a target inside a group to a member of the same group first', async () => {
    const seen: string[] = [];
    const settings = member('settings', 'window');
    const reader = defineSubsystem({
      id: 'device',
      scope: 'tab',
      kind: 'featurized',
      requires: [{ target: 'settings', kind: 'optional' }],
      state: { initial: {} },
      init: (ctx) =>
        void ctx.watch('settings', (control) => seen.push(String(control !== undefined))),
      control: () => ({ commands: {}, views: {} }),
    });
    // A unit outside the group with the same short id does not take the place of the member.
    const outsider = member('settings', 'tab');
    const kernel = new Kernel(
      [defineGroup({ id: 'state', members: [reader, settings.definition] }), outsider.definition],
      { routes: null },
    );
    await kernel.start();
    expect(kernel.unit('state/device').lifecycle.getSnapshot().status).toBe('READY');
    expect(seen.at(-1)).toBe('true');
    await kernel.unit('state/settings').disable();
    expect(seen.at(-1)).toBe('false');
    await kernel.stop();
  });

  it('renews a Page-scope member on a change of the path, and leaves a Tab-scope member', async () => {
    const routes = createMemoryRouteSource('/a');
    const page = member('design-system', 'page');
    const tab = member('translation', 'tab');
    const kernel = new Kernel(
      [defineGroup({ id: 'branding', members: [page.definition, tab.definition] })],
      { routes },
    );
    await kernel.start();
    expect([page.inits(), tab.inits()]).toEqual([1, 1]);
    routes.navigate('/b');
    await kernel.changePage('/b');
    // The page member starts again as a new page; the tab member keeps running.
    expect([page.inits(), tab.inits()]).toEqual([2, 1]);
    expect(kernel.statuses.getSnapshot()['branding/design-system']?.status).toBe('READY');
    await kernel.stop();
  });
});
