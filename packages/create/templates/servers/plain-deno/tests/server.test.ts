/**
 * The generated test of the server: the conformance runner of WebKrnl passes
 * against it with real sockets, and the API keeps a note.
 */
import { runConformance } from '@webkrnl/transport/conformance';

import { createApp } from '../src/app.ts';

// The runner opens sockets that the server closes after the test.
const test = { sanitizeOps: false, sanitizeResources: false };

Deno.test({
  ...test,
  name: '{{name}} server: the conformance runner and the API',
  async fn() {
    const { core, handler } = createApp();
    const server = Deno.serve({ port: 0, hostname: '127.0.0.1', onListen: () => {} }, handler);
    const base = `127.0.0.1:${server.addr.port}`;
    try {
      const results = await runConformance({
        url: `ws://${base}/socket`,
        http: `http://${base}/global`,
        token: 'test-user',
      });
      const failed = results.filter((result) => !result.passed);
      if (failed.length > 0) throw new Error(`Failed rules: ${JSON.stringify(failed)}`);

      const put = await fetch(`http://${base}/api/notes/n1`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: 'Buy tea' }),
      });
      await put.body?.cancel();
      if (put.status !== 200) throw new Error(`PUT answered ${put.status}.`);
      const ids = await (await fetch(`http://${base}/api/notes`)).json();
      if (JSON.stringify(ids) !== '["n1"]') throw new Error(`GET answered ${JSON.stringify(ids)}.`);
    } finally {
      core.close();
      await server.shutdown();
    }
  },
});
