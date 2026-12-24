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

## Results of 2026-12-24

The 95th percentile, in milliseconds. "Before" is CI run 51568716126, the first measurement. "After" is two runs after the fixes of CC-36, CC-37 and CC-38: A is CI run 51590283997, B is CI run 51655196557. Run B has the full tables below.

| Runtime               | base before | base after (A / B) | catalogue before | catalogue after (A / B) | slowest own init in the catalogue (B) |
| --------------------- | ----------- | ------------------ | ---------------- | ----------------------- | ------------------------------------- |
| Node 24.24            | 1.7         | 1.2 / 1.2          | 4.0              | 6.5 / 6.1               | Translation (4.0)                     |
| Bun 1.5.0             | 0.5         | 0.9 / 1.5          | 12.9             | 12.8 / 22.1             | Crypto, a worker (10.5)               |
| Deno 2.9.10           | 103.6       | 2.0 / 1.3          | 153.1            | 139.1 / 189.5           | Storage (151.5)                       |
| Chromium 153          | 123.9       | 11.4 / 10.9        | 634.4            | 1455.0 / 1707.1         | Storage (1233.9)                      |
| Chromium 153 (mobile) | 119.1       | 9.4 / 10.2         | 619.9            | 1367.5 / 1770.8         | Storage (1178.6)                      |
| Firefox 155           | 133.0       | 40.0 / 64.0        | 802.0            | 818.0 / 568.0           | Storage (304.0)                       |
| WebKit 26.6           | 116.0       | 9.0 / 23.0         | 5372.0           | 839.0 / 813.0           | Crypto (382.0)                        |
| WebKit 26.6 (mobile)  | 112.0       | 21.0 / 22.0        | 5387.0           | 887.0 / 846.0           | Crypto (393.0)                        |

The runs before and after used different CI machines (an Intel Xeon 8370C, then an AMD EPYC 9V74), so compare the large changes only.

## Findings

1. **Global State adds about 100 ms to a boot in the browsers and in Deno.** When `sessionStorage` has the id of the tab, the tab identity (ARCHITECTURE §10.1) asks the other tabs for it and waits `probeTimeoutMs` (100 ms), because a duplicated tab copies `sessionStorage`. In an application this is every reload, but not the first load of a tab. In the measurement it is every run after the first. Every unit waits for Global State, so the whole boot waits. Node and Bun have no `sessionStorage`: each boot makes a new id and does not wait. See CC-36. **Fixed (2026-12-24):** each tab holds a Web Lock for its id, and a stored id whose lock is free is kept at once. A reload in WebKit now keeps its id in about 5 ms (it was about 110 ms). Deno has Web Locks too (the CI trace of CC-38 lists its `webLock` resources). **Measured (runs A and B):** the base costs 2.0 and 1.3 ms in Deno (it was 103.6 ms), and 9 to 23 ms in Chromium and WebKit (it was 112 to 124 ms).
2. **Storage waits 5 s in WebKit.** Storage tries the host `shared` first (`hosts: ['shared', 'virtual']`). In WebKit the shared worker does not answer the `hello` of the handshake, so the host fails after `handshakeTimeoutMs` (5 000 ms), and Storage moves to `virtual`. The M10 gate shows the same: a test takes about 6.8 s in WebKit and 1 s in Chrome. We did not check Safari on a real device. See CC-37. **Fixed (2026-12-24):** the cause was the key store, not the shared worker. A WebKit shared worker never ends a read of a stored `CryptoKey`. `KeyStore.open` now checks first and fails at once, so the boot moves to the main thread without the wait (CC-37, Result). **Measured (runs A and B):** the catalogue boots in 813 to 887 ms in WebKit (it was 5372 and 5387 ms).
3. **The Deno process does not end after `platform.stop()`.** The first run of the Deno job measured every case, but the process stayed alive until the job was cancelled. The script now calls `Deno.exit(0)`. A worker or a timer of a subsystem keeps the event loop of Deno alive. See CC-38. **Fixed (2026-12-24):** the cause was the scheduler of `@webkrnl/core`, not a worker or a timer. Its `MessageChannel` listened all the time, and Deno has no `unref()` for a port. The scheduler now opens its channel only while tasks wait. **Measured:** the Deno job of CI boots and stops each case in a process of its own, and each process ends by itself.
4. **Open: the catalogue is slower in Chromium after the fixes.** Its 95th percentile was 634 ms. Runs A and B measured 1455 and 1707 ms, and the median went from 507 to 612 ms. The own init of Storage in the catalogue was 199 ms, and is now 635 and 1234 ms. Storage alone did not change (307 to 400 ms, it was 457 ms), and neither did Crypto alone or Translation alone. So the cost comes when these units start together in Chromium. We do not know the cause yet. Two candidates: the check of CC-37 (a transaction on the key store in each worker), and the order of the runs (without the 100 ms of Global State, a run can start before the previous run has closed its databases and workers). Chromium does not start on the development machine, so the next step needs CI. See CC-39.

