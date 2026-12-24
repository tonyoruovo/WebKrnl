/**
 * The Workers binding (ARCHITECTURE §25.2) with stand-ins for
 * `WebSocketPair`, the `101` response and the Durable Object namespace. The
 * conformance runner of Realtime goes through the `fetch` of the Worker to
 * the object, as on Cloudflare.
 */
import type { ISocketLike } from '@webkrnl/transport';
import { runConformance } from '@webkrnl/transport/conformance';
import { describe, expect, it } from 'vitest';

import {
  WorkersBindingError,
  WorkersRuntimeError,
  createHubObject,
  createWorkersHandler,
  type IWorkersRuntime,
  type IWorkersSocket,
} from '../src';

type TListener = (event: { readonly data?: unknown }) => void;

/** One end of a stand-in `WebSocketPair`. */
class End implements IWorkersSocket {
  other!: End;
  accepted = false;
  open = true;
  private readonly listeners: Record<string, TListener[]> = { message: [], close: [], error: [] };
  accept() {
    this.accepted = true;
  }
  send(data: string) {
    setTimeout(() => this.other.open && this.other.emit('message', { data }), 1);
  }
  close() {
    for (const end of [this, this.other]) {
      if (!end.open) continue;
      end.open = false;
      setTimeout(() => end.emit('close', {}), 1);
    }
  }
  addEventListener(type: 'message' | 'close' | 'error', listener: TListener) {
    this.listeners[type]!.push(listener);
  }
  emit(type: string, event: { readonly data?: unknown }) {
    for (const listener of this.listeners[type] ?? []) listener(event);
  }
}

const runtime: IWorkersRuntime = {
  pair() {
    const client = new End();
    const server = new End();
    client.other = server;
    server.other = client;
    return [client, server];
  },
  upgrade: (client) => ({ status: 101, webSocket: client }) as unknown as Response,
};

const authenticate = ({ token }: { token: string | null }) =>
  token === 'alice' || token === 'bob' ? { userId: token } : null;

/** A Worker and the namespace of its Durable Objects, one object for each name. */
function deploy(shard?: (request: Request) => string) {
  const Hub = createHubObject((env) => ({
    authenticate,
    runtime,
    pollTimeoutMs: Number(env.POLL_MS),
  }));
  const objects = new Map<string, InstanceType<typeof Hub>>();
  const env: Record<string, unknown> = {
    POLL_MS: 1_000,
    WEBKRNL_HUB: {
      idFromName: (name: string) => name,
      get: (id: unknown) => {
        const name = String(id);
        if (!objects.has(name)) objects.set(name, new Hub({}, env));
        return objects.get(name)!;
      },
    },
  };
  const worker = createWorkersHandler({
    binding: 'WEBKRNL_HUB',
    ...(shard ? { shard } : {}),
    fallback: () => new Response('the application'),
  });
  /** A socket of the conformance runner: an upgrade through the Worker. */
  const socket = (url: string): ISocketLike => {
    const like: ISocketLike & { readyState: number } = {
      readyState: 0,
      onopen: null,
      onmessage: null,
      onclose: null,
      onerror: null,
      send: (data) => client?.send(String(data)),
      close: () => client?.close(),
    };
    let client: End | null = null;
    void worker
      .fetch(new Request(url.replace(/^ws/, 'http'), { headers: { upgrade: 'websocket' } }), env)
      .then((response) => {
        client = (response as unknown as { webSocket: End }).webSocket;
        client.accept();
        client.addEventListener('message', (event) => like.onmessage?.({ data: event.data }));
        client.addEventListener('close', () => {
          like.readyState = 3;
          like.onclose?.({ code: 1000 });
        });
        like.readyState = 1;
        like.onopen?.({});
      });
    return like;
  };
  const fetch = ((input: RequestInfo | URL, init?: RequestInit) =>
    worker.fetch(new Request(input, init), env)) as typeof globalThis.fetch;
  return { worker, env, objects, socket, fetch };
}

describe('the Workers binding', () => {
  it('passes every rule of the conformance runner through the Worker and the Durable Object', async () => {
    const { socket, fetch, objects } = deploy();
    const results = await runConformance({
      url: 'wss://app.example/socket',
      http: 'https://app.example/global',
      token: 'alice',
      socket,
      fetch,
      timeoutMs: 500,
    });
    expect(results.filter((r) => !r.passed)).toEqual([]);
    expect(results).toHaveLength(7);
    expect([...objects.keys()]).toEqual(['global']);
  });

  it('sends each shard to its own object, and other paths to the fallback', async () => {
    const { worker, env, objects } = deploy((request) => new URL(request.url).hostname);
    await worker.fetch(
      new Request('https://a.example/global/poll?channels=platform:global', {
        headers: { authorization: 'Bearer alice' },
      }),
      env,
    );
    await worker.fetch(
      new Request('https://b.example/global/poll?channels=platform:global', {
        headers: { authorization: 'Bearer alice' },
      }),
      env,
    );
    expect([...objects.keys()]).toEqual(['a.example', 'b.example']);
    expect(await (await worker.fetch(new Request('https://a.example/'), env)).text()).toBe(
      'the application',
    );
    expect((await worker.fetch(new Request('https://a.example/socket'), env)).status).toBe(426);
  });

  it('throws for a missing binding, and for an upgrade outside Workers', async () => {
    const worker = createWorkersHandler({ binding: 'MISSING' });
    await expect(worker.fetch(new Request('https://a.example/socket'), {})).rejects.toThrow(
      WorkersBindingError,
    );
    expect((await worker.fetch(new Request('https://a.example/'), {})).status).toBe(404);
    const Hub = createHubObject({ authenticate });
    await expect(
      new Hub({}, {}).fetch(
        new Request('https://a.example/socket', { headers: { upgrade: 'websocket' } }),
      ),
    ).rejects.toThrow(WorkersRuntimeError);
  });
});
