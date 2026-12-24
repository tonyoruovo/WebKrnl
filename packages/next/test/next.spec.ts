/**
 * The Next wrapper (ARCHITECTURE §25.3): the route handlers serve the HTTP
 * endpoints of the conformance runner. A route handler of Next cannot accept
 * a WebSocket, so the sockets of the runner go to the same core in this
 * process, as a custom server with `@webkrnl/server-node` would do it.
 */
import { createServerCore, type IServerCore } from '@webkrnl/server-core';
import type { ISocketLike } from '@webkrnl/transport';
import { runConformance } from '@webkrnl/transport/conformance';
import { afterEach, describe, expect, it } from 'vitest';

import { createNextHandlers } from '../src';

const cores: IServerCore[] = [];
afterEach(async () => {
  for (const core of cores.splice(0)) await core.close();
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

describe('the Next wrapper', () => {
  it('serves the HTTP endpoints of the conformance runner', async () => {
    const core = createServerCore({
      authenticate: ({ token }) => (token === 'alice' ? { userId: 'alice' } : null),
    });
    cores.push(core);
    const { GET, POST } = createNextHandlers(core);
    const results = await runConformance({
      url: 'ws://app.example/socket',
      http: 'https://app.example/global',
      token: 'alice',
      socket: (url) => inProcessSocket(core, url),
      fetch: ((input: RequestInfo | URL, init?: RequestInit) => {
        const request = new Request(input, init);
        return request.method === 'POST' ? POST(request) : GET(request);
      }) as typeof fetch,
      timeoutMs: 500,
    });
    expect(results.filter((r) => !r.passed)).toEqual([]);
    expect(results.map((r) => r.rule)).toContain('http-poll');
  });

  it('answers 404 for a path that is not of WebKrnl', async () => {
    const core = createServerCore({ authenticate: () => ({ userId: 'u' }) });
    cores.push(core);
    const { GET } = createNextHandlers(core);
    expect((await GET(new Request('https://app.example/global/other'))).status).toBe(404);
  });
});
