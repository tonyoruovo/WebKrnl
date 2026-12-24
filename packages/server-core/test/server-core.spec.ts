/**
 * The server handler (ARCHITECTURE §25.1, docs/WIRE-PROTOCOL.md): fake
 * sockets in one process, each rule of the protocol, the HTTP fallback, the
 * bus between cores, and the conformance runner of Realtime.
 */
import { GLOBAL_TOPIC as REALTIME_GLOBAL_TOPIC, type ISocketLike } from '@webkrnl/transport';
import { runConformance, testEnvelope } from '@webkrnl/transport/conformance';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  GLOBAL_TOPIC,
  SERVER_CLOSE_CODE,
  ServerCoreOptionsError,
  createMemoryBus,
  createServerCore,
  tokenOf,
  type IServerCore,
  type IServerCoreOptions,
} from '../src';

/** The users of the tests: a token is the id of its user. */
const USERS = new Set(['alice', 'bob']);
const authenticate: IServerCoreOptions['authenticate'] = ({ token }) =>
  token && USERS.has(token) ? { userId: token } : null;

const cores: IServerCore[] = [];
afterEach(async () => {
  for (const core of cores.splice(0)) await core.close();
});
function make(options: Partial<IServerCoreOptions> = {}) {
  const core = createServerCore({ authenticate, ...options });
  cores.push(core);
  return core;
}

/** A socket of a test client: the frames it got, and how it closed. */
function client(core: IServerCore, url = 'http://server.test/socket', headers?: HeadersInit) {
  const frames: Array<{ type: string; topic?: string; data?: unknown }> = [];
  const result = { frames, closed: null as null | { code: number; reason: string } };
  const connection = core.connect(
    {
      send: (text) => frames.push(JSON.parse(text)),
      close: (code, reason) => (result.closed = { code, reason }),
    },
    new Request(url, { headers }),
  );
  const send = (frame: object) => connection.receive(JSON.stringify(frame));
  return {
    ...result,
    get closed() {
      return result.closed;
    },
    connection,
    send,
  };
}
const messageId = (envelope: Record<string, unknown>) =>
  (envelope.metadata as { messageId: string }).messageId;
const flush = () => new Promise((resolve) => setTimeout(resolve, 5));
const ids = (frames: Array<{ type: string; data?: unknown }>, type: string) =>
  frames
    .filter((f) => f.type === type)
    .map((f) =>
      typeof f.data === 'string'
        ? f.data
        : (f.data as { metadata: { messageId: string } }).metadata.messageId,
    );

describe('the options', () => {
  it('refuses an option that is not valid', () => {
    expect(() => createServerCore({} as IServerCoreOptions)).toThrow(ServerCoreOptionsError);
    expect(() => make({ pollTimeoutMs: 0 })).toThrow('pollTimeoutMs');
    expect(() => make({ socketPath: 'socket' })).toThrow('socketPath');
    expect(() => make({ socketPath: '/x', httpPath: '/x' })).toThrow('httpPath');
    expect(() => make({ bus: {} as never })).toThrow('bus');
    try {
      make({ audience: 'x' as never });
    } catch (error) {
      expect((error as ServerCoreOptionsError).option).toBe('audience');
    }
  });

  it('keeps the reserved topic of Realtime', () => {
    expect(GLOBAL_TOPIC).toBe(REALTIME_GLOBAL_TOPIC);
  });
});

