import {
  defineGroup,
  Kernel,
  NO_CONTROL,
  type IPacketPort,
  type IScheduler,
  type ISubsystemDefinition,
} from '@webkrnl/core';
import { createTestAuth } from '@webkrnl/core/testing';
import { describe, expect, it } from 'vitest';

import { QUEUE_ID, createQueue, type IQueueControl, type IStoredCollection } from '../../src/queue';

const scheduler: IScheduler = {
  kind: 'timeout',
  postTask: (task) => Promise.resolve().then(task),
  yield: () => Promise.resolve(),
  idle: (task) => Promise.resolve().then(task),
};

describe('Queue sign-out (ARCHITECTURE §5.1)', () => {
  it('wipes the dead letters in memory and in Storage', async () => {
    const stored = new Map<string, unknown>();
    const collection: IStoredCollection<unknown> = {
      set: async (key, value) => void stored.set(key, value),
      delete: async (key) => void stored.delete(key),
      entries: async () => [...stored].map(([key, value]) => ({ key, value })),
      clear: async () => stored.clear(),
    };
    // A Storage double, in the State group: the Queue keeps its dead letters in `state/storage`.
    const storage = defineGroup({
      id: 'state',
      members: [
        {
          id: 'storage',
          scope: 'tab',
          kind: 'featurized',
          state: { initial: {} },
          control: () => ({ commands: { collection: () => collection }, views: {} }),
        } as ISubsystemDefinition,
      ],
    });
    let port: IPacketPort | undefined;
    const app: ISubsystemDefinition = {
      id: 'app',
      scope: 'tab',
      kind: 'featurized',
      state: { initial: {} },
      init: (ctx) => void (port = ctx.port),
      control: () => NO_CONTROL,
    };
    const billing: ISubsystemDefinition = {
      id: 'billing',
      scope: 'tab',
      kind: 'featurized',
      state: { initial: {} },
      receive: () => 'ok',
      control: () => NO_CONTROL,
    };
    const auth = createTestAuth();
    const queue = createQueue({ scheduler, retry: { retries: 0 } });
    const kernel = new Kernel(
      [queue.subsystem, auth.unit, storage, app, billing] as ISubsystemDefinition[],
      { router: queue.router },
    );
    await kernel.start();
    const control = kernel.unit<IQueueControl>(QUEUE_ID).control!;
    auth.signIn('u1');
    await kernel.settled();

    await kernel.unit('billing').suspend();
    await port!
      .send({ eventId: 'pay', payload: { card: 'ending 4242' }, target: 'billing' })
      .catch(() => undefined);
    await expect.poll(() => stored.size).toBe(1);
    expect(control.views.deadLetters.getSnapshot()).toHaveLength(1);

    auth.signOut();
    await kernel.settled();
    await expect.poll(() => stored.size).toBe(0);
    expect(control.views.deadLetters.getSnapshot()).toEqual([]);
    expect(control.views.state.getSnapshot().deadLetters).toBe(0);
    await kernel.stop();
  });
});
