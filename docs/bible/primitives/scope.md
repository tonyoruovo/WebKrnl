# Scope

The **scope** of a subsystem is the boundary that it lives in, and the boundary of its broadcasts.

| Scope      | Boundary                                                             | Broadcasts go through                                  |
| ---------- | -------------------------------------------------------------------- | ------------------------------------------------------ |
| **Page**   | One document and one route. It ends when the path changes.           | The same realm                                         |
| **Tab**    | One tab, across the documents that it loads.                         | The same realm                                         |
| **Window** | All tabs of one site, across its subdomains, in one browser profile. | The hub, and the relay where the browser partitions it |
| **Global** | All sessions and devices of the user.                                | The server (`@webkrnl/server-core`)                    |

Design: [ARCHITECTURE §11](../../ARCHITECTURE.md#11-scopes).

## The rule of sending

- A broadcast stays inside the boundary of the scope of the sender. Each subscriber inside the boundary gets it, whatever its own scope.
- A request can go to a subsystem in any scope that the sender reaches.
- A reply always goes back to the sender.

The Queue checks this rule when it takes a packet.

## Page scope and the route

Page scope ends when the path changes. The kernel learns the path from a **route source**:

```ts
interface IRouteSource {
  current(): string;
  subscribe(listener: (path: string) => void): () => void;
}
```

The default route source uses the Navigation API, or `popstate` and the `history` methods. With a router, give the platform `routes: null`, and let the adapter of the framework call `kernel.changePage(path)`: `createWebKrnl` (Vue), `<WebKrnlProvider router>` (React), `setPlatform(platform, { routes })` (Svelte), `provideWebKrnl(platform, { router })` (Angular).

## Window and Global

- **Window.** The hub is a page of the site on the apex domain, in a hidden frame. Where the browser partitions the storage of the frame, the relay sends the envelopes through the server (ARCHITECTURE §11.3).
- **Global.** The Global transport of Realtime carries the broadcasts to the other sessions of the same user, through the server, with an HTTP fallback (ARCHITECTURE §20). `npm init @webkrnl -- --server` writes a server for it.

## Examples that run

| Task                            | Example                                                              |
| ------------------------------- | -------------------------------------------------------------------- |
| Send a packet to a server       | [`core/wire-protocol`](../../../packages/core/src/scope/EXAMPLES.md) |
| Follow the route for Page scope | [`core/route-source`](../../../packages/core/src/scope/EXAMPLES.md)  |