describe('authentication', () => {
  it('reads the token from the header, then the query, then the auth frame', async () => {
    expect(tokenOf(new Request('http://x/', { headers: { authorization: 'Bearer a' } }))).toBe('a');
    expect(tokenOf(new Request('http://x/?access_token=b'))).toBe('b');
    expect(tokenOf(new Request('http://x/'))).toBeNull();

    const core = make();
    const byQuery = client(core, 'http://server.test/socket?access_token=alice');
    const byFrame = client(core);
    byFrame.send({ type: 'auth', data: 'alice' });
    for (const c of [byQuery, byFrame]) c.send({ type: 'subscribe', topic: GLOBAL_TOPIC });
    await flush(); // the subscriptions arrive before another device publishes
    const sender = client(core, 'http://server.test/socket', { authorization: 'Bearer alice' });
    const envelope = testEnvelope('global', 'test:auth');
    sender.send({ type: 'publish', topic: GLOBAL_TOPIC, data: envelope });
    await flush();
    expect(ids(byQuery.frames, 'message')).toEqual([messageId(envelope)]);
    expect(ids(byFrame.frames, 'message')).toEqual([messageId(envelope)]);
    expect(ids(sender.frames, 'ack')).toEqual([messageId(envelope)]);
  });

  it('keeps the frames before the identity in order, and answers a ping at once', async () => {
    let release: (identity: { userId: string }) => void = () => {};
    const core = make({
      authenticate: ({ token }) =>
        token === 'slow'
          ? new Promise((resolve) => (release = resolve))
          : authenticate({ token } as never),
    });
    const watcher = client(core, 'http://server.test/socket?access_token=alice');
    watcher.send({ type: 'subscribe', topic: GLOBAL_TOPIC });
    const slow = client(core);
    slow.send({ type: 'ping' });
    slow.send({ type: 'auth', data: 'slow' });
    const envelope = testEnvelope('global', 'test:order');
    slow.send({ type: 'subscribe', topic: GLOBAL_TOPIC });
    slow.send({ type: 'publish', topic: GLOBAL_TOPIC, data: envelope });
    await flush();
    expect(slow.frames.map((f) => f.type)).toEqual(['pong']);
    release({ userId: 'alice' });
    await flush();
    expect(ids(slow.frames, 'ack')).toEqual([messageId(envelope)]);
    expect(ids(watcher.frames, 'message')).toEqual([messageId(envelope)]);
  });

  it('closes a socket with a refused token, without an identity in time, or with another user', async () => {
    const core = make({ authTimeoutMs: 20 });
    const refused = client(core, 'http://server.test/socket?access_token=mallory');
    const silent = client(core);
    const switching = client(core);
    switching.send({ type: 'auth', data: 'alice' });
    switching.send({ type: 'auth', data: 'bob' });
    await vi.waitFor(() => expect(silent.closed).not.toBeNull());
    expect(refused.closed?.code).toBe(SERVER_CLOSE_CODE.UNAUTHORIZED);
    expect(silent.closed?.code).toBe(SERVER_CLOSE_CODE.AUTH_TIMEOUT);
    expect(switching.closed?.code).toBe(SERVER_CLOSE_CODE.UNAUTHORIZED);
    expect(core.size).toBe(0);
  });

  it('lets the application allow a socket without a token (a cookie)', async () => {
    const core = make({
      authenticate: ({ token, request }) =>
        token ? null : { userId: request.headers.get('cookie') ?? 'anonymous' },
    });
    const a = client(core, 'http://server.test/socket', { cookie: 'session-1' });
    const b = client(core, 'http://server.test/socket', { cookie: 'session-1' });
    a.send({ type: 'subscribe', topic: 'platform:window:w-1' });
    const envelope = testEnvelope('window', 'test:cookie');
    b.send({ type: 'publish', topic: 'platform:window:w-1', data: envelope });
    await flush();
    expect(ids(a.frames, 'message')).toEqual([messageId(envelope)]);
  });

  it('reports an error of authenticate, and refuses the socket', async () => {
    const onError = vi.fn();
    const core = make({
      onError,
      authenticate: () => {
        throw new Error('The database is down.');
      },
    });
    const c = client(core, 'http://server.test/socket?access_token=alice');
    await flush();
    expect(c.closed?.code).toBe(SERVER_CLOSE_CODE.UNAUTHORIZED);
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'The database is down.' }),
    );
  });
});

