/**
 * @fileoverview
 * @summary Health servers for the browser test of the reachability probe (vitest `globalSetup`, CC-15).
 * @description
 * A control server on 127.0.0.1 makes health servers on request, so each
 * browser of a run has its own server. The control server sends CORS
 * headers, so a test page on another origin can call it.
 *
 * ```text
 *   POST /servers               a new health server: { "port": 41234 }
 *   POST /servers/<port>/stop   close it and its connections (then: connection refused)
 *   POST /servers/<port>/start  listen again on the same port
 *   GET  <health>/health        204, with no CORS headers
 *   ```
 *
 * @example
 * In vitest.config.ts
 * ```ts
 * test: { globalSetup: ['./scripts/test-probe-server.ts'] }
 * ```
 *
 * @author MathAid
 */

import { createServer, type Server } from 'node:http';
import type { AddressInfo, Socket } from 'node:net';

import type { TestProject } from 'vitest/node';

declare module 'vitest' {
  export interface ProvidedContext {
    /** The port of the control server of the health servers. */
    probeControlPort: number;
  }
}

/** A health server that can stop and start again on the same port. */
interface IHealthServer {
  server: Server;
  sockets: Set<Socket>;
  port: number;
}

function healthServer(): Server {
  return createServer((_request, response) => response.writeHead(204).end());
}

function track(entry: IHealthServer) {
  entry.server.on('connection', (socket) => {
    entry.sockets.add(socket);
    socket.on('close', () => entry.sockets.delete(socket));
  });
}

function listen(server: Server, port = 0): Promise<number> {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve((server.address() as AddressInfo).port));
  });
}

function close(entry: IHealthServer): Promise<void> {
  for (const socket of entry.sockets) socket.destroy();
  return new Promise((resolve) => entry.server.close(() => resolve()));
}

export default function setup(project: TestProject) {
  const servers = new Map<number, IHealthServer>();
  const control = createServer(async (request, response) => {
    const send = (status: number, body: unknown) => {
      response.writeHead(status, {
        'content-type': 'application/json',
        'access-control-allow-origin': '*',
      });
      response.end(JSON.stringify(body));
    };
    if (request.method === 'OPTIONS') return send(204, null);
    const match = /^\/servers(?:\/(\d+)\/(stop|start))?$/.exec(request.url ?? '');
    if (!match || request.method !== 'POST') return send(404, { error: 'not found' });
    try {
      if (!match[1]) {
        const entry: IHealthServer = { server: healthServer(), sockets: new Set(), port: 0 };
        track(entry);
        entry.port = await listen(entry.server);
        servers.set(entry.port, entry);
        return send(200, { port: entry.port });
      }
      const entry = servers.get(Number(match[1]));
      if (!entry) return send(404, { error: 'unknown server' });
      if (match[2] === 'stop') await close(entry);
      else {
        entry.server = healthServer();
        track(entry);
        await listen(entry.server, entry.port);
      }
      return send(200, { port: entry.port });
    } catch (error) {
      return send(500, { error: String(error) });
    }
  });
  return new Promise<() => Promise<void>>((resolve) => {
    void listen(control).then((port) => {
      project.provide('probeControlPort', port);
      resolve(async () => {
        await Promise.all([...servers.values()].map(close));
        await new Promise((done) => control.close(() => done(undefined)));
      });
    });
  });
}
