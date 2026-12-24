/**
 * The generated test of the server: wrangler runs the Worker in workerd, the
 * conformance runner of WebKrnl passes against it with real sockets, and the
 * API keeps a note.
 */
import { runConformance } from '@webkrnl/transport/conformance';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { unstable_startWorker } from 'wrangler';

let worker: Awaited<ReturnType<typeof unstable_startWorker>>;
let base = '';
beforeAll(async () => {
  worker = await unstable_startWorker({ config: 'wrangler.toml', dev: { server: { port: 0 } } });
  base = (await worker.url).host;
}, 60_000);
afterAll(async () => {
  await worker?.dispose();
});

describe('{{name}} server', () => {
  it('passes every rule of the WebKrnl conformance runner', async () => {
    const results = await runConformance({
      url: `ws://${base}/socket`,
      http: `http://${base}/global`,
      token: 'test-user',
    });
    expect(results.filter((result) => !result.passed)).toEqual([]);
  });

  it('keeps a note, and answers the health check', async () => {
    const put = await fetch(`http://${base}/api/notes/n1`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: 'Buy tea' }),
    });
    expect(put.status).toBe(200);
    expect(await (await fetch(`http://${base}/api/notes`)).json()).toEqual(['n1']);
    expect((await fetch(`http://${base}/health`)).status).toBe(204);
  });
});