describe('the audience', () => {
  async function three(core: IServerCore) {
    const a = client(core, 'http://server.test/socket?access_token=alice');
    const b = client(core, 'http://server.test/socket?access_token=alice');
    const other = client(core, 'http://server.test/socket?access_token=bob');
    for (const c of [a, b, other]) c.send({ type: 'subscribe', topic: GLOBAL_TOPIC });
    await flush();
    return { a, b, other };
  }

  it('sends a Global broadcast to the other connections of the same user, not back, and not to another user', async () => {
    const { a, b, other } = await three(make());
    const envelope = testEnvelope('global', 'test:global');
    a.send({ type: 'publish', topic: GLOBAL_TOPIC, data: envelope });
    await flush();
    expect(ids(b.frames, 'message')).toEqual([messageId(envelope)]);
    expect(ids(a.frames, 'message')).toEqual([]);
    expect(ids(other.frames, 'message')).toEqual([]);
    expect(ids(a.frames, 'ack')).toEqual([messageId(envelope)]);
    // The data is forwarded exactly as it came.
    expect(b.frames.find((f) => f.type === 'message')!.data).toEqual(envelope);

    // A repeat is forwarded and acknowledged again.
    a.send({ type: 'publish', topic: GLOBAL_TOPIC, data: envelope });
    await flush();
    expect(ids(b.frames, 'message')).toHaveLength(2);
    expect(ids(a.frames, 'ack')).toHaveLength(2);
  });

  it('sends a window envelope only to the same user on the same window id', async () => {
    const core = make();
    const sender = client(core, 'http://server.test/socket?access_token=alice');
    const same = client(core, 'http://server.test/socket?access_token=alice');
    const otherWindow = client(core, 'http://server.test/socket?access_token=alice');
    const otherUser = client(core, 'http://server.test/socket?access_token=bob');
    same.send({ type: 'subscribe', topic: 'platform:window:w-1' });
    otherWindow.send({ type: 'subscribe', topic: 'platform:window:w-2' });
    otherUser.send({ type: 'subscribe', topic: 'platform:window:w-1' });
    await flush();
    const envelope = testEnvelope('window', 'test:window');
    sender.send({ type: 'publish', topic: 'platform:window:w-1', data: envelope });
    await flush();
    expect(ids(same.frames, 'message')).toEqual([messageId(envelope)]);
    expect(ids(otherWindow.frames, 'message')).toEqual([]);
    expect(ids(otherUser.frames, 'message')).toEqual([]);
  });

  it('refuses an invalid envelope, a scope that does not fit, and an unknown reserved topic', async () => {
    const { a, b } = await three(make());
    const invalid = { ...testEnvelope('global', 'test:invalid'), eventId: '' };
    const wrongScope = testEnvelope('window', 'test:scope');
    a.send({ type: 'publish', topic: GLOBAL_TOPIC, data: invalid });
    a.send({ type: 'publish', topic: GLOBAL_TOPIC, data: wrongScope });
    a.send({ type: 'publish', topic: 'platform:other', data: testEnvelope('global', 'x') });
    a.send({ type: 'subscribe', topic: 'platform:window:' });
    await flush();
    expect(b.frames.filter((f) => f.type === 'message')).toEqual([]);
    expect(a.frames.filter((f) => f.type === 'ack')).toEqual([]);
  });

  it('keeps an application topic with the user by default, and follows the audience option', async () => {
    const core = make();
    const a = client(core, 'http://server.test/socket?access_token=alice');
    const b = client(core, 'http://server.test/socket?access_token=alice');
    const other = client(core, 'http://server.test/socket?access_token=bob');
    for (const c of [a, b, other]) c.send({ type: 'subscribe', topic: 'chat' });
    a.send({ type: 'publish', topic: 'chat', data: 'hi' });
    await flush();
    expect(b.frames).toEqual([{ type: 'message', topic: 'chat', data: 'hi' }]);
    expect(other.frames).toEqual([]);
    expect(a.frames).toEqual([]); // no echo, no ack on an application topic

    const rooms = make({ audience: ({ topic }) => (topic.startsWith('room:') ? topic : null) });
    const x = client(rooms, 'http://server.test/socket?access_token=alice');
    const y = client(rooms, 'http://server.test/socket?access_token=bob');
    for (const c of [x, y]) {
      c.send({ type: 'subscribe', topic: 'room:1' });
      c.send({ type: 'subscribe', topic: 'secret' });
    }
    x.send({ type: 'publish', topic: 'room:1', data: 'hello' });
    x.send({ type: 'publish', topic: 'secret', data: 'no' });
    await flush();
    expect(y.frames).toEqual([{ type: 'message', topic: 'room:1', data: 'hello' }]);
  });

  it('stops after unsubscribe, and drops a frame that is not JSON or has an unknown type', async () => {
    const { a, b } = await three(make());
    b.send({ type: 'unsubscribe', topic: GLOBAL_TOPIC });
    b.connection.receive('not json');
    b.send({ type: 'shout' });
    a.send({ type: 'publish', topic: GLOBAL_TOPIC, data: testEnvelope('global', 'test:unsub') });
    await flush();
    expect(b.frames).toEqual([]);
    expect(b.closed).toBeNull();
  });

  it('closes a socket that sends a frame that is too large', async () => {
    const core = make({ maxFrameBytes: 100 });
    const c = client(core, 'http://server.test/socket?access_token=alice');
    c.send({ type: 'publish', topic: 'chat', data: 'x'.repeat(200) });
    expect(c.closed?.code).toBe(SERVER_CLOSE_CODE.TOO_BIG);
  });
});

