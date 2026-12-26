# CC-29 spike: can two devices of a user talk directly?

**Date:** 2026-12-26. **Script:** [`spike.ts`](spike.ts) (`node spikes/m20-peer/spike.ts`, or in CI: `gh workflow run ci.yml --ref staging -f spike=spikes/m20-peer/spike.ts`). **Raw results:** [`results-win32.json`](results-win32.json) (Windows 11, the computer of the owner) and [`results-linux.json`](results-linux.json) (a GitHub runner, `ubuntu-latest`).

CC-29 asks for communication between the devices of a user with no server in the path of the data. This spike answers three questions:

1. Which browser APIs can connect one browser to another, in each engine?
2. Does a WebRTC data channel open with no ICE server (no STUN, no TURN), and can it carry the wire envelopes of WebKrnl?
3. Can a device be sure that the other end is a device of the same user, when the signaling goes through a relay that it does not trust?

## Setup

- **Two devices** are two browser processes, each with its own profile. Device A is on `https://a.device.test/`, device B on `https://b.device.test/`. Request interception serves the pages, as in the M5 spike.
- **The relay** is the script. It passes the offer and the answer between the devices, and it stands for any signaling channel, for example the Global transport. It is not trusted.
- **Pairing.** Each device makes an ECDSA P-256 key pair (the private key cannot be exported). The script gives each device the public key of the other. A device signs its SDP, and the other device checks the signature before it uses the SDP.
- **No ICE server.** `new RTCPeerConnection({ iceServers: [] })`. Each device gathers all its candidates, then sends one message (no trickle).
- **Two modes.** In `mdns`, the candidates go as the browser makes them: a browser hides a host address behind a random `.local` name. In `ip`, the device puts the IPv4 address of the machine in place of the name before it signs, as a browser does after the user allows the camera. The second mode tells a failed name lookup from a failed connection.
- **For each pair** the script records the time to open the channel, the selected candidates, the round trip of 50 small messages, the throughput of 4 MiB in 16 KiB messages, and a round trip of a valid wire envelope of `@webkrnl/core` (`fixtures/wire/valid/global-broadcast.json`), checked with `WireEnvelopeSchema`. Then the relay changes one byte of the DTLS fingerprint in a new answer, device A skips the signature check, and the script records if the channel opens.

Browsers: Chrome 159 and Edge 158 on Windows. Playwright's Chromium 153, Firefox 155 and WebKit 26.6 on Linux. On Windows, Playwright's Chromium and Firefox do not start (`spawn UNKNOWN`, as in the M5 spike), and Playwright's WebKit has no `RTCPeerConnection`.

## Results

### The data channel, with no ICE server

| Machine | Pair               | Opens (`mdns`) | Opens (`ip`) | Open time (ms) | Round trip, median / p95 (ms) | Throughput (MiB/s) | Envelope valid |
| ------- | ------------------ | -------------- | ------------ | -------------- | ----------------------------- | ------------------ | -------------- |
| Linux   | Chromium, Chromium | yes            | yes          | 147–158        | 0.2–0.5 / 0.6–1.4             | 1.3–20.3           | yes            |
| Linux   | Chromium, Firefox  | yes            | yes          | 185–520        | 0.4–0.7 / 0.5–1.3             | 8.0–12.4           | yes            |
| Linux   | Firefox, Firefox   | yes            | yes          | 111–181        | 0–1 / 1–2                     | 10.7–28.2          | yes            |
| Linux   | Chromium, WebKit   | **no**         | yes          | 172            | 0.5 / 0.7                     | 2.1                | yes            |
| Linux   | Firefox, WebKit    | **no**         | yes          | 113            | 1 / 1                         | 26.1               | yes            |
| Linux   | WebKit, WebKit     | **no**         | yes          | 158            | 1 / 1                         | 39.6               | yes            |
| Windows | Chrome, Chrome     | yes            | yes          | 3522–4353      | 0.5–0.8 / 0.7–1.0             | 0.8–1.4            | yes            |
| Windows | Chrome, Edge       | yes            | yes          | 2501–3963      | 0.5–1.2 / 0.7–1.6             | 0.9–1.0            | yes            |
| Windows | Edge, Edge         | yes            | yes          | 1564–1985      | 0.6–0.7 / 0.8–0.9             | 0.7–1.0            | yes            |

The ranges cover all the runs of 2026-12-26. The JSON files keep the last run of each machine. The open time starts when device A makes its offer. It includes the gathering of both devices, and the trips through the relay. In each pair that opened, the selected candidates were host candidates over UDP, and the maximum message size was 256 KiB (1 GiB between two Firefox devices).

### Authentication through a relay that is not trusted

| Check                                                               | Result in every pair, both machines, both modes  |
| ------------------------------------------------------------------- | ------------------------------------------------ |
| The signature of the offer verifies                                 | yes                                              |
| The signature fails after the relay changes the fingerprint         | yes                                              |
| The channel opens when the relay changes the fingerprint (no check) | **no**: never, in each pair that opened normally |

