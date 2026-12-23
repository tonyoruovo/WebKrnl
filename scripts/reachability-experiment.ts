/**
 * @fileoverview
 * @summary The CC-15 experiment: can a page tell "the server answered" from "the request did not reach the server"?
 * @description
 * Run with `pnpm check:reachability`. The script serves a page on
 * `http://localhost:<a>` and a target server on `http://127.0.0.1:<b>`, so
 * every request is cross-origin and cross-site, and the target sends no CORS
 * headers. In each browser installation that launches, the page sends each
 * case with each method, and the script prints one table for each browser.
 *
 * ```text
 *   methods   no-cors GET (the request of the probe), no-cors HEAD, cors GET,
 *             and the Resource Timing entry of each request
 *   reached   200 JSON with nosniff, 200 with Timing-Allow-Origin, 200 with CORS,
 *             204, 3xx to a server that is down, 404, 500, 503
 *   not       a closed port, a name that does not resolve, TLS to a plain HTTP port,
 *   reached   no answer (a timeout), a connection that closes before an answer
 *   ```
 *
 * A `no-cors` request cannot use `redirect: 'manual'` (the Fetch standard
 * makes the `Request` constructor throw a `TypeError`), so the probe follows
 * redirects. A redirect to a server that is down then counts as "not
 * reached": the column "probe" shows what the probe must answer.
 *
 * The script exits with code 1 when the request of the probe (`no-cors`
 * GET) gives a wrong answer in a browser. Select browsers with
 * `BROWSERS=edge,webkit`. Print JSON with `--json`.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

import { chromium, firefox, webkit } from 'playwright';

import { contextOptionsFor, launchOptionsFor, selectInstallations } from '../playwright.config.ts';

/** One case: a URL on the target, whether the request reaches the server, and what the probe must answer. */
interface ICase {
  readonly name: string;
  readonly path: string;
  readonly reached: boolean;
  readonly probe: boolean;
}

/** What a method gave for one case, in one browser. */
interface IOutcome {
  readonly result: string;
  readonly timing: string;
}

const TIMEOUT_MS = 8_000;
const json = process.argv.includes('--json');

/** Starts a server on 127.0.0.1 and returns it with its port. */
function listen(
  handler: (request: IncomingMessage, response: ServerResponse) => void,
  host = '127.0.0.1',
): Promise<{ server: Server; port: number }> {
  const server = createServer(handler);
  return new Promise((resolve) => {
    server.listen(0, host, () => resolve({ server, port: (server.address() as AddressInfo).port }));
  });
}

/** A port that nothing listens on: bind it, then close it. */
async function closedPort(): Promise<number> {
  const { server, port } = await listen(() => {});
  await new Promise((done) => server.close(done));
  return port;
}

const down = await closedPort();
const hanging = new Set<ServerResponse>();
const target = await listen((request, response) => {
  const path = new URL(request.url ?? '/', 'http://x').pathname;
  const body = '{"ok":true}';
  switch (path) {
    case '/json':
      response.writeHead(200, {
        'content-type': 'application/json',
        'x-content-type-options': 'nosniff',
      });
      return void response.end(body);
    case '/tao':
      response.writeHead(200, {
        'content-type': 'application/json',
        'x-content-type-options': 'nosniff',
        'timing-allow-origin': '*',
      });
      return void response.end(body);
    case '/cors':
      response.writeHead(200, {
        'content-type': 'application/json',
        'access-control-allow-origin': '*',
      });
      return void response.end(body);
    case '/204':
      return void response.writeHead(204).end();
    case '/redirect-down':
      return void response.writeHead(302, { location: `http://127.0.0.1:${down}/` }).end();
    case '/404':
      response.writeHead(404, { 'content-type': 'text/html' });
      return void response.end('<h1>Not found</h1>');
    case '/500':
      response.writeHead(500, { 'content-type': 'text/plain' });
      return void response.end('error');
    case '/503':
      response.writeHead(503, { 'content-type': 'text/plain', 'retry-after': '5' });
      return void response.end('busy');
    case '/hang':
      return void hanging.add(response);
    case '/reset':
      return void request.socket.destroy();
    default:
      return void response.writeHead(404).end();
  }
});
const page = await listen((_request, response) => {
  response.writeHead(200, { 'content-type': 'text/html' });
  response.end('<!doctype html><title>CC-15 experiment</title>');
});

