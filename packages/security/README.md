# @webkrnl/security

> **Release candidate (`0.1.0-rc.2`).** Not published yet. It ships with the next release, and it replaces `@webkrnl/auth`, `@webkrnl/crypto` and `@webkrnl/consent`.

The **Security group** of WebKrnl: one unit, `security`, with three members (ARCHITECTURE §26.3). Each member is a subsystem with its own scope and its own packets, and the kernel addresses it by its full id. No member is centralized: each one can be disabled, and the whole group can be unloaded.

| Member  | Full id            | Scope  | What it does                                                           |
| ------- | ------------------ | ------ | ---------------------------------------------------------------------- |
| Auth    | `security/auth`    | Window | The session, the tokens, refresh, permissions and elevation            |
| Crypto  | `security/crypto`  | Tab    | Non-extractable keys in IndexedDB, encryption and signing, in a worker |
| Consent | `security/consent` | Window | The grants of the user, shared by every tab of the site                |

Design: [ARCHITECTURE §26.3](../../docs/ARCHITECTURE.md#263-the-groups-cc-19).

## Installation

```json
{
  "dependencies": {
    "@webkrnl/core": "0.1.0-rc.2",
    "@webkrnl/security": "0.1.0-rc.2"
  }
}
```

`@webkrnl/core` is a peer dependency.

## Usage

`@webkrnl/platform` builds the group with its option `security` (`{ auth, crypto, consent }`). Without the platform:

```ts
import { Kernel } from '@webkrnl/core';
import { createSecurity } from '@webkrnl/security';

const kernel = new Kernel([createSecurity({ auth: { handlers } })]);
await kernel.start();
kernel.controls['security/consent']?.commands.grant('analytics');
```

| Option     | Default      | Purpose                                                        |
| ---------- | ------------ | -------------------------------------------------------------- |
| `auth`     | none         | The options of Auth, with the handlers. Without them, no Auth. |
| `crypto`   | the defaults | The options of Crypto, or `false` to leave it out.             |
| `consent`  | the defaults | The options of Consent, or `false` to leave it out.            |
| `features` | none         | More members from the application (subsystem definitions).     |

Another subsystem that needs a member names its full id: `requires: [{ target: 'security/auth', kind: 'optional' }]`.

The sections below are the documents of each member.

## Auth (`security/auth`)

The **Auth** subsystem (id `auth`, featurized, **Window** scope). It keeps the session of the user:

- **Handlers, not endpoints**: the app gives `login`, `refresh`, and optionally `logout` and `elevate`. Auth does not know the shape of the credentials, so passwords, MFA, OAuth and passkeys all work.
- **Tokens stay secret**: the access and refresh tokens are never in the unit state. When Storage runs, the session is kept in the **encrypted** collection `auth.session`, so a reload stays signed in.
- **Refresh**: before the access token expires, and once on a `401`. One refresh runs at a time, also across tabs (a Web Lock), which rotating refresh tokens need.
- **Every tab of the site**: `auth:changed` carries the status and the user id (never a token). A sign-out in one tab signs out every tab.
- **Other subdomains**: the optional `restore` handler gets a session for this origin from the server, with an `HttpOnly` cookie on the apex domain. Tokens never travel between tabs.
- **Network**: the token goes only to `protectedOrigins` (default: the page origin), never to a third party.
- **Permissions**: roles, permissions, levels, and elevations that expire.
- **Lockout**: after repeated failed logins, `login` fails at once for a while.

Network is optional; Storage and Crypto are late-bound. Design: [ARCHITECTURE §19.2](../../docs/ARCHITECTURE.md#192-auth) and the amended [Auth proposal](../../old-docs/proposals/auth_PROPOSAL.md).

### Entry points

| Import              | Contents                                                           |
| ------------------- | ------------------------------------------------------------------ |
| `@webkrnl/security` | `createAuth`, `meetsRequirement`, `AuthLockedError`, and the types |

### Usage

```ts
import {
  createAuth,
  type IAuthControl,
  type IAuthHandlers,
  type IAuthSession,
} from '@webkrnl/security';

const handlers: IAuthHandlers<{ email: string; password: string }> = {
  login: async (credentials, { network }) =>
    (await network!.commands.post<IAuthSession>('/auth/login', credentials)).data,
  refresh: async (session, { network }) =>
    (await network!.commands.post<IAuthSession>('/auth/refresh', { token: session.refreshToken }))
      .data,
  // A session for this origin, from the session cookie on the apex domain (other subdomains, a new tab).
  restore: async ({ network }) => {
    const response = await network!.commands.request<IAuthSession>({
      url: '/auth/restore',
      method: 'POST',
      allowErrorStatus: true,
    });
    return response.status === 200 ? response.data : null;
  },
};

const kernel = new Kernel(
  [
    ...centralized,
    createCrypto(),
    createStorage(),
    createNetwork(),
    createAuth({ handlers, protectedOrigins: ['https://api.shop.example'] }),
  ],
  { router: queue.router },
);
await kernel.start();

const { commands, views } =
  kernel.unit<IAuthControl<{ email: string; password: string }>>('auth').control!;
await commands.login({ email, password });
commands.hasPermission('orders:refund');
commands.check({ roles: ['ADMIN'], level: 50 });
views.state.subscribe(() => render(views.state.getSnapshot().status));
```

Requests that handlers make through `tools.network` skip the 401 refresh, so a refresh handler cannot loop.

### Recommended flow

This is the flow that the platform is designed for. Your server does its part of it.

**Tokens**

1. Give a short-lived **access token** (5 to 15 minutes) and a **refresh token** that the server rotates on each use. When an old refresh token comes back, revoke the whole family: someone copied it.
2. Keep the defaults: `persist: 'encrypted'` stores the session in an encrypted Storage collection, and give `createStorage` the same key source as `createCrypto` (Storage checks it, `keyCheck`). Do not put tokens in `localStorage`, in unit state, in logs, or in URLs.
3. Send the access token only as `Authorization: Bearer`, only to `protectedOrigins`. List your API origins there. Auth never sends the token anywhere else.

**Cookies**

4. At login, the server also sets a **session cookie on the apex domain**: `HttpOnly; Secure; SameSite=Lax; Domain=example.com; Path=/auth`. No script can read it, and every subdomain sends it to `/auth/*` only.
5. Use the cookie **only** for `/auth/restore` and `/auth/refresh`, never for your API. The API takes the Bearer token, so it needs no CSRF protection. On the cookie endpoints, accept only `POST` and check that the `Origin` header is one of your subdomains.
6. The `logout` handler calls the server, which revokes the refresh token family and clears the cookie. Auth then signs out every tab of the site.

**Across tabs and subdomains**

7. Tabs of one origin share one session through Storage. A tab on another subdomain gets only the status (`auth:changed`), then calls `restore`, and the cookie gets it its own session. Tokens never travel through the hub or the Window channel.

**Caching and other subsystems**

8. On sign-out, **each subsystem wipes the data of the user that it keeps** (ARCHITECTURE §5.1): its state, its persisted state, its Storage collections, its memory and its workers. Auth only ends the session and announces it. Your own units do the same: watch Auth (`ctx.watch('auth')`) and wipe when the status becomes `UNAUTHENTICATED` or `user.id` changes. For an account deletion, `crypto.commands.forget()` also makes encrypted copies unreadable.
9. Do not use a cache strategy on responses that must not outlive the session, even encrypted.
10. Realtime: use `auth: 'message'` (the token in the first frame) rather than `'query'`, because URLs end up in server and proxy logs. Sync: push through Network, so the token and the 401 refresh apply.

### Behaviour

| Situation                                               | Result                                                                                                                                          |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `login` succeeds                                        | `AUTHENTICATED`; the session is stored (encrypted); `auth:changed` to every tab                                                                 |
| `login` fails `lockout.maxAttempts` times in a row      | `AuthLockedError` until `lockedUntil`                                                                                                           |
| The access token is near its expiry                     | Refresh `refreshBeforeMs` before it                                                                                                             |
| The API answers `401`                                   | One refresh, then the request is sent again                                                                                                     |
| The refresh is refused (4xx) or keeps failing           | `EXPIRED`; `auth:changed` with `reason: 'expired'`                                                                                              |
| Two tabs refresh at the same time                       | One refresh; the other tab takes the stored session                                                                                             |
| Another tab signs in or refreshes (same origin)         | This tab loads the session from Storage                                                                                                         |
| Another tab signs out                                   | This tab signs out too, also when a restore or a Storage read was under way                                                                     |
| Another subdomain signs in (no session in Storage here) | `restore`: the server gives this origin its own session (the apex cookie)                                                                       |
| A tab starts without a stored session                   | `restore` (unless `restoreOnStart: false`); `null` keeps it signed out, with no lockout count                                                   |
| No Web Locks API (outside the supported browsers, §1.1) | Two tabs can refresh at the same time; with rotating refresh tokens, one of them can become `EXPIRED`                                           |
| Auth stops                                              | Tokens and elevations leave memory                                                                                                              |
| Sign-out (the user data that Auth keeps)                | The session, the tokens and the elevations are wiped, in memory and in `auth.session`. Other subsystems wipe their own data (ARCHITECTURE §5.1) |

### Options

| Option             | Default                                                       | Purpose                                                                                                   |
| ------------------ | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `handlers`         | (required)                                                    | `login`, `refresh`, `logout?`, `elevate?`, `restore?`.                                                    |
| `restoreOnStart`   | `true`                                                        | Call `restore` at start when no session is stored.                                                        |
| `protectedOrigins` | the page origin                                               | The origins that get the token.                                                                           |
| `refreshBeforeMs`  | `60_000`                                                      | How early to refresh.                                                                                     |
| `retry`            | `{ retries: 3, baseMs: 500, strategy: 'exponential-jitter' }` | Retries of a failed refresh (`IRetryOptions` of `@webkrnl/core`). `refreshRetries` is deprecated (CC-09). |
| `lockout`          | `{ maxAttempts: 5, durationMs: 300_000 }`                     | The login lockout, or `false`.                                                                            |
| `persist`          | `'encrypted'`                                                 | How the session is kept in Storage, or `false`.                                                           |
| `fetch`            | the global `fetch`                                            | Given to handlers when Network does not run.                                                              |

### Testing

```bash
pnpm exec vitest run --project node packages/security
```

## Crypto (`security/crypto`)

The **Crypto** subsystem (id `crypto`, featurized, Tab scope, no required dependency). It owns the keys of the platform and the operations that use them:

- **Encryption**: AES-GCM 256. Each token names its key, so it still decrypts after a rotation.
- **Integrity**: HMAC-SHA-256 tags, checked in constant time.
- **Signatures**: ECDSA P-256, with a public key that you can send to a server.
- **Digests**: SHA-256, SHA-384 and SHA-512.

The keys are **non-extractable** `CryptoKey` objects: the platform can use them but cannot read their bytes. They **persist in IndexedDB**, so every tab, every worker and every session of the origin uses the same keys. The work runs in a **shared worker**, then a dedicated worker, then the main thread (failover). Design: [ARCHITECTURE §18.1](../../docs/ARCHITECTURE.md#181-crypto) and the amended [Crypto proposal](../../old-docs/proposals/crypto_PROPOSAL.md).

### Entry points

| Import                            | Contents                                                                                                                                                                        |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@webkrnl/security`               | `createCrypto`, `createCryptoProcessor`, `KeyStore`, the cipher functions (`encryptText`, `decryptText`, `hmacText`, `verifyHmacText`), the key source types, encodings, errors |
| `@webkrnl/security/crypto-worker` | The worker entry. It serves the Crypto processor. You do not import it yourself.                                                                                                |

### Usage

```ts
import { createCrypto, type ICryptoControl } from '@webkrnl/security';

const kernel = new Kernel([...centralized, createCrypto()], { router: queue.router });
await kernel.start();

const { commands } = kernel.unit<ICryptoControl>('crypto').control!;
const token = await commands.encrypt('card ending 4242'); // 'v1.<keyId>.<iv>.<ciphertext>'
await commands.decrypt(token); // 'card ending 4242'

const tag = await commands.hmac(payload);
await commands.verifyHmac(payload, tag); // true

const signature = await commands.sign(body);
const jwk = await commands.publicKey(); // send it to the server once
```

From another subsystem, declare `{ target: 'crypto' }` in `requires` and use `ctx.dependency<ICryptoControl>('crypto')`.

Storage does not send messages to Crypto. Its coordinator opens the same `KeyStore` and uses the cipher functions directly, so both make the same tokens and use the same keys. Give `createStorage` the same key source as `createCrypto`.

#### Key sources

| Source                                                   | Use it when                                                                |
| -------------------------------------------------------- | -------------------------------------------------------------------------- |
| `{ kind: 'device' }` (default)                           | The data belongs to this browser. Crypto makes the keys on first use.      |
| `{ kind: 'material', encrypt, hmac?, previousEncrypt? }` | The server gives the keys, for example in the page config. Base64 text.    |
| `{ kind: 'fetch', url, headers? }`                       | Crypto gets the material from your endpoint at boot, with a plain `fetch`. |

Signing keys are always device keys.

### Recommended flow

1. **Keep device keys (the default) for data that belongs to this browser**, such as sessions and caches. Use `material` or `fetch` keys only when two devices must read the same encrypted data.
2. **Give Storage the same key source.** Storage checks it, and refuses encrypted writes on a mismatch.
3. **Rotate on a schedule that you choose** (`rotate`), for example after a security event. Old keys still decrypt.
4. **Call `forget()` for an account deletion.** Every value that the keys encrypted becomes unreadable at once, also copies in caches and backups.
5. **Send the public key of `sign` to the server one time**, and sign sensitive requests, so the server knows that they come from this device.

### Behaviour

| Situation                                          | Result                                                                                                                    |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `rotate(purpose)`                                  | A new active key. Old keys still decrypt and verify. `crypto:keys-changed` is broadcast.                                  |
| `forget()`                                         | Every key is deleted and new keys are made. Data that the old keys encrypted can never be read again.                     |
| A token was changed                                | `decrypt` rejects                                                                                                         |
| A token names a key that is not known              | `decrypt` rejects with `UnknownKeyError`                                                                                  |
| No IndexedDB                                       | Keys stay in memory. `state.persistent` is `false`: encrypted data does not survive a reload.                             |
| No `SharedWorker` (Chrome for Android)             | Crypto runs in a dedicated worker                                                                                         |
| WebKit: a shared worker cannot store a `CryptoKey` | Setup fails there at once (`KeyStoreUnsupportedError`), and Crypto runs in a dedicated worker. The keys are still shared. |
| Bad key material, or the key fetch fails           | The subsystem is `FAILED`                                                                                                 |
| The subsystem stops                                | The keys are removed from memory. The persisted keys stay.                                                                |

### Options

| Option      | Default                              | Purpose                                                      |
| ----------- | ------------------------------------ | ------------------------------------------------------------ |
| `keys`      | `{ kind: 'device' }`                 | Where the encryption and HMAC keys come from.                |
| `hosts`     | `['shared', 'dedicated', 'virtual']` | The hosts to try, in order.                                  |
| `database`  | `__platform_crypto`                  | The IndexedDB database that keeps the keys.                  |
| `indexedDB` | the global `indexedDB`               | The factory on the main thread. `null` keeps keys in memory. |

### Testing

```bash
pnpm exec vitest run --project node packages/security
BROWSERS=chrome,webkit pnpm exec vitest run --project browser packages/security
```

## Consent (`security/consent`)

The **Consent** subsystem (id `consent`, featurized, Window scope). It records what the user agreed to, per category, under a **policy version**, and answers the question every telemetry path asks: `isGranted(category)`.

- **Fails closed**: a category without a current grant is off.
- **`necessary` is always granted**: essential use never depends on consent.
- **Policy versions**: raise the version and every earlier decision stops counting; `views.pending` lists what to ask again.
- **Persisted**: decisions are kept through the kernel's persistence (Storage, from M6).
- **Broadcast**: every change is announced as `consent:changed`.
- **Shared by every tab of the site** (Window scope, with `@webkrnl/transport`'s Window transport): a decision in one tab reaches the others, and a new tab asks the open ones for theirs (`consent:sync`, answered with `consent:state`). Per category, the newer decision wins.

Retention rules and data-subject requests (export, erase) need Storage and arrive with it in M6. Design: [ARCHITECTURE §13](../../docs/ARCHITECTURE.md#13-subsystem-catalogue) and the amended [Consent proposal](../../old-docs/proposals/consent_PROPOSAL.md).

### Entry points

| Import              | Contents                                                                                                       |
| ------------------- | -------------------------------------------------------------------------------------------------------------- |
| `@webkrnl/security` | `createConsent`, `isConsentGranted`, `CONSENT_ID`, `CONSENT_CHANGED`, `NECESSARY`, `DEFAULT_CATEGORIES`, types |

### Usage

```ts
import { createConsent } from '@webkrnl/security';

const kernel = new Kernel([...centralized, createConsent({ policyVersion: 2 }), ...subsystems], {
  router: queue.router,
  persistence,
});
```

A consent banner:

```ts
import type { IConsentControl } from '@webkrnl/security';

const { commands, views } = kernel.unit<IConsentControl>('consent').control!;

views.pending.subscribe(() => (banner.hidden = views.pending.getSnapshot().length === 0));
acceptAll.onclick = () => commands.grantAll();
rejectAll.onclick = () => commands.revokeAll();
save.onclick = () => commands.set({ analytics: analyticsBox.checked, marketing: false });
```

Gating, from a subsystem that declares `{ target: 'consent' }` in `requires`:

```ts
if (ctx.dependency<ConsentControl>('consent')?.commands.isGranted('analytics')) track(event);
```

Or reacting to changes, from a subsystem that lists `consent:changed` in `subscribes`:

```ts
receive: (packet) => {
  for (const change of packet.take() as ConsentChange[]) apply(change.category, change.granted);
};
```

### Behaviour

| Call                                       | Result                                                                                    |
| ------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `isGranted('necessary')`                   | `true`                                                                                    |
| `isGranted(category)`                      | `true` only for a grant made under the current policy version; unknown categories `false` |
| `grant` / `revoke`                         | `true` when the gate changed; the decision is recorded either way                         |
| `revoke('necessary')`                      | Ignored: `false`                                                                          |
| `set(decisions)`, `grantAll`, `revokeAll`  | One state update and one `consent:changed` broadcast with every effective change          |
| An explicit "no" for an undecided category | Recorded (it leaves `pending`), not broadcast (the gate did not change)                   |
| A category not in `categories`             | `RangeError`                                                                              |
| The broadcast is refused                   | Reported to the kernel's `onError`; the decision stands                                   |
| A decision arrives from another tab        | Merged: the newer decision per category wins; views update                                |
| This tab starts                            | Broadcasts `consent:sync`; open tabs answer with their records                            |

### Options

| Option          | Default                                                 | Purpose                                              |
| --------------- | ------------------------------------------------------- | ---------------------------------------------------- |
| `policyVersion` | `1`                                                     | Raise it to ask every category again.                |
| `categories`    | `['necessary', 'functional', 'analytics', 'marketing']` | The categories; must include `necessary`.            |
| `now`           | the kernel clock (`ctx.now()`)                          | Clock. Deprecated: give `now` to the kernel (CC-09). |

### Testing

```bash
pnpm exec vitest run --project node packages/security
```
