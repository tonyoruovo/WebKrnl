# {{name}}

A WebKrnl app ({{template}} template), made with `npm init @webkrnl`.

```bash
npm install
npm run api        # the API on http://localhost:8787 (keep it open)
npm run dev        # in a second terminal: http://localhost:4200
npm test           # the generated tests
npm run build      # dist/browser
```

- `src/platform.ts` boots WebKrnl: one `createPlatform` call. Turn subsystems on and off there.
- `src/main.ts` provides the platform with `provideWebKrnl`, so Page scope follows the Angular Router. `src/app/home.ts` and `src/app/panel.ts` read units with `injectUnit`, views with `viewSignal`, and text with `injectT`.
- `PROBE_URL` in `src/platform.ts` is the URL of the reachability probe. Global State shows "offline" while it does not answer. Set it to the health endpoint of your server (not `localhost`). The default is a public connectivity check.
- The dev server sends `/api`, `/health`, `/global` and `/socket` to http://localhost:8787 (`proxy.conf.json`). `npm run api` starts the API there: `dev-api.ts`, a small mock of `/api/notes`, or the server in `server/`.{{serverReadme}}
- `public/i18n` has the catalogs of Translation, in ICU MessageFormat.
- `src/style.css` uses the design tokens (`--ds-*`) of the Design System.

Try it: add a note, set the browser offline (DevTools, Network, Offline), add another, then go online again. The changes wait in the Sync outbox and reach the server once.