Crypto and Translation start a worker in the browsers, so each one costs 100 to 400 ms there. In Node they run without a worker.

## The tables (CI run 51655196557, run B)

**Machine:** AMD EPYC 9V74 80-Core Processor, 4 cores, 15.6 GiB, linux 7.0.0-1024-azure.

#### Node v24.24.0

2026-12-24, 30 runs for each case. Times in ms, heap in MiB.

| Case         | p50 | p95 | max | heap p95 | workers | own init p95     |
| ------------ | --- | --- | --- | -------- | ------- | ---------------- |
| base         | 0.7 | 1.2 | 2.2 | 0.3      | 0       | global-state 0.3 |
| crypto       | 0.8 | 1.9 | 4.6 | 0.6      | 0       | 0.9              |
| storage      | 1.0 | 1.4 | 1.4 | 0.4      | 0       | 0.6              |
| consent      | 0.7 | 0.9 | 1.3 | 0.8      | 0       | 0.2              |
| settings     | 0.4 | 0.6 | 0.7 | 0.3      | 0       | 0.0              |
| network      | 0.5 | 0.7 | 0.8 | 0.3      | 0       | 0.1              |
| sync         | 0.7 | 0.9 | 0.9 | 0.4      | 0       | 0.1              |
| translation  | 0.7 | 1.0 | 1.1 | 0.4      | 0       | 0.2              |
| designSystem | 0.5 | 0.9 | 5.8 | 0.4      | 0       | 0.1              |
| catalogue    | 2.4 | 6.1 | 8.5 | 1.0      | 0       | translation 4.0  |

The catalogue, by unit (p95):

| Unit          | init | ready |
| ------------- | ---- | ----- |
| consent       | 0.1  | 1.8   |
| crypto        | 0.5  | 1.2   |
| design-system | 0.2  | 6.0   |
| global-state  | 0.1  | 0.5   |
| logger        | 0.1  | 1.7   |
| network       | 0.1  | 1.9   |
| notification  | 0.0  | 0.6   |
| queue         | 0.0  | 0.6   |
| settings      | 0.1  | 1.9   |
| storage       | 0.3  | 1.6   |
| sync          | 0.2  | 2.1   |
| translation   | 4.0  | 5.7   |

#### Chromium 153.0.0.0

2026-12-24, 30 runs for each case. Times in ms, heap in MiB.

| Case         | p50   | p95    | max    | heap p95 | workers | own init p95     |
| ------------ | ----- | ------ | ------ | -------- | ------- | ---------------- |
| base         | 5.5   | 10.9   | 13.7   | 0.2      | 0       | global-state 6.9 |
| crypto       | 144.6 | 244.7  | 328.1  | 0.2      | 1       | 231.0            |
| storage      | 256.0 | 326.5  | 344.1  | 0.3      | 1       | 307.3            |
| consent      | 8.0   | 14.7   | 16.8   | 1.0      | 0       | 1.8              |
| settings     | 7.1   | 15.1   | 16.1   | 1.1      | 0       | 0.0              |
| network      | 6.7   | 11.8   | 12.7   | 1.1      | 0       | 1.3              |
| sync         | 11.0  | 18.6   | 41.4   | 0.8      | 0       | 1.8              |
| translation  | 168.9 | 231.8  | 238.3  | 0.2      | 1       | 222.5            |
| designSystem | 9.6   | 27.8   | 30.4   | 0.9      | 0       | 3.0              |
| catalogue    | 611.5 | 1707.1 | 2562.1 | 0.7      | 3       | storage 1233.9   |

The catalogue, by unit (p95):