### The APIs of each browser

| API                                   | Chrome, Edge (Windows) | Chromium (Linux) | Firefox 155 (Linux) | WebKit 26.6 (Linux) | WebKit 26.6 (Windows) |
| ------------------------------------- | ---------------------- | ---------------- | ------------------- | ------------------- | --------------------- |
| `RTCPeerConnection`                   | yes                    | yes              | yes                 | yes                 | **no**                |
| `RTCPeerConnection` in a worker       | no                     | no               | no                  | not measured        | not measured          |
| `WebTransport`                        | yes                    | yes              | yes                 | no                  | no                    |
| Web Bluetooth (`navigator.bluetooth`) | yes                    | no               | no                  | no                  | no                    |
| WebUSB, WebHID                        | yes                    | yes              | no                  | no                  | no                    |
| Web Serial                            | yes                    | yes              | yes                 | no                  | no                    |
| Web NFC (`NDEFReader`)                | no                     | no               | no                  | no                  | no                    |
| Direct Sockets (`TCPSocket`)          | no                     | no               | no                  | no                  | no                    |

Node 24 (both machines) has no `RTCPeerConnection`.

## Checked facts (2026-12-26)

CC-29 says to check these points before the design.

- **The libraries still need a server for the first contact.** Trystero finds peers through public relays: Nostr by default now (older versions used BitTorrent trackers), or MQTT, BitTorrent, IPFS and others. Its data then goes directly between the peers. PeerJS needs a PeerServer: by default the free cloud server `0.peerjs.com`, or one that you run (the `peer` package). `y-webrtc` uses signaling servers, by default `wss://signaling.yjs.dev` and two others, and the availability of the public servers is not sure. All three relay the data through a TURN server when no direct path works. So "no server" means "no server in the path of the data".
- **The device APIs connect a browser to a peripheral, not to another browser.** Web Bluetooth has the central role only: a page cannot advertise or be a GATT server. WebUSB, WebHID and Web Serial talk to a device on a cable or a port. Chromium has them. Firefox has Web Serial since version 151 (desktop). WebKit has none, and its team opposes WebUSB, Web Serial and WebHID.
- **Server runtimes.** Node has no built-in `RTCPeerConnection` (the spike checked Node 24). Deno and Bun have none either. A server needs a library (for example `werift`) for WebRTC. A server takes part in the signaling only, so this does not matter for the design.
- **Discovery on a network.** A page cannot browse mDNS or send a UDP broadcast. The Local Peer-to-Peer API of the WICG, which would allow it, is a draft.

## Conclusions

1. **A WebRTC data channel is the only path from one browser to another in all three engines.** With no ICE server, it opened between two browser processes in every pair of Chromium, Firefox and WebKit, when each device could resolve the address of the other.
2. **mDNS names are a risk.** Chromium and Firefox resolved the `.local` names of each other. Playwright's WebKit on the Linux runner did not resolve them, so each pair with WebKit failed in the mode `mdns`, and opened in the mode `ip`. Safari uses the mDNS of the system (Bonjour) on Apple devices, so the failure is probably a property of the runner. A test on real Apple devices is open. The design must not depend on mDNS alone: STUN candidates, or the addresses after a permission, are the fallback.
3. **A relay cannot put itself between two devices.** The browser refuses a DTLS peer whose certificate does not match the fingerprint in the SDP. When each device signs its SDP with its device key, a relay that changes the SDP fails the check, and a changed fingerprint does not connect. This held in every pair.
4. **The wire envelope crosses unchanged.** It is JSON, it arrived the same, and it stayed valid in every pair that opened.
5. **The speed is enough for envelopes.** The round trip was 2 ms or less (p95). The throughput changed much from run to run (Chromium to Chromium on Linux: 20.3 MiB/s in one run, 1.3 MiB/s in the next). On Windows it was about 1 MiB/s between two processes, and 6 to 7.5 MiB/s between two connections in one Chrome page. The spike does not explain the difference. Envelopes are a few KiB, so this does not block the design. A transfer of large files needs its own measurement.
6. **The open time depends on the machine.** It was 0.1 to 0.5 s on Linux, and 1.6 to 4.4 s on Windows, where the gathering of candidates took longer. Trickle ICE would make it shorter.
7. **A peer connection lives in a tab.** Chromium and Firefox have no `RTCPeerConnection` in a worker. So one tab of each device owns the connections.

## Not tested

- Two physical devices, a NAT, a firewall, STUN and TURN. All pairs ran on one machine.
- Mobile browsers, and Safari on a real Apple device.
- Many peers at the same time, and a channel that stays open for hours.

## Next

The design that follows from this spike is [ARCHITECTURE §27](../../docs/ARCHITECTURE.md#27-peer-transport-for-the-global-scope-after-10-suspended): a feature `peer` of Realtime that sends Global envelopes to the other devices of the user over data channels, next to the server path. The owner answered its questions on 2026-12-26 (§27.7), and suspended the plan and the implementation until after the 1.0 release. To continue, follow §27.11.
