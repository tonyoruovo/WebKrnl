/**
 * @fileoverview
 * @summary CC-29 spike: can two devices of a user talk directly, with no server in the path of the data?
 * @description
 * Each device is its own browser process. The two devices connect with a
 * WebRTC data channel and no ICE server (no STUN, no TURN). This script
 * relays the offer and the answer between them: it stands for any
 * signaling channel, for example the Global transport. The relay is not
 * trusted. Each device signs its SDP with its own device key, and the
 * other device checks the signature before it uses the SDP.
 *
 * ```text
 *   device A (browser 1)                 relay (this script)                device B (browser 2)
 *   keys(): ECDSA P-256 key pair         public keys: the pairing step      keys()
 *   offer(): SDP + signature   ------>   passes it on, can change it  --->  verify, answer(): SDP + signature
 *   accept(): verify, then use  <-----   passes it on                 <---
 *   data channel 'webkrnl'      <===============  direct, DTLS  ==================>
 *   ```
 *
 * For each pair of browsers, it records:
 *
 * - If the channel opens with no ICE server, the time to open, and the
 *   kind of the selected candidates (host, and an mDNS `.local` name or not).
 * - The round-trip time of 50 small messages, and the throughput of 4 MiB.
 * - If a wire envelope of `@webkrnl/core` crosses the channel and stays
 *   valid (`WireEnvelopeSchema`).
 * - If a changed signature check fails, and if the browser refuses a
 *   connection when the relay changes the DTLS fingerprint in the SDP.
 *
 * Each pair runs in two modes: `mdns` (the candidates as the browser makes
 * them) and `ip` (the device publishes its IPv4 address in place of its mDNS
 * name). `MDNS=mdns` runs one mode.
 *
 * For each browser, it also records which APIs for peers and devices exist.
 *
 * Run `pnpm build` first (the check of the envelope uses `packages/core/dist`).
 * Run: `node spikes/m20-peer/spike.ts`, or `BROWSERS=chrome,webkit node ...`.
 * It writes `results-<platform>.json` (`win32`, `linux`). CI runs it on
 * Linux with `gh workflow run ci.yml --ref staging -f spike=spikes/m20-peer/spike.ts`.
 *
 * @example
 * Example 1: Every pair of Chrome, Firefox and WebKit
 * ```ts
 * // pnpm build
 * // node spikes/m20-peer/spike.ts
 * ```
 *
 * @example
 * Example 2: One pair
 * ```ts
 * // BROWSERS=chrome,firefox node spikes/m20-peer/spike.ts
 * ```
 *
 * @author MathAid
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import type { IWireParser } from '@webkrnl/core';
import { chromium, firefox, webkit, type Browser, type Page } from 'playwright';

import {
  contextOptionsFor,
  launchOptionsFor,
  selectInstallations,
  type BrowserInstallation,
} from '../../playwright.config.ts';

const root = new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const { WireEnvelopeSchema } = (await import(
  pathToFileURL(join(root, 'packages/core/dist/index.js')).href
)) as { WireEnvelopeSchema: IWireParser };
const ENVELOPE = (
  JSON.parse(
    readFileSync(join(root, 'packages/core/fixtures/wire/valid/global-broadcast.json'), 'utf8'),
  ) as { envelope: unknown }
).envelope;
const BULK_BYTES = 4 * 1024 * 1024;
const CHUNK_BYTES = 16 * 1024;
const PINGS = 50;
/**
 * The modes: 'mdns' sends the candidates as the browser makes them (an mDNS
 * name for a host address). 'ip' replaces the name with the IPv4 address of
 * this machine, as a browser does after the user allows the camera. It
 * tells a failed mDNS lookup from a failed connection.
 */
const MODES = (process.env.MDNS ?? 'mdns,ip').split(',') as Array<'mdns' | 'ip'>;
/** The first IPv4 address of this machine that is not internal. */
const IPV4 = Object.values(networkInterfaces())
  .flat()
  .find((entry) => entry?.family === 'IPv4' && !entry.internal)?.address;

