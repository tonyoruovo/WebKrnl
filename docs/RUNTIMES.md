# Runtimes

This page tells you on which JavaScript runtimes each package works. JSR shows the same data on the page of each package ("Runtime compatibility").

## The values

| Value      | Meaning                                                                       |
| ---------- | ----------------------------------------------------------------------------- |
| Yes        | CI runs the tests or a gate of the package on this runtime.                   |
| No         | The package cannot work on this runtime. It needs the API of another runtime. |
| Not tested | Nobody tested the package on this runtime. It can work, or not.               |

A "Yes" needs evidence in CI. The column "Evidence" tells you where it is.

## The table

<!-- runtimes:begin (node scripts/runtimes.ts write) -->

| Package                   | Browsers | Deno       | Node.js | Workers (workerd) | Bun        | LLRT       | Evidence                                                                                                          |
| ------------------------- | -------- | ---------- | ------- | ----------------- | ---------- | ---------- | ----------------------------------------------------------------------------------------------------------------- |
| `@webkrnl/core`           | Yes      | Yes        | Yes     | Yes               | Yes        | Not tested | Browser and Node tests; the Deno smoke tests; the platform boot on Bun; the Workers gate (through `server-core`). |
| `@webkrnl/state`          | Yes      | Yes        | Yes     | Not tested        | Yes        | Not tested | Browser and Node tests; the Deno smoke tests and platform boot; the platform boot on Bun.                         |
| `@webkrnl/security`       | Yes      | Yes        | Yes     | Not tested        | Yes        | Not tested | Browser and Node tests; the platform boot on Deno and Bun (Crypto, Consent).                                      |
| `@webkrnl/transport`      | Yes      | Yes        | Yes     | Not tested        | Yes        | Not tested | Browser and Node tests; the platform boot and the conformance runner on Deno and Bun. The hub needs a browser.    |
| `@webkrnl/diagnostics`    | Yes      | Yes        | Yes     | Not tested        | Yes        | Not tested | Node tests; the browser M9 gate; the Deno smoke tests; the platform boot on Deno and Bun.                         |
| `@webkrnl/branding`       | Yes      | Yes        | Yes     | Not tested        | Yes        | Not tested | Browser and Node tests; the platform boot on Deno and Bun (Translation, Design System).                           |
| `@webkrnl/platform`       | Yes      | Yes        | Yes     | Not tested        | Yes        | Not tested | Browser and Node tests; the boot and stop of every case on Deno and Bun.                                          |
| `@webkrnl/vue`            | Yes      | Not tested | Yes     | Not tested        | Not tested | Not tested | Node tests with Vue; the template gate builds a browser app. No test in a browser yet.                            |
| `@webkrnl/react`          | Yes      | Not tested | Yes     | Not tested        | Not tested | Not tested | Browser and Node tests; the template gate builds a browser app.                                                   |
| `@webkrnl/svelte`         | Yes      | Not tested | Yes     | Not tested        | Not tested | Not tested | Node tests with Svelte; the template gate builds a browser app. No test in a browser yet.                         |
| `@webkrnl/angular`        | Yes      | Not tested | Yes     | Not tested        | Not tested | Not tested | Node tests with Angular; the template gate builds a browser app. No test in a browser yet.                        |
| `@webkrnl/server-core`    | No       | Yes        | Yes     | Yes               | Yes        | Not tested | The conformance runner against each server package on its own runtime.                                            |
| `@webkrnl/server-node`    | No       | Not tested | Yes     | No                | Not tested | Not tested | Node tests and the conformance runner. It uses `node:http`.                                                       |
| `@webkrnl/server-deno`    | No       | Yes        | No      | No                | No         | Not tested | The conformance runner on `Deno.serve`.                                                                           |
| `@webkrnl/server-bun`     | No       | No         | No      | No                | Yes        | Not tested | The conformance runner on `Bun.serve`.                                                                            |
| `@webkrnl/server-workers` | No       | No         | No      | Yes               | No         | Not tested | The Workers gate in `workerd` (Miniflare). It needs Durable Objects.                                              |
| `@webkrnl/express`        | No       | Not tested | Yes     | No                | Not tested | Not tested | The conformance runner against a real Express app on Node.                                                        |
| `@webkrnl/nest`           | No       | Not tested | Yes     | No                | Not tested | Not tested | The conformance runner against real Nest apps (Express and Fastify) on Node.                                      |
| `@webkrnl/next`           | No       | Not tested | Yes     | Not tested        | Not tested | Not tested | Node tests of the route handlers. The Edge runtime is not tested.                                                 |
| `@webkrnl/create`         | No       | Not tested | Yes     | No                | Not tested | Not tested | Node tests; the template gate runs it on Node. It is a command-line tool.                                         |

<!-- runtimes:end -->

## Where the data is

The data is in [`scripts/runtimes.ts`](../scripts/runtimes.ts). Do not edit the table by hand.

1. Change the record of the package in `scripts/runtimes.ts`.
2. Run `node scripts/runtimes.ts write`.
3. Run Prettier on this file.

`pnpm check:runtimes` fails when a package has no record, or when this table is not the data. CI runs it.

## JSR

JSR knows five runtimes: Browsers, Deno, Node.js, Cloudflare Workers (`workerd`) and Bun. You cannot set them in `jsr.json`. JSR sets them through its API, one package at a time:

```text
PATCH https://api.jsr.io/scopes/webkrnl/packages/<package>
{ "runtimeCompat": { "browser": true, "deno": true, "node": true, "workerd": null, "bun": true } }
```

"Not tested" is `null` in JSR, and JSR shows it as "unknown".

1. Run `node scripts/runtimes.ts jsr` to see the requests.
2. Set `JSR_TOKEN` to a token of a member of the scope `@webkrnl`.
3. Run `node scripts/runtimes.ts jsr --apply`.

The owner runs step 3, after a publish to JSR.

## LLRT

LLRT is the Low Latency Runtime of AWS for Lambda. JSR does not know LLRT, so the table has a column for it, and JSR does not get it. No package is tested on LLRT. The first candidates are `core` and `server-core`, for a server on Lambda. PLAN §6 has the open item.

## The gates of each runtime

| Runtime  | Gate in CI                                                                                         |
| -------- | -------------------------------------------------------------------------------------------------- |
| Browsers | The browser tests (`*.browser.spec.ts`) in Chromium, Firefox and WebKit, and the browser examples. |
| Node.js  | The Node tests (`*.spec.ts`), the examples, and the template gate.                                 |
| Deno     | `tests/deno/`: the smoke tests, the boot and stop of each case, and the conformance runner.        |
| Bun      | `tests/bun/`: the runtime gate (each boot case of the platform), and the conformance runner.       |
| Workers  | `scripts/workerd-gate.ts`: the conformance runner against `server-workers` in `workerd`.           |