const base = `http://127.0.0.1:${target.port}`;
const yes = { reached: true, probe: true };
const no = { reached: false, probe: false };
const CASES: readonly ICase[] = [
  { name: '200 JSON, nosniff', path: `${base}/json`, ...yes },
  { name: '200 with Timing-Allow-Origin', path: `${base}/tao`, ...yes },
  { name: '200 with CORS headers', path: `${base}/cors`, ...yes },
  { name: '204', path: `${base}/204`, ...yes },
  { name: '302 to a closed port', path: `${base}/redirect-down`, reached: true, probe: false },
  { name: '404 HTML', path: `${base}/404`, ...yes },
  { name: '500', path: `${base}/500`, ...yes },
  { name: '503', path: `${base}/503`, ...yes },
  { name: 'closed port', path: `http://127.0.0.1:${down}/`, ...no },
  { name: 'name does not resolve', path: 'http://webkrnl-probe.invalid/', ...no },
  { name: 'TLS to a plain HTTP port', path: `https://127.0.0.1:${target.port}/json`, ...no },
  { name: 'no answer (timeout)', path: `${base}/hang`, ...no },
  { name: 'closed before an answer', path: `${base}/reset`, ...no },
];

/** The methods, in the order of the columns. The probe sends `no-cors`. */
const METHODS = ['no-cors', 'head', 'cors'] as const;
const PROBE_METHOD = 'no-cors';

/** Runs in the page: each case with each method. */
async function runInPage(input: {
  cases: readonly ICase[];
  methods: readonly string[];
  timeoutMs: number;
}): Promise<Record<string, Record<string, IOutcome>>> {
  performance.setResourceTimingBufferSize(1_000);
  // The request of the probe: no cookies, no referrer, no cache.
  const probe: RequestInit = {
    mode: 'no-cors',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
  };
  const init: Record<string, RequestInit> = {
    'no-cors': probe,
    head: { ...probe, method: 'HEAD' },
    cors: { mode: 'cors', cache: 'no-store' },
  };
  const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
  const results: Record<string, Record<string, IOutcome>> = {};
  let n = 0;
  for (const item of input.cases) {
    results[item.name] = {};
    for (const method of input.methods) {
      const url = `${item.path}?n=${++n}`;
      let result: string;
      try {
        const response = await fetch(url, {
          ...init[method],
          signal: AbortSignal.timeout(input.timeoutMs),
        });
        result = `${response.type} ${response.status}`;
      } catch (error) {
        result = error instanceof Error ? error.name : String(error);
      }
      // The browser adds the entry after the fetch ends, in a later task.
      let entries: PerformanceEntryList = [];
      for (let i = 0; i < 10 && entries.length === 0; i++) {
        await wait(50);
        entries = performance.getEntriesByName(url, 'resource');
      }
      const entry = entries[0] as
        (PerformanceResourceTiming & { responseStatus?: number }) | undefined;
      const timing = entry
        ? `entry s=${entry.responseStatus ?? '-'} rs=${entry.responseStart > 0 ? 1 : 0} t=${entry.transferSize}`
        : 'none';
      results[item.name]![method] = { result, timing };
    }
  }
  return results;
}

/** Tells whether a result of the probe method means "reached". */
const isReached = (result: string) => result.startsWith('opaque ');

const engines = { chromium, firefox, webkit };
const report: Record<string, Record<string, Record<string, IOutcome>> | string> = {};
let wrong = 0;
for (const installation of selectInstallations()) {
  let browser;
  try {
    browser = await engines[installation.engine].launch({
      ...launchOptionsFor(installation),
      headless: true,
      timeout: 30_000,
    });
  } catch (error) {
    report[installation.id] = `did not launch: ${(error as Error).message.split('\n')[0]}`;
    continue;
  }
  const context = await browser.newContext(contextOptionsFor(installation));
  const tab = await context.newPage();
  await tab.goto(`http://localhost:${page.port}/`);
  const results = await tab.evaluate(runInPage, {
    cases: CASES,
    methods: METHODS,
    timeoutMs: TIMEOUT_MS,
  });
  report[`${installation.id} ${browser.version()}`] = results;
  for (const item of CASES) {
    if (isReached(results[item.name]![PROBE_METHOD]!.result) !== item.probe) wrong++;
  }
  await browser.close();
}

for (const response of hanging) response.destroy();
target.server.close();
page.server.close();

if (json) console.log(JSON.stringify(report, null, 2));
else {
  for (const [browser, results] of Object.entries(report)) {
    console.log(`\n### ${browser}\n`);
    if (typeof results === 'string') {
      console.log(results);
      continue;
    }
    const head = METHODS.flatMap((m) => [m, `${m} timing`]);
    console.log(`| case | reached | probe | ${head.join(' | ')} |`);
    console.log(`| --- | --- | --- | ${head.map(() => '---').join(' | ')} |`);
    for (const item of CASES) {
      const cells = METHODS.flatMap((m) => {
        const outcome = results[item.name]![m]!;
        return [outcome.result, outcome.timing];
      });
      const answers = [item.reached, item.probe].map((value) => (value ? 'yes' : 'no'));
      console.log(`| ${item.name} | ${answers.join(' | ')} | ${cells.join(' | ')} |`);
    }
  }
  console.log(
    `\nThe request of the probe (${PROBE_METHOD}) gave ${wrong} wrong answer(s). "opaque 0" means reached.`,
  );
}
process.exitCode = wrong ? 1 : 0;
