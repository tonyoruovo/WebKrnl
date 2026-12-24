import type { ISubsystemDefinition } from '@webkrnl/core';
import { createTestAuth, createTestPlatform } from '@webkrnl/core/testing';
import { describe, expect, it } from 'vitest';

import {
  REALTIME_ID,
  createRealtime,
  type IFrame,
  type IRealtimeControl,
  type ISocketLike,
} from '../../src/realtime';

describe('Realtime sign-out (ARCHITECTURE §5.1)', () => {
  it('drops the buffered publishes and the presence of the user, and keeps the listeners', async () => {
    const sent: IFrame[] = [];
    let accept = false;
    const sockets: ISocketLike[] = [];
    const factory = (): ISocketLike => {
      const socket: ISocketLike = {
        readyState: 0,
        onopen: null,
        onmessage: null,
        onclose: null,
        onerror: null,
        send: (data) => void sent.push(JSON.parse(String(data)) as IFrame),
        close() {
          (socket as { readyState: number }).readyState = 3;
        },
      };
      sockets.push(socket);
      setTimeout(() => {
        if (!accept) {
          (socket as { readyState: number }).readyState = 3;
          return socket.onclose?.({ code: 1006 });
        }
        (socket as { readyState: number }).readyState = 1;
        socket.onopen?.({});
      }, 1);
      return socket;
    };
    const auth = createTestAuth();
    const platform = createTestPlatform([
      auth.unit,
      createRealtime({
        url: 'ws://rt.test',
        hosts: ['virtual'],
        socket: factory,
        retry: { baseMs: 2 },
      }) as ISubsystemDefinition,
    ]);
    await platform.start();
    const realtime = platform.unit<IRealtimeControl>(REALTIME_ID).control!;
    auth.signIn('u1');
    await platform.settle();
    realtime.commands.subscribe('chat', () => {});
    await realtime.commands.publish('chat', { text: 'private, not sent yet' });

    auth.signOut();
    await platform.settle();
    await new Promise((resolve) => setTimeout(resolve, 10));
    accept = true;
    await expect.poll(() => realtime.views.state.getSnapshot().status).toBe('open');
    expect(sent.filter((f) => f.type === 'publish')).toEqual([]);
    expect(sent.filter((f) => f.type === 'subscribe').map((f) => f.topic)).toEqual(['chat']);
    expect(realtime.views.state.getSnapshot().presence).toEqual({});
    await platform.stop();
  });
});