/** The page of a device: the WebRTC and WebCrypto steps, called by the relay. */
const DEVICE_PAGE = `<!doctype html><meta charset="utf-8"><title>device</title><script>
const state = {};
const encoder = new TextEncoder();
const ALG = { name: 'ECDSA', namedCurve: 'P-256' };
const SIGN = { name: 'ECDSA', hash: 'SHA-256' };
const toBase64 = (buffer) => btoa(String.fromCharCode(...new Uint8Array(buffer)));
const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const signedText = (d) => encoder.encode(d.type + '\\n' + d.sdp);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function gathered(pc, ms = 5000) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState === 'complete') { clearTimeout(timer); resolve(); }
    });
  });
}
function wire(channel) {
  state.channel = channel;
  channel.binaryType = 'arraybuffer';
  state.open = channel.readyState === 'open' ? Promise.resolve()
    : new Promise((resolve) => channel.addEventListener('open', () => resolve(), { once: true }));
  channel.addEventListener('message', (e) => state.onMessage && state.onMessage(e.data));
}
function newConnection() {
  if (state.pc) state.pc.close();
  state.open = undefined;
  state.channel = undefined;
  state.onMessage = undefined;
  state.t0 = performance.now();
  state.pc = new RTCPeerConnection({ iceServers: [] });
  return state.pc;
}
async function signed(d) {
  // In the mode 'ip', the device publishes its address in place of its mDNS name.
  const sdp = state.address ? d.sdp.replace(/[0-9a-f-]{36}\\.local/gi, state.address) : d.sdp;
  const description = { type: d.type, sdp };
  const sig = await crypto.subtle.sign(SIGN, state.keys.privateKey, signedText(description));
  return { ...description, sig: toBase64(sig) };
}
function verified(s) {
  return crypto.subtle.verify(SIGN, state.peerKey, fromBase64(s.sig), signedText(s));
}

window.spike = {
  async probe() {
    const worker = await new Promise((resolve) => {
      try {
        const url = URL.createObjectURL(new Blob(
          ['postMessage({ pc: typeof RTCPeerConnection, dc: typeof RTCDataChannel })'],
          { type: 'text/javascript' }));
        const w = new Worker(url);
        w.onmessage = (e) => { resolve(e.data); w.terminate(); };
        w.onerror = () => resolve(null);
        setTimeout(() => resolve(null), 3000);
      } catch { resolve(null); }
    });
    return {
      rtcPeerConnection: typeof RTCPeerConnection === 'function',
      peerConnectionInWorker: worker ? worker.pc === 'function' : null,
      webTransport: typeof WebTransport === 'function',
      bluetooth: 'bluetooth' in navigator,
      usb: 'usb' in navigator,
      serial: 'serial' in navigator,
      hid: 'hid' in navigator,
      nfc: typeof NDEFReader === 'function',
      directSockets: typeof TCPSocket === 'function',
      userAgent: navigator.userAgent,
    };
  },
  address(ip) { state.address = ip; },
  async keys() {
    state.keys = await crypto.subtle.generateKey(ALG, false, ['sign', 'verify']);
    return crypto.subtle.exportKey('jwk', state.keys.publicKey);
  },
  async trust(jwk) {
    state.peerKey = await crypto.subtle.importKey('jwk', jwk, ALG, false, ['verify']);
  },
  verify: (s) => verified(s),
  async offer() {
    const pc = newConnection();
    wire(pc.createDataChannel('webkrnl', { ordered: true }));
    await pc.setLocalDescription(await pc.createOffer());
    await gathered(pc);
    return signed(pc.localDescription);
  },
  async answer(s, check = true) {
    if (check && !(await verified(s))) throw new Error('The signature of the offer is not valid.');
    const pc = newConnection();
    pc.addEventListener('datachannel', (e) => wire(e.channel));
    await pc.setRemoteDescription({ type: s.type, sdp: s.sdp });
    await pc.setLocalDescription(await pc.createAnswer());
    await gathered(pc);
    return signed(pc.localDescription);
  },
  async accept(s, check = true) {
    if (check && !(await verified(s))) throw new Error('The signature of the answer is not valid.');
    await state.pc.setRemoteDescription({ type: s.type, sdp: s.sdp });
  },
  async opened(ms = 15000) {
    const start = performance.now();
    while (!state.open && performance.now() - start < ms) await wait(20);
    const open = state.open
      && await Promise.race([state.open.then(() => true), wait(ms - (performance.now() - start)).then(() => false)]);
    if (!open) return { open: false, connection: state.pc.connectionState, ice: state.pc.iceConnectionState };
    const ms0 = Math.round(performance.now() - state.t0);
    const stats = await state.pc.getStats();
    let pair;
    stats.forEach((r) => { if (r.type === 'transport' && r.selectedCandidatePairId) pair = stats.get(r.selectedCandidatePairId); });
    if (!pair) stats.forEach((r) => { if (r.type === 'candidate-pair' && r.state === 'succeeded' && (r.nominated || !pair)) pair = r; });
    const describe = (c) => c && { type: c.candidateType, protocol: c.protocol, mdns: String(c.address || c.ip || '').endsWith('.local') };
    return {
      open: true,
      ms: ms0,
      local: describe(pair && stats.get(pair.localCandidateId)),
      remote: describe(pair && stats.get(pair.remoteCandidateId)),
      maxMessageSize: state.pc.sctp ? state.pc.sctp.maxMessageSize : null,
    };
  },
  candidates() {
    return (state.pc.localDescription ? state.pc.localDescription.sdp : '').split('\\r\\n')
      .filter((l) => l.startsWith('a=candidate:'))
      .map((l) => { const p = l.split(' '); return { protocol: p[2].toLowerCase(), mdns: p[4].endsWith('.local'), type: p[7] }; });
  },
  echo() { state.onMessage = (d) => state.channel.send(d); },
  async ping(n) {
    const rtts = [];
    for (let i = 0; i < n; i++) {
      const t = performance.now();
      await new Promise((r) => { state.onMessage = () => r(); state.channel.send('ping:' + i); });
      rtts.push(performance.now() - t);
    }
    rtts.sort((a, b) => a - b);
    return { medianMs: +rtts[n >> 1].toFixed(2), p95Ms: +rtts[Math.floor(n * 0.95)].toFixed(2) };
  },
  roundTrip(text) {
    return new Promise((r) => { state.onMessage = (d) => r(d); state.channel.send(text); });
  },
  sink(expect) {
    let bytes = 0;
    state.onMessage = (d) => {
      bytes += typeof d === 'string' ? d.length : d.byteLength;
      if (bytes >= expect) state.channel.send('done');
    };
  },
  async bulk(total, chunk) {
    const channel = state.channel;
    const data = new Uint8Array(chunk);
    channel.bufferedAmountLowThreshold = chunk * 4;
    const done = new Promise((r) => { state.onMessage = (d) => d === 'done' && r(); });
    const t = performance.now();
    for (let sent = 0; sent < total; sent += chunk) {
      if (channel.bufferedAmount > chunk * 16) {
        await new Promise((r) => channel.addEventListener('bufferedamountlow', r, { once: true }));
      }
      channel.send(data);
    }
    await done;
    const seconds = (performance.now() - t) / 1000;
    return { mib: total / 1048576, seconds: +seconds.toFixed(3), mibPerSecond: +(total / 1048576 / seconds).toFixed(1) };
  },
  close() { if (state.pc) state.pc.close(); },
};
</script>`;

