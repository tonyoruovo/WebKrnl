# {{name}}-server

The server of {{name}} ({{server}} on {{platform}}), made with `npm init @webkrnl`. It runs the WebKrnl handler (`@webkrnl/server-core`) and the API of the app.

```bash
npm install
npm run dev        # http://localhost:8787
npm test           # the generated test: the WebKrnl conformance runner and the API
npm run typecheck
```

| Path              | What answers                                                                                          |
| ----------------- | ----------------------------------------------------------------------------------------------------- |
| `/socket`         | The WebKrnl socket (the Global scope of Realtime)                                                     |
| `/global/publish` | The HTTP fallback of WebKrnl, when a client cannot open a socket                                      |
| `/global/poll`    | The HTTP fallback of WebKrnl                                                                          |
| `/api/notes`      | The notes of Sync. The server keeps them in memory: replace that with your database                   |
| `/health`         | `204`. In production, give this URL to the reachability probe of the app (`PROBE_URL`, not localhost) |

- `src/auth.ts`: `demoUserOf` accepts any token, and the token is the id of its user. **Replace it before production** with the check of your sign-in.
- The dev server of the app (`npm run dev` in the folder above) sends `/api`, `/health`, `/socket` and `/global` to this server.
- The client connects to the socket when you turn on Realtime in `src/platform.ts` of the app, with Auth for the token: `realtime: { url: 'wss://<host>/socket', auth: 'message', global: { http: 'https://<host>/global' } }`.