| Unit          | init   | ready  |
| ------------- | ------ | ------ |
| consent       | 9.5    | 1421.3 |
| crypto        | 227.4  | 237.0  |
| design-system | 7.2    | 1707.0 |
| global-state  | 9.6    | 10.9   |
| logger        | 2.6    | 1408.9 |
| network       | 14.9   | 1422.6 |
| notification  | 3.8    | 13.0   |
| queue         | 2.1    | 14.4   |
| settings      | 12.6   | 1422.2 |
| storage       | 1233.9 | 1408.3 |
| sync          | 3.5    | 1424.1 |
| translation   | 282.0  | 1706.2 |
| window        | 5.1    | 1411.8 |

#### Chromium 153.0.8010.12 (mobile)

2026-12-24, 30 runs for each case. Times in ms, heap in MiB.

| Case         | p50   | p95    | max    | heap p95 | workers | own init p95     |
| ------------ | ----- | ------ | ------ | -------- | ------- | ---------------- |
| base         | 5.7   | 10.2   | 10.3   | 0.0      | 0       | global-state 5.3 |
| crypto       | 160.5 | 255.9  | 302.2  | 0.2      | 1       | 244.4            |
| storage      | 261.5 | 328.8  | 407.2  | 0.2      | 1       | 320.9            |
| consent      | 9.1   | 13.5   | 20.1   | 1.0      | 0       | 1.2              |
| settings     | 7.1   | 12.0   | 13.0   | 1.0      | 0       | 0.0              |
| network      | 12.0  | 17.5   | 17.8   | 1.1      | 0       | 2.4              |
| sync         | 10.6  | 23.6   | 31.2   | 1.1      | 0       | 2.3              |
| translation  | 164.0 | 201.3  | 216.6  | 0.2      | 1       | 192.5            |
| designSystem | 10.8  | 19.1   | 21.1   | 0.7      | 0       | 3.4              |
| catalogue    | 628.9 | 1770.8 | 2614.0 | 0.7      | 3       | storage 1178.6   |

The catalogue, by unit (p95):

| Unit          | init   | ready  |
| ------------- | ------ | ------ |
| consent       | 14.4   | 1367.3 |
| crypto        | 210.3  | 215.8  |
| design-system | 6.0    | 1770.7 |
| global-state  | 9.3    | 11.1   |
| logger        | 4.7    | 1363.6 |
| network       | 6.7    | 1378.9 |
| notification  | 4.7    | 13.5   |
| queue         | 4.5    | 14.8   |
| settings      | 12.7   | 1370.6 |
| storage       | 1178.6 | 1361.4 |
| sync          | 5.2    | 1380.4 |
| translation   | 351.8  | 1767.4 |
| window        | 11.8   | 1366.4 |

#### WebKit 26.6 (mobile)

2026-12-24, 30 runs for each case. Times in ms, heap in MiB.

| Case         | p50   | p95   | max   | heap p95 | workers | own init p95      |
| ------------ | ----- | ----- | ----- | -------- | ------- | ----------------- |
| base         | 8.0   | 22.0  | 29.0  | n/a      | 0       | global-state 10.0 |
| crypto       | 278.0 | 372.0 | 378.0 | n/a      | 2       | 348.0             |
| storage      | 295.0 | 345.0 | 423.0 | n/a      | 1       | 337.0             |
| consent      | 9.0   | 18.0  | 23.0  | n/a      | 0       | 3.0               |
| settings     | 8.0   | 18.0  | 22.0  | n/a      | 0       | 0.0               |
| network      | 8.0   | 17.0  | 18.0  | n/a      | 0       | 4.0               |
| sync         | 10.0  | 18.0  | 35.0  | n/a      | 0       | 2.0               |
| translation  | 132.0 | 199.0 | 222.0 | n/a      | 1       | 188.0             |
| designSystem | 10.0  | 26.0  | 40.0  | n/a      | 0       | 3.0               |
| catalogue    | 670.0 | 846.0 | 861.0 | n/a      | 4       | crypto 393.0      |

The catalogue, by unit (p95):

