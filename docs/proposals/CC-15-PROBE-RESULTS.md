# CC-15: How a page tells "the server answered" from "not reached"

The test of 2026-12-23 for the reachability probe ([ARCHITECTURE §10.1.1](../ARCHITECTURE.md#1011-the-reachability-probe-cc-15)). The owner asked for a test of both methods, `no-cors` and Resource Timing, in each supported browser.

## Result

- **`no-cors` works in every engine.** A `no-cors` GET (or HEAD) resolves with an opaque response for every answer of the server, and rejects for every failure. It gave no wrong answer in Chromium, Firefox or WebKit, on Linux or Windows. The probe uses it.
- **Resource Timing does not work.** No engine separates a CORS error from a network failure with it. Chromium and Firefox add the same empty entry in both cases. WebKit adds no entry in both cases.
- **Redirects.** The Fetch standard does not allow `redirect: 'manual'` with `no-cors`: the request throws a `TypeError` in every engine. So the probe follows redirects, and a redirect to a server that is down counts as not reached.
- **The name of a timeout error** differs: `TimeoutError` in Chromium and Firefox, `AbortError` in WebKit. The probe does not read the name: any rejection means "not reached".

## Method

`pnpm check:reachability` (`scripts/reachability-experiment.ts`) serves a page on `http://localhost:<a>` and a target server on `http://127.0.0.1:<b>`. So each request is cross-origin and cross-site. The target sends no CORS headers, except in the case "200 with CORS headers". In each browser, the page sends each case with three methods:

- **no-cors**: the request of the probe: `{ mode: 'no-cors', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }`.
- **head**: the same request with `method: 'HEAD'`.
- **cors**: `{ mode: 'cors', cache: 'no-store' }`.

After each request, the page reads the Resource Timing entry of its URL: `s` is `responseStatus`, `rs` is 1 when `responseStart` is above 0, and `t` is `transferSize`. The timeout is 8 s. CI runs the script in the job "Browser tests and examples", and the script fails when the `no-cors` request gives a wrong answer.

The browsers: Chromium 153 and mobile Chromium, Firefox 155, WebKit 26.6 and mobile WebKit on Linux (CI run 51405378446). Chrome 159, Edge 158 and WebKit 26.6 on Windows 11 (a local run). The Playwright builds of Chromium and Firefox do not start on the Windows machine, so Firefox has Linux results only.

## The results of the `no-cors` request

"reached" is the owner rule. "probe" is what the probe must answer: the same, except for a redirect to a server that is down. "opaque" means that the request resolved.

| Case                                | Reached | Probe | Chromium 153, Chrome 159, Edge 158 | Firefox 155  | WebKit 26.6 |
| ----------------------------------- | ------- | ----- | ---------------------------------- | ------------ | ----------- |
| 200 JSON with `nosniff`             | yes     | yes   | opaque                             | opaque       | opaque      |
| 200 with `Timing-Allow-Origin`      | yes     | yes   | opaque                             | opaque       | opaque      |
| 200 with CORS headers               | yes     | yes   | opaque                             | opaque       | opaque      |
| 204                                 | yes     | yes   | opaque                             | opaque       | opaque      |
| 302 to a closed port                | yes     | no    | TypeError                          | TypeError    | TypeError   |
| 404 HTML                            | yes     | yes   | opaque                             | opaque       | opaque      |
| 500                                 | yes     | yes   | opaque                             | opaque       | opaque      |
| 503                                 | yes     | yes   | opaque                             | opaque       | opaque      |
| A closed port                       | no      | no    | TypeError                          | TypeError    | TypeError   |
| A name that does not resolve        | no      | no    | TypeError                          | TypeError    | TypeError   |
| TLS to a plain HTTP port            | no      | no    | TypeError                          | TypeError    | TypeError   |
| No answer (timeout)                 | no      | no    | TimeoutError                       | TimeoutError | AbortError  |
| The connection closes before answer | no      | no    | TypeError                          | TypeError    | TypeError   |

The `head` request gave the same results as `no-cors` in every engine. The mobile emulations gave the same results as their engines.

## The results of Resource Timing (the `cors` request)

The `cors` request rejects with a `TypeError` for every case without CORS headers, so the page needs another signal. The table shows the Resource Timing entry of the `cors` request.

| Case                           | Chromium             | Firefox              | WebKit             |
| ------------------------------ | -------------------- | -------------------- | ------------------ |
| 200 JSON (a CORS error)        | entry s=0 rs=0 t=0   | entry s=0 rs=0 t=0   | no entry           |
| 200 with `Timing-Allow-Origin` | entry s=0 rs=0 t=0   | entry s=0 rs=1 t=300 | no entry           |
| 200 with CORS headers          | entry s=200 rs=0 t=0 | entry s=200 rs=0 t=0 | entry s=- rs=0 t=0 |
| 404, 500, 503 (CORS errors)    | entry s=0 rs=0 t=0   | entry s=0 rs=0 t=0   | no entry           |
| A closed port, DNS, TLS, reset | entry s=0 rs=0 t=0   | entry s=0 rs=0 t=0   | no entry           |
| No answer (timeout)            | entry s=0 rs=0 t=0   | entry s=0 rs=0 t=0   | no entry           |

In each column, a CORS error and a network failure give the same row. WebKit does not have `responseStatus` (`s=-`). With `no-cors`, WebKit shows `rs=1` only for the answer with `Timing-Allow-Origin`. A server that can send that header can also send CORS headers, so this does not help the probe.

## Run it again

```bash
pnpm check:reachability                 # every browser installation that starts
BROWSERS=edge,webkit pnpm check:reachability
pnpm check:reachability --json          # the raw results
```