/** A copy of a signed description in which the relay changed the DTLS fingerprint. */
function withOtherFingerprint<T extends { sdp: string }>(signed: T): T {
  return {
    ...signed,
    sdp: signed.sdp.replace(
      /(a=fingerprint:sha-256 )([0-9A-F]{2})/i,
      (_, before: string, hex: string) => `${before}${hex.toUpperCase() === '00' ? '01' : '00'}`,
    ),
  };
}

interface IDevice {
  readonly browser: Browser;
  readonly page: Page;
}

/** Starts one device: its own browser process, and the device page on its own origin. */
async function device(installation: BrowserInstallation, host: string): Promise<IDevice> {
  const engine = { chromium, firefox, webkit }[installation.engine];
  const browser = await engine.launch(launchOptionsFor(installation));
  const context = await browser.newContext(contextOptionsFor(installation));
  await context.route('**/*', (route) =>
    new URL(route.request().url()).pathname === '/'
      ? route.fulfill({ contentType: 'text/html', body: DEVICE_PAGE })
      : route.fulfill({ status: 404, body: '' }),
  );
  const page = await context.newPage();
  await page.goto(`https://${host}/`);
  return { browser, page };
}

type TCall = (page: Page, name: string, ...args: unknown[]) => Promise<unknown>;
/** Calls `window.spike[name](...args)` in the page. */
const call: TCall = (page, name, ...args) =>
  page.evaluate(
    ([n, a]) =>
      (window as unknown as { spike: Record<string, (...x: unknown[]) => unknown> }).spike[
        n as string
      ]!(...(a as unknown[])),
    [name, args] as const,
  );