| Unit          | init  | ready |
| ------------- | ----- | ----- |
| consent       | 3.0   | 668.0 |
| crypto        | 393.0 | 406.0 |
| design-system | 7.0   | 846.0 |
| global-state  | 10.0  | 12.0  |
| logger        | 4.0   | 664.0 |
| network       | 7.0   | 678.0 |
| notification  | 5.0   | 18.0  |
| queue         | 2.0   | 19.0  |
| settings      | 5.0   | 674.0 |
| storage       | 300.0 | 663.0 |
| sync          | 2.0   | 679.0 |
| translation   | 177.0 | 841.0 |
| window        | 4.0   | 665.0 |

#### WebKit 26.6

2026-12-24, 30 runs for each case. Times in ms, heap in MiB.

| Case         | p50   | p95   | max   | heap p95 | workers | own init p95      |
| ------------ | ----- | ----- | ----- | -------- | ------- | ----------------- |
| base         | 13.0  | 23.0  | 27.0  | n/a      | 0       | global-state 12.0 |
| crypto       | 294.0 | 356.0 | 360.0 | n/a      | 2       | 339.0             |
| storage      | 279.0 | 402.0 | 404.0 | n/a      | 1       | 378.0             |
| consent      | 15.0  | 29.0  | 30.0  | n/a      | 0       | 4.0               |
| settings     | 8.0   | 13.0  | 15.0  | n/a      | 0       | 0.0               |
| network      | 11.0  | 18.0  | 24.0  | n/a      | 0       | 2.0               |
| sync         | 12.0  | 21.0  | 37.0  | n/a      | 0       | 2.0               |
| translation  | 131.0 | 196.0 | 201.0 | n/a      | 1       | 176.0             |
| designSystem | 10.0  | 23.0  | 25.0  | n/a      | 0       | 4.0               |
| catalogue    | 623.0 | 813.0 | 890.0 | n/a      | 4       | crypto 382.0      |

The catalogue, by unit (p95):

| Unit          | init  | ready |
| ------------- | ----- | ----- |
| consent       | 4.0   | 659.0 |
| crypto        | 382.0 | 389.0 |
| design-system | 5.0   | 813.0 |
| global-state  | 12.0  | 16.0  |
| logger        | 4.0   | 654.0 |
| network       | 3.0   | 668.0 |
| notification  | 4.0   | 18.0  |
| queue         | 6.0   | 24.0  |
| settings      | 3.0   | 664.0 |
| storage       | 288.0 | 651.0 |
| sync          | 4.0   | 669.0 |
| translation   | 162.0 | 810.0 |
| window        | 4.0   | 657.0 |

#### Firefox 155.0

2026-12-24, 30 runs for each case. Times in ms, heap in MiB.

| Case         | p50   | p95    | max    | heap p95 | workers | own init p95      |
| ------------ | ----- | ------ | ------ | -------- | ------- | ----------------- |
| base         | 33.0  | 64.0   | 65.0   | n/a      | 0       | global-state 49.0 |
| crypto       | 240.0 | 315.0  | 317.0  | n/a      | 1       | 280.0             |
| storage      | 390.0 | 473.0  | 480.0  | n/a      | 1       | 439.0             |
| consent      | 33.0  | 73.0   | 182.0  | n/a      | 0       | 3.0               |
| settings     | 33.0  | 52.0   | 61.0   | n/a      | 0       | 0.0               |
| network      | 36.0  | 71.0   | 98.0   | n/a      | 0       | 4.0               |
| sync         | 40.0  | 74.0   | 78.0   | n/a      | 0       | 5.0               |
| translation  | 257.0 | 1745.0 | 1845.0 | n/a      | 1       | 277.0             |
| designSystem | 36.0  | 64.0   | 116.0  | n/a      | 0       | 6.0               |
| catalogue    | 322.0 | 568.0  | 819.0  | n/a      | 3       | storage 304.0     |

The catalogue, by unit (p95):

| Unit          | init  | ready |
| ------------- | ----- | ----- |
| consent       | 1.0   | 495.0 |
| crypto        | 214.0 | 257.0 |
| design-system | 2.0   | 568.0 |
| global-state  | 95.0  | 96.0  |
| logger        | 1.0   | 494.0 |
| network       | 1.0   | 496.0 |
| notification  | 1.0   | 97.0  |
| queue         | 2.0   | 97.0  |
| settings      | 2.0   | 495.0 |
| storage       | 304.0 | 493.0 |
| sync          | 1.0   | 497.0 |
| translation   | 94.0  | 567.0 |
| window        | 2.0   | 494.0 |

