/**
 * The M18 gate on Node (ARCHITECTURE §25.5): the conformance runner of
 * Realtime passes against a real Node server with real sockets, and a
 * broadcast never reaches another user.
 */
import type { AddressInfo } from 'node:net';

import { createServerCore, type IServerCore } from '@webkrnl/server-core';
import { runConformance, testEnvelope } from '@webkrnl/transport/conformance';
import { afterEach, describe, expect, it } from 'vitest';

import { createNodeServer } from '../src';

const stops: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const stop of stops.splice(0)) await stop();
});

async function start(core: IServerCore, fallback?: Parameters<typeof createNodeServer>[1]) {
  const server = createNodeServer(core, fallback);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as AddressInfo;
  stops.push(async () => {
    await core.close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  return { ws: `ws://127.0.0.1:${port}`, http: `http://127.0.0.1:${port}` };
}

const authenticate = ({ token }: { token: string | null }) =>
  token === 'alice' || token === 'bob' ? { userId: token } : null;

/** Opens a real socket, sends the token, and records the frames. */
async function open(url: string, token: string) {
  const socket = new WebSocket(url);
  const frames: Array<{ type: string; data?: { metadata?: { messageId: string } } }> = [];
  socket.onmessage = (event) => frames.push(JSON.parse(String(event.data)));
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  socket.send(JSON.stringify({ type: 'auth', data: token }));
  return { socket, frames, send: (frame: object) => socket.send(JSON.stringify(frame)) };
}

describe('M18 gate on Node', () => {
  it('passes every rule of the conformance runner, with the HTTP endpoints', async () => {
    const { ws, http } = await start(createServerCore({ authenticate }));
    const results = await runConformance({
      url: `${ws}/socket`,
      http: `${http}/global`,
      token: 'alice',
    });
    expect(results.filter((r) => !r.passed)).toEqual([]);
    expect(results).toHaveLength(7);
  });

  it('sends a broadcast to the other connections of the same user, and never to another user', async () => {
    const { ws } = await start(createServerCore({ authenticate }));
    const [laptop, phone, tablet] = await Promise.all([
      open(`${ws}/socket`, 'alice'),
      open(`${ws}/socket`, 'alice'),
      open(`${ws}/socket`, 'bob'),
    ]);
    for (const c of [laptop, phone, tablet])
      c.send({ type: 'subscribe', topic: 'platform:global' });
    await new Promise((resolve) => setTimeout(resolve, 50));
    const envelope = testEnvelope('global', 'test:node');
    laptop.send({ type: 'publish', topic: 'platform:global', data: envelope });
    const id = (envelope.metadata as { messageId: string }).messageId;
    await expect
      .poll(() => phone.frames.some((f) => f.data?.metadata?.messageId === id))
      .toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(tablet.frames.filter((f) => f.type === 'message')).toEqual([]);
    expect(laptop.frames.map((f) => f.type)).toEqual(['ack']);
    for (const c of [laptop, phone, tablet]) c.socket.close();
  });

  it('answers 404 for another path, gives it to the fallback, and refuses a body that is too large', async () => {
    const core = createServerCore({ authenticate, maxFrameBytes: 64 });
    const plain = await start(core);
    expect((await fetch(`${plain.http}/api/notes`)).status).toBe(404);
    const tooLarge = await fetch(`${plain.http}/global/publish`, {
      method: 'POST',
      headers: { authorization: 'Bearer alice' },
      body: 'x'.repeat(100),
    });
    expect(tooLarge.status).toBe(413);

    const withApp = await start(createServerCore({ authenticate }), {
      fallback: (_req, res) => res.writeHead(200).end('the app'),
    });
    expect(await (await fetch(`${withApp.http}/api/notes`)).text()).toBe('the app');
    const other = new WebSocket(`${withApp.ws}/other`);
    const closed = await new Promise((resolve) => {
      other.onerror = () => resolve('refused');
      other.onopen = () => resolve('opened');
    });
    expect(closed).toBe('refused');
  });
});