describe('the bus', () => {
  it('carries a broadcast between two cores of one process', async () => {
    const bus = createMemoryBus();
    const one = make({ bus });
    const two = make({ bus });
    const a = client(one, 'http://server.test/socket?access_token=alice');
    const b = client(two, 'http://server.test/socket?access_token=alice');
    b.send({ type: 'subscribe', topic: GLOBAL_TOPIC });
    await flush();
    const envelope = testEnvelope('global', 'test:bus');
    a.send({ type: 'publish', topic: GLOBAL_TOPIC, data: envelope });
    await flush();
    expect(ids(b.frames, 'message')).toEqual([messageId(envelope)]);
  });

  it('does not acknowledge a message that the bus could not send', async () => {
    const onError = vi.fn();
    const core = make({
      onError,
      bus: {
        publish: () => Promise.reject(new Error('Redis is down.')),
        subscribe: () => () => {},
      },
    });
    const a = client(core, 'http://server.test/socket?access_token=alice');
    a.send({ type: 'publish', topic: GLOBAL_TOPIC, data: testEnvelope('global', 'test:down') });
    await flush();
    expect(a.frames.filter((f) => f.type === 'ack')).toEqual([]);
    expect(onError).toHaveBeenCalled();
  });
});

describe('the HTTP fallback', () => {
  const post = (core: IServerCore, body: unknown, token = 'alice') =>
    core.handleHttp(
      new Request('http://server.test/global/publish', {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    );
  const poll = (core: IServerCore, query: string, init: RequestInit = {}, token = 'alice') =>
    core.handleHttp(
      new Request(`http://server.test/global/poll?${query}`, {
        ...init,
        headers: { authorization: `Bearer ${token}` },
      }),
    );

  it('publishes, polls with a cursor, and keeps each user apart', async () => {
    const core = make();
    const socket = client(core, 'http://server.test/socket?access_token=alice');
    socket.send({ type: 'subscribe', topic: GLOBAL_TOPIC });
    const first = (await (await poll(core, 'channels=platform:global'))!.json()) as {
      cursor: string;
    };
    expect(first).toEqual({ envelopes: [], cursor: '0' });

    const envelope = testEnvelope('global', 'test:http');
    const published = (await post(core, { channel: GLOBAL_TOPIC, envelope }))!;
    expect(published.status).toBe(200);
    expect(await published.json()).toEqual({ ack: messageId(envelope) });
    await flush();
    expect(ids(socket.frames, 'message')).toEqual([messageId(envelope)]);

    const next = (await (await poll(
      core,
      `channels=platform:global&cursor=${first.cursor}`,
    ))!.json()) as {
      envelopes: Array<{ channel: string; envelope: unknown }>;
      cursor: string;
    };
    expect(next.envelopes).toEqual([{ channel: GLOBAL_TOPIC, envelope }]);
    expect(next.cursor).toBe('1');
    const bob = (await (await poll(
      core,
      'channels=platform:global&cursor=0',
      { signal: AbortSignal.timeout(30) },
      'bob',
    ))!.json()) as { envelopes: unknown[] };
    expect(bob.envelopes).toEqual([]);
  });

  it('holds a poll until an envelope comes, and ends it on the timeout', async () => {
    const core = make({ pollTimeoutMs: 40 });
    const waiting = poll(core, 'channels=platform:global&cursor=0');
    const envelope = testEnvelope('global', 'test:wait');
    await post(core, { channel: GLOBAL_TOPIC, envelope });
    const body = (await (await waiting)!.json()) as { envelopes: unknown[] };
    expect(body.envelopes).toHaveLength(1);

    const started = Date.now();
    const empty = (await (await poll(core, 'channels=platform:global&cursor=1'))!.json()) as {
      envelopes: unknown[];
      cursor: string;
    };
    expect(empty).toEqual({ envelopes: [], cursor: '1' });
    expect(Date.now() - started).toBeGreaterThanOrEqual(30);
  });

  it('answers 401, 400, 405 and null for the other cases', async () => {
    const core = make();
    expect((await post(core, {}, 'mallory'))!.status).toBe(401);
    expect((await post(core, { channel: GLOBAL_TOPIC, envelope: { v: 1 } }))!.status).toBe(400);
    expect(
      (await post(core, { channel: 'chat', envelope: testEnvelope('global', 'x') }))!.status,
    ).toBe(400);
    expect((await poll(core, 'channels=chat'))!.status).toBe(400);
    expect((await poll(core, 'channels=platform:global&cursor=-1'))!.status).toBe(400);
    expect(
      (await core.handleHttp(
        new Request('http://server.test/global/publish', {
          headers: { authorization: 'Bearer alice' },
        }),
      ))!.status,
    ).toBe(405);
    expect(await core.handleHttp(new Request('http://server.test/other'))).toBeNull();
    // A cursor of an earlier run of the server starts again from now.
    expect(await (await poll(core, 'channels=platform:global&cursor=99'))!.json()).toEqual({
      envelopes: [],
      cursor: '0',
    });
  });

  it('closes the sockets and answers the polls when the core closes', async () => {
    const core = make();
    const c = client(core, 'http://server.test/socket?access_token=alice');
    await flush();
    const waiting = poll(core, 'channels=platform:global&cursor=0');
    await core.close();
    expect((await (await waiting)!.json()) as object).toEqual({ envelopes: [], cursor: '0' });
    expect(c.closed?.code).toBe(SERVER_CLOSE_CODE.GOING_AWAY);
    expect((await poll(core, 'channels=platform:global'))!.status).toBe(503);
    expect(client(core).closed?.code).toBe(SERVER_CLOSE_CODE.GOING_AWAY);
  });
});

/** A socket of the conformance runner that talks to the core in this process. */
function inProcessSocket(core: IServerCore, url: string): ISocketLike {
  let connection: ReturnType<IServerCore['connect']> | null = null;
  const socket: ISocketLike & { readyState: number } = {
    readyState: 0,
    onopen: null,
    onmessage: null,
    onclose: null,
    onerror: null,
    send: (data) => setTimeout(() => connection?.receive(String(data)), 1),
    close: (code = 1000) => {
      if (socket.readyState === 3) return;
      socket.readyState = 3;
      connection?.closed();
      setTimeout(() => socket.onclose?.({ code }), 1);
    },
  };
  setTimeout(() => {
    connection = core.connect(
      {
        send: (text) => setTimeout(() => socket.onmessage?.({ data: text }), 1),
        close: (code, reason) => {
          socket.readyState = 3;
          socket.onclose?.({ code, reason });
        },
      },
      new Request(url.replace(/^ws/, 'http')),
    );
    socket.readyState = 1;
    socket.onopen?.({});
  }, 1);
  return socket;
}

describe('conformance (docs/WIRE-PROTOCOL.md §5)', () => {
  it('passes every rule of the runner of Realtime, with the HTTP endpoints', async () => {
    const core = make();
    const results = await runConformance({
      url: 'ws://server.test/socket',
      http: 'http://server.test/global',
      token: 'alice',
      socket: (url) => inProcessSocket(core, url),
      fetch: (async (input: RequestInfo | URL, init?: RequestInit) =>
        (await core.handleHttp(new Request(input, init))) ??
        new Response('not found', { status: 404 })) as typeof fetch,
      timeoutMs: 500,
    });
    expect(results.map((r) => r.rule)).toEqual([
      'ping',
      'ack',
      'forward',
      'window',
      'refuse',
      'http-publish',
      'http-poll',
    ]);
    expect(results.filter((r) => !r.passed)).toEqual([]);
  });
});