**Machine:** AMD EPYC 9V74 80-Core Processor, 4 cores, 15.6 GiB, linux 7.0.0-1024-azure.

#### Bun 1.5.0

2026-12-24, 30 runs for each case. Times in ms, heap in MiB.

| Case         | p50  | p95  | max  | heap p95 | workers | own init p95 |
| ------------ | ---- | ---- | ---- | -------- | ------- | ------------ |
| base         | 0.5  | 1.5  | 1.5  | 0.1      | 0       | queue 0.3    |
| crypto       | 10.4 | 11.4 | 13.8 | 0.2      | 1       | 10.6         |
| storage      | 0.6  | 1.3  | 2.1  | 0.0      | 0       | 0.6          |
| consent      | 0.4  | 0.5  | 0.6  | 0.0      | 0       | 0.1          |
| settings     | 0.3  | 0.5  | 2.2  | 0.0      | 0       | 0.0          |
| network      | 0.4  | 1.2  | 1.2  | 0.0      | 0       | 0.1          |
| sync         | 0.5  | 0.9  | 1.9  | 0.0      | 0       | 0.1          |
| translation  | 8.0  | 9.9  | 11.2 | 0.0      | 1       | 9.2          |
| designSystem | 0.3  | 0.4  | 1.0  | 0.0      | 0       | 0.1          |
| catalogue    | 18.9 | 22.1 | 22.3 | 0.2      | 2       | crypto 10.5  |

The catalogue, by unit (p95):

| Unit          | init | ready |
| ------------- | ---- | ----- |
| consent       | 0.2  | 12.8  |
| crypto        | 10.5 | 11.3  |
| design-system | 0.3  | 22.1  |
| global-state  | 0.1  | 1.0   |
| logger        | 0.1  | 12.5  |
| network       | 0.1  | 13.0  |
| notification  | 0.0  | 1.0   |
| queue         | 0.1  | 1.1   |
| settings      | 0.1  | 13.0  |
| storage       | 0.6  | 12.4  |
| sync          | 0.3  | 13.3  |
| translation   | 8.4  | 21.8  |

**Machine:** AMD EPYC 9V74 80-Core Processor, 4 cores, 15.6 GiB, linux 7.0.0-1024-azure.

#### Deno 2.9.10

2026-12-24, 30 runs for each case. Times in ms, heap in MiB.

| Case         | p50  | p95   | max   | heap p95 | workers | own init p95     |
| ------------ | ---- | ----- | ----- | -------- | ------- | ---------------- |
| base         | 0.8  | 1.3   | 1.4   | 0.8      | 0       | global-state 0.3 |
| crypto       | 18.9 | 20.6  | 21.8  | 0.4      | 1       | 19.5             |
| storage      | 2.5  | 5.3   | 181.4 | 0.5      | 0       | 4.4              |
| consent      | 0.7  | 1.0   | 1.2   | 0.3      | 0       | 0.2              |
| settings     | 0.7  | 0.9   | 2.2   | 0.3      | 0       | 0.0              |
| network      | 0.8  | 1.2   | 3.3   | 0.4      | 0       | 0.1              |
| sync         | 0.8  | 1.1   | 3.7   | 0.5      | 0       | 0.1              |
| translation  | 17.8 | 18.7  | 19.4  | 0.4      | 1       | 17.7             |
| designSystem | 0.7  | 1.0   | 1.1   | 0.3      | 0       | 0.3              |
| catalogue    | 39.8 | 189.5 | 258.2 | 1.3      | 2       | storage 151.5    |

The catalogue, by unit (p95):

| Unit          | init  | ready |
| ------------- | ----- | ----- |
| consent       | 0.2   | 171.2 |
| crypto        | 18.7  | 19.8  |
| design-system | 0.5   | 189.4 |
| global-state  | 0.2   | 1.2   |
| logger        | 0.1   | 171.0 |
| network       | 0.1   | 171.4 |
| notification  | 0.1   | 1.3   |
| queue         | 0.1   | 1.4   |
| settings      | 0.1   | 171.3 |
| storage       | 151.5 | 170.9 |
| sync          | 0.1   | 171.5 |
| translation   | 18.2  | 188.9 |
