# Examples: the hub page of `@webkrnl/transport`

`renderHubPage` writes the HTML of the hub page that the apex domain serves. The page relays the Window scope between the subdomains.

## Build the hub page for the apex

<!-- example id="transport/hub-render-hub-page" runtime="any" -->

A build step renders the hub page and the `Content-Security-Policy` header to serve it with. The header allows only the inline script, by its hash, and only the site may frame the page.

```ts file=main.ts
import { renderHubPage } from '@webkrnl/transport';

const page = await renderHubPage({
  allowedOrigins: ['https://example.com', 'https://*.example.com'],
});

// Write page.html to /__platform/hub.html and serve it with this header:
const [defaultSrc, scriptSrc, frameAncestors] = page.csp.split('; ');
console.log(defaultSrc);
console.log('script allowed by hash:', scriptSrc.startsWith("script-src 'sha256-"));
console.log(frameAncestors);
console.log('one inline script:', page.html.split('<script>').length - 1);
```

```text output
default-src 'none'
script allowed by hash: true
frame-ancestors https://example.com https://*.example.com
one inline script: 1
```
