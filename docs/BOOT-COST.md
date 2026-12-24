# The boot cost of each subsystem (CC-20)

The time and the memory that the platform needs to start, on each runtime. The design is in [ARCHITECTURE §25.4](ARCHITECTURE.md#254-boot-cost-cc-20). The gate metric is the **95th percentile of 30 runs** (owner decision, 2026-12-23). No budget is checked yet: these numbers are the first measurement.

## How to measure

The numbers come from CI machines, so each table states its machine. Start a run with:

```bash
gh workflow run ci.yml --ref staging -f boot_cost=true -f boot_cost_runs=30
```

The run has three jobs: Node and the browsers (Vitest), Deno and Bun. Each job prints its tables in its log and its summary. Locally, `BOOT_COST=1 pnpm exec vitest run --project node tests/boot --silent=false` measures Node. `scripts/boot-cost-report.ts` makes the tables from the report lines.

| Case          | The platform with                                                           |
| ------------- | --------------------------------------------------------------------------- |
| `base`        | Global State, the Queue, the Notification Center and the Logger (always on) |
| one subsystem | the base and that subsystem (`sync` also needs `network`)                   |
| `catalogue`   | the defaults of `createPlatform`                                            |

The Hub needs a page of the site, and Auth, Realtime and Analytics need the configuration of an application, so they are not measured alone. Each case runs once to warm up, then 30 times. A run is `createPlatform` and `start()`, until every unit is `READY`. "Own init" is the time of the unit in `INITIALIZING`. The heap is the used heap after `start()` minus before (Chromium, Node, Deno and Bun give it). "Workers" counts the `Worker` and `SharedWorker` objects of a run.

## Result of 2026-12-24 (CI run 51568716126)

The whole catalogue, the 95th percentile, in milliseconds:

| Runtime               | base  | catalogue | slowest unit in the catalogue |
| --------------------- | ----- | --------- | ----------------------------- |
| Node 24.24            | 1.7   | 4.0       | Crypto                        |
| Bun 1.5.0             | 0.5   | 12.9      | Crypto (a worker)             |
| Deno 2.9.10           | 103.6 | 153.1     | Global State (100 ms)         |
| Chromium 153          | 123.9 | 634.4     | Storage                       |
| Chromium 153 (mobile) | 119.1 | 619.9     | Storage                       |
| Firefox 155           | 133.0 | 802.0     | Storage                       |
| WebKit 26.6           | 116.0 | 5372.0    | Storage (5 s)                 |
| WebKit 26.6 (mobile)  | 112.0 | 5387.0    | Storage (5 s)                 |

## Findings

1. **Global State adds about 100 ms to a boot in the browsers and in Deno.** When `sessionStorage` has the id of the tab, the tab identity (ARCHITECTURE §10.1) asks the other tabs for it and waits `probeTimeoutMs` (100 ms), because a duplicated tab copies `sessionStorage`. In an application this is every reload, but not the first load of a tab. In the measurement it is every run after the first. Every unit waits for Global State, so the whole boot waits. Node and Bun have no `sessionStorage`: each boot makes a new id and does not wait. See CC-36. **Fixed (2026-12-24):** each tab holds a Web Lock for its id, and a stored id whose lock is free is kept at once. A reload in WebKit now keeps its id in about 5 ms (it was about 110 ms). Deno has Web Locks too (the CI trace of CC-38 lists its `webLock` resources), so the runs on Deno should not wait either. The next measurement checks it.
2. **Storage waits 5 s in WebKit.** Storage tries the host `shared` first (`hosts: ['shared', 'virtual']`). In WebKit the shared worker does not answer the `hello` of the handshake, so the host fails after `handshakeTimeoutMs` (5 000 ms), and Storage moves to `virtual`. The M10 gate shows the same: a test takes about 6.8 s in WebKit and 1 s in Chrome. We did not check Safari on a real device. See CC-37. **Fixed (2026-12-24):** the cause was the key store, not the shared worker. A WebKit shared worker never ends a read of a stored `CryptoKey`. `KeyStore.open` now checks first and fails at once, so the boot moves to the main thread without the wait (CC-37, Result).
3. **The Deno process does not end after `platform.stop()`.** The first run of the Deno job measured every case, but the process stayed alive until the job was cancelled. The script now calls `Deno.exit(0)`. A worker or a timer of a subsystem keeps the event loop of Deno alive. See CC-38. **Fixed (2026-12-24):** the cause was the scheduler of `@webkrnl/core`, not a worker or a timer. Its `MessageChannel` listened all the time, and Deno has no `unref()` for a port. The scheduler now opens its channel only while tasks wait.

Crypto and Translation start a worker in the browsers, so each one costs 100 to 400 ms there. In Node they run without a worker.

## The tables

**Machine:** Intel(R) Xeon(R) Platinum 8370C CPU @ 2.80GHz, 4 cores, 15.6 GiB, linux 7.0.0-1024-azure.

#### Node v24.24.0

2026-12-24, 30 runs for each case. Times in ms, heap in MiB.

| Case         | p50 | p95 | max | heap p95 | workers | own init p95     |
| ------------ | --- | --- | --- | -------- | ------- | ---------------- |
| base         | 0.8 | 1.7 | 3.5 | 0.3      | 0       | global-state 0.3 |
| crypto       | 1.2 | 5.1 | 5.5 | 0.4      | 0       | 4.5              |
| storage      | 1.4 | 1.8 | 1.8 | 0.4      | 0       | 0.9              |
| consent      | 0.8 | 1.4 | 1.7 | 0.8      | 0       | 0.2              |
| settings     | 0.5 | 0.8 | 1.0 | 0.3      | 0       | 0.0              |
| network      | 0.7 | 1.2 | 1.2 | 0.3      | 0       | 0.1              |
| sync         | 0.8 | 1.1 | 1.1 | 0.4      | 0       | 0.2              |
| translation  | 0.9 | 1.4 | 1.5 | 0.3      | 0       | 0.3              |
| designSystem | 0.6 | 0.9 | 1.2 | 0.4      | 0       | 0.1              |
| catalogue    | 3.6 | 4.0 | 4.0 | 1.0      | 0       | crypto 0.8       |

The catalogue, by unit (p95):

| Unit          | init | ready |
| ------------- | ---- | ----- |
| consent       | 0.1  | 2.6   |
| crypto        | 0.8  | 1.8   |
| design-system | 0.3  | 4.0   |
| global-state  | 0.1  | 0.8   |
| logger        | 0.1  | 2.4   |
| network       | 0.1  | 2.8   |
| notification  | 0.0  | 0.9   |
| queue         | 0.1  | 1.0   |
| settings      | 0.2  | 2.7   |
| storage       | 0.4  | 2.3   |
| sync          | 0.2  | 3.0   |
| translation   | 0.6  | 3.6   |

#### Chromium 153.0.0.0

2026-12-24, 30 runs for each case. Times in ms, heap in MiB.

| Case         | p50   | p95   | max   | heap p95 | workers | own init p95       |
| ------------ | ----- | ----- | ----- | -------- | ------- | ------------------ |
| base         | 108.2 | 123.9 | 125.3 | 0.3      | 0       | global-state 114.6 |
| crypto       | 221.2 | 327.9 | 553.2 | 0.2      | 1       | 219.9              |
| storage      | 352.7 | 457.0 | 460.7 | 0.2      | 1       | 338.8              |
| consent      | 106.5 | 110.2 | 115.1 | 0.3      | 0       | 2.1                |
| settings     | 104.8 | 107.8 | 109.0 | 0.2      | 0       | 0.0                |
| network      | 104.7 | 109.3 | 110.3 | 0.3      | 0       | 0.8                |
| sync         | 105.4 | 117.8 | 118.8 | 0.3      | 0       | 0.8                |
| translation  | 203.3 | 243.3 | 256.5 | 0.7      | 1       | 130.1              |
| designSystem | 107.3 | 112.8 | 112.9 | 0.2      | 0       | 2.7                |
| catalogue    | 507.4 | 634.4 | 641.4 | 0.6      | 3       | storage 199.4      |

The catalogue, by unit (p95):

| Unit          | init  | ready |
| ------------- | ----- | ----- |
| consent       | 10.3  | 465.7 |
| crypto        | 138.4 | 247.3 |
| design-system | 4.7   | 634.3 |
| global-state  | 106.9 | 108.0 |
| logger        | 1.8   | 459.2 |
| network       | 10.8  | 469.6 |
| notification  | 5.0   | 110.8 |
| queue         | 2.5   | 111.7 |
| settings      | 16.0  | 469.1 |
| storage       | 199.4 | 458.2 |
| sync          | 6.1   | 475.8 |
| translation   | 184.1 | 633.1 |
| window        | 9.3   | 462.9 |

#### Chromium 153.0.8010.12 (mobile)

2026-12-24, 30 runs for each case. Times in ms, heap in MiB.

| Case         | p50   | p95   | max   | heap p95 | workers | own init p95       |
| ------------ | ----- | ----- | ----- | -------- | ------- | ------------------ |
| base         | 108.1 | 119.1 | 120.9 | 0.3      | 0       | global-state 107.9 |
| crypto       | 226.0 | 306.7 | 460.6 | 0.2      | 1       | 198.2              |
| storage      | 353.7 | 445.7 | 474.7 | 0.2      | 1       | 332.3              |
| consent      | 107.1 | 113.7 | 113.8 | 0.3      | 0       | 1.5                |
| settings     | 105.0 | 108.0 | 110.4 | 0.2      | 0       | 0.0                |
| network      | 105.0 | 112.0 | 112.4 | 0.3      | 0       | 0.7                |
| sync         | 105.4 | 109.3 | 143.2 | 0.3      | 0       | 0.7                |
| translation  | 212.3 | 242.4 | 243.1 | 0.2      | 1       | 133.7              |
| designSystem | 107.1 | 110.4 | 137.0 | 0.2      | 0       | 1.3                |
| catalogue    | 499.6 | 619.9 | 620.7 | 0.7      | 3       | storage 234.4      |

The catalogue, by unit (p95):

| Unit          | init  | ready |
| ------------- | ----- | ----- |
| consent       | 8.0   | 501.6 |
| crypto        | 156.6 | 265.2 |
| design-system | 3.6   | 619.8 |
| global-state  | 107.3 | 108.9 |
| logger        | 1.8   | 487.2 |
| network       | 8.1   | 505.0 |
| notification  | 3.7   | 112.1 |
| queue         | 3.7   | 113.5 |
| settings      | 11.3  | 503.9 |
| storage       | 234.4 | 485.4 |
| sync          | 4.2   | 506.0 |
| translation   | 143.8 | 617.3 |
| window        | 7.3   | 496.4 |

#### Firefox 155.0

2026-12-24, 30 runs for each case. Times in ms, heap in MiB.

| Case         | p50   | p95   | max    | heap p95 | workers | own init p95       |
| ------------ | ----- | ----- | ------ | -------- | ------- | ------------------ |
| base         | 116.0 | 133.0 | 150.0  | n/a      | 0       | global-state 120.0 |
| crypto       | 331.0 | 413.0 | 433.0  | n/a      | 1       | 280.0              |
| storage      | 312.0 | 531.0 | 543.0  | n/a      | 1       | 404.0              |
| consent      | 113.0 | 128.0 | 130.0  | n/a      | 0       | 2.0                |
| settings     | 111.0 | 119.0 | 120.0  | n/a      | 0       | 0.0                |
| network      | 119.0 | 145.0 | 1870.0 | n/a      | 0       | 2.0                |
| sync         | 124.0 | 134.0 | 154.0  | n/a      | 0       | 5.0                |
| translation  | 258.0 | 334.0 | 362.0  | n/a      | 1       | 199.0              |
| designSystem | 126.0 | 140.0 | 151.0  | n/a      | 0       | 5.0                |
| catalogue    | 487.0 | 802.0 | 803.0  | n/a      | 3       | storage 319.0      |

The catalogue, by unit (p95):

| Unit          | init  | ready |
| ------------- | ----- | ----- |
| consent       | 2.0   | 602.0 |
| crypto        | 193.0 | 309.0 |
| design-system | 3.0   | 802.0 |
| global-state  | 122.0 | 123.0 |
| logger        | 2.0   | 600.0 |
| network       | 3.0   | 604.0 |
| notification  | 6.0   | 131.0 |
| queue         | 2.0   | 133.0 |
| settings      | 4.0   | 603.0 |
| storage       | 319.0 | 598.0 |
| sync          | 4.0   | 608.0 |
| translation   | 189.0 | 794.0 |
| window        | 3.0   | 601.0 |

#### WebKit 26.6 (mobile)

2026-12-24, 30 runs for each case. Times in ms, heap in MiB.

| Case         | p50    | p95    | max    | heap p95 | workers | own init p95       |
| ------------ | ------ | ------ | ------ | -------- | ------- | ------------------ |
| base         | 107.0  | 112.0  | 113.0  | n/a      | 0       | global-state 105.0 |
| crypto       | 437.0  | 507.0  | 511.0  | n/a      | 2       | 399.0              |
| storage      | 5112.0 | 5126.0 | 5132.0 | n/a      | 1       | 5015.0             |
| consent      | 106.0  | 113.0  | 114.0  | n/a      | 0       | 3.0                |
| settings     | 105.0  | 108.0  | 115.0  | n/a      | 0       | 0.0                |
| network      | 106.0  | 108.0  | 111.0  | n/a      | 0       | 1.0                |
| sync         | 106.0  | 108.0  | 122.0  | n/a      | 0       | 1.0                |
| translation  | 167.0  | 210.0  | 215.0  | n/a      | 1       | 93.0               |
| designSystem | 106.0  | 108.0  | 109.0  | n/a      | 0       | 1.0                |
| catalogue    | 5314.0 | 5387.0 | 5397.0 | n/a      | 4       | storage 5020.0     |

The catalogue, by unit (p95):

| Unit          | init   | ready  |
| ------------- | ------ | ------ |
| consent       | 4.0    | 5292.0 |
| crypto        | 169.0  | 283.0  |
| design-system | 3.0    | 5387.0 |
| global-state  | 105.0  | 112.0  |
| logger        | 4.0    | 5291.0 |
| network       | 3.0    | 5295.0 |
| notification  | 1.0    | 113.0  |
| queue         | 1.0    | 114.0  |
| settings      | 4.0    | 5293.0 |
| storage       | 5020.0 | 5291.0 |
| sync          | 3.0    | 5298.0 |
| translation   | 102.0  | 5384.0 |
| window        | 3.0    | 5292.0 |

#### WebKit 26.6

2026-12-24, 30 runs for each case. Times in ms, heap in MiB.

| Case         | p50    | p95    | max    | heap p95 | workers | own init p95       |
| ------------ | ------ | ------ | ------ | -------- | ------- | ------------------ |
| base         | 108.0  | 116.0  | 117.0  | n/a      | 0       | global-state 105.0 |
| crypto       | 420.0  | 527.0  | 539.0  | n/a      | 2       | 414.0              |
| storage      | 5113.0 | 5135.0 | 5151.0 | n/a      | 1       | 5024.0             |
| consent      | 106.0  | 109.0  | 111.0  | n/a      | 0       | 2.0                |
| settings     | 105.0  | 106.0  | 115.0  | n/a      | 0       | 0.0                |
| network      | 105.0  | 109.0  | 111.0  | n/a      | 0       | 3.0                |
| sync         | 106.0  | 109.0  | 110.0  | n/a      | 0       | 1.0                |
| translation  | 164.0  | 180.0  | 217.0  | n/a      | 1       | 72.0               |
| designSystem | 106.0  | 109.0  | 128.0  | n/a      | 0       | 1.0                |
| catalogue    | 5326.0 | 5372.0 | 5379.0 | n/a      | 4       | storage 5020.0     |

The catalogue, by unit (p95):

| Unit          | init   | ready  |
| ------------- | ------ | ------ |
| consent       | 4.0    | 5271.0 |
| crypto        | 136.0  | 251.0  |
| design-system | 3.0    | 5372.0 |
| global-state  | 109.0  | 117.0  |
| logger        | 3.0    | 5265.0 |
| network       | 3.0    | 5279.0 |
| notification  | 1.0    | 118.0  |
| queue         | 1.0    | 119.0  |
| settings      | 5.0    | 5277.0 |
| storage       | 5020.0 | 5264.0 |
| sync          | 3.0    | 5281.0 |
| translation   | 99.0   | 5369.0 |
| window        | 4.0    | 5266.0 |

**Machine:** AMD EPYC 9V45 96-Core Processor, 4 cores, 15.6 GiB, linux 7.0.0-1024-azure.

#### Bun 1.5.0

2026-12-24, 30 runs for each case. Times in ms, heap in MiB.

| Case         | p50  | p95  | max  | heap p95 | workers | own init p95     |
| ------------ | ---- | ---- | ---- | -------- | ------- | ---------------- |
| base         | 0.3  | 0.5  | 0.9  | 0.1      | 0       | global-state 0.1 |
| crypto       | 6.2  | 7.3  | 7.8  | 0.2      | 1       | 6.9              |
| storage      | 0.4  | 0.7  | 1.4  | 0.0      | 0       | 0.2              |
| consent      | 0.3  | 0.4  | 0.4  | 0.0      | 0       | 0.1              |
| settings     | 0.2  | 0.4  | 1.2  | 0.0      | 0       | 0.0              |
| network      | 0.2  | 0.3  | 0.3  | 0.0      | 0       | 0.0              |
| sync         | 0.3  | 0.4  | 0.4  | 0.0      | 0       | 0.1              |
| translation  | 4.8  | 5.2  | 5.4  | 0.0      | 1       | 5.0              |
| designSystem | 0.2  | 0.3  | 0.3  | 0.0      | 0       | 0.0              |
| catalogue    | 12.1 | 12.9 | 13.6 | 0.3      | 2       | crypto 6.4       |

The catalogue, by unit (p95):

| Unit          | init | ready |
| ------------- | ---- | ----- |
| consent       | 0.1  | 7.7   |
| crypto        | 6.4  | 7.1   |
| design-system | 0.2  | 12.9  |
| global-state  | 0.1  | 0.6   |
| logger        | 0.0  | 7.5   |
| network       | 0.0  | 7.9   |
| notification  | 0.0  | 0.6   |
| queue         | 0.0  | 0.8   |
| settings      | 0.1  | 7.8   |
| storage       | 0.3  | 7.4   |
| sync          | 0.1  | 8.0   |
| translation   | 5.3  | 12.7  |

**Machine:** AMD EPYC 7763 64-Core Processor, 4 cores, 15.6 GiB, linux 7.0.0-1024-azure.

#### Deno 2.9.10

2026-12-24, 30 runs for each case. Times in ms, heap in MiB.

| Case         | p50   | p95   | max   | heap p95 | workers | own init p95       |
| ------------ | ----- | ----- | ----- | -------- | ------- | ------------------ |
| base         | 101.6 | 103.6 | 110.8 | 0.4      | 0       | global-state 102.5 |
| crypto       | 124.7 | 126.8 | 127.4 | 0.3      | 1       | 24.8               |
| storage      | 104.8 | 204.3 | 489.0 | 0.5      | 0       | 102.8              |
| consent      | 101.6 | 102.4 | 103.9 | 0.3      | 0       | 0.3                |
| settings     | 101.6 | 102.4 | 102.7 | 0.3      | 0       | 0.0                |
| network      | 101.6 | 102.7 | 102.8 | 0.3      | 0       | 0.1                |
| sync         | 101.7 | 102.9 | 103.0 | 0.4      | 0       | 0.2                |
| translation  | 122.7 | 124.8 | 125.0 | 0.4      | 1       | 22.4               |
| designSystem | 101.7 | 102.6 | 102.8 | 0.3      | 0       | 0.4                |
| catalogue    | 150.2 | 153.1 | 153.2 | 1.3      | 2       | global-state 101.6 |

The catalogue, by unit (p95):

| Unit          | init  | ready |
| ------------- | ----- | ----- |
| consent       | 0.2   | 129.1 |
| crypto        | 23.1  | 125.8 |
| design-system | 0.7   | 153.0 |
| global-state  | 101.6 | 102.4 |
| logger        | 0.1   | 128.9 |
| network       | 0.1   | 129.4 |
| notification  | 0.1   | 102.6 |
| queue         | 0.1   | 102.8 |
| settings      | 0.2   | 129.2 |
| storage       | 2.9   | 128.8 |
| sync          | 0.2   | 129.6 |
| translation   | 23.0  | 152.4 |