/** One pair: A offers, B answers, through the relay. */
async function runPair(a: BrowserInstallation, b: BrowserInstallation, mode: 'mdns' | 'ip') {
  let A: IDevice | undefined;
  let B: IDevice | undefined;
  try {
    A = await device(a, 'a.device.test');
    B = await device(b, 'b.device.test');
    if (mode === 'ip') {
      await call(A.page, 'address', IPV4);
      await call(B.page, 'address', IPV4);
    }
    // The pairing step: each device learns the public key of the other.
    const keyA = await call(A.page, 'keys');
    const keyB = await call(B.page, 'keys');
    await call(A.page, 'trust', keyB);
    await call(B.page, 'trust', keyA);

    const offer = (await call(A.page, 'offer')) as { sdp: string; sig: string };
    const signatureValid = await call(B.page, 'verify', offer);
    const changedRejected = !(await call(B.page, 'verify', withOtherFingerprint(offer)));
    const answer = await call(B.page, 'answer', offer);
    await call(A.page, 'accept', answer);
    const openA = (await call(A.page, 'opened')) as { open: boolean };
    const openB = await call(B.page, 'opened');
    const result: Record<string, unknown> = {
      pair: `${a.id} -> ${b.id}`,
      mode,
      signature: { valid: signatureValid, changedRejected },
      candidatesA: await call(A.page, 'candidates'),
      candidatesB: await call(B.page, 'candidates'),
      openA,
      openB,
    };
    if (openA.open) {
      await call(B.page, 'echo');
      result.ping = await call(A.page, 'ping', PINGS);
      const back = JSON.parse(
        (await call(A.page, 'roundTrip', JSON.stringify(ENVELOPE))) as string,
      );
      result.envelope = {
        same: JSON.stringify(back) === JSON.stringify(ENVELOPE),
        valid: WireEnvelopeSchema.safeParse(back).success,
      };
      await call(B.page, 'sink', BULK_BYTES);
      result.bulk = await call(A.page, 'bulk', BULK_BYTES, CHUNK_BYTES);
    }

    // The relay changes the fingerprint of the answer, and A skips the signature check.
    const offer2 = await call(A.page, 'offer');
    const answer2 = withOtherFingerprint(
      (await call(B.page, 'answer', offer2)) as { sdp: string; type: string; sig: string },
    );
    await call(A.page, 'accept', answer2, false);
    const changed = (await call(A.page, 'opened', 8000)) as { open: boolean };
    result.changedFingerprintOpens = changed.open;
    return result;
  } catch (error) {
    return { pair: `${a.id} -> ${b.id}`, mode, error: (error as Error).message.split('\n')[0] };
  } finally {
    await A?.browser.close();
    await B?.browser.close();
  }
}

const installations = selectInstallations(process.env.BROWSERS ?? 'chrome,firefox,webkit');
const probes: Record<string, unknown> = {};
const started: BrowserInstallation[] = [];
for (const installation of installations) {
  try {
    const one = await device(installation, 'probe.device.test');
    probes[installation.id] = await call(one.page, 'probe');
    await one.browser.close();
    started.push(installation);
  } catch (error) {
    // For example `spawn UNKNOWN`: Playwright's Firefox does not start on some Windows machines.
    probes[installation.id] = { error: (error as Error).message.split('\n')[0] };
  }
}
const pairs = [];
for (const mode of MODES) {
  for (let i = 0; i < started.length; i++) {
    for (let j = i; j < started.length; j++) {
      const result = await runPair(started[i]!, started[j]!, mode);
      console.log(JSON.stringify(result));
      pairs.push(result);
    }
  }
}
const results = {
  date: new Date().toISOString(),
  node: { version: process.version, rtcPeerConnection: 'RTCPeerConnection' in globalThis },
  probes,
  pairs,
};
writeFileSync(
  join(root, `spikes/m20-peer/results-${process.platform}.json`),
  `${JSON.stringify(results, null, 2)}\n`,
);
console.log(JSON.stringify(probes, null, 2));
