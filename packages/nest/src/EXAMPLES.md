# Examples: `@webkrnl/nest`

`attachToNest` gives a Nest application the HTTP fallback and the socket of WebKrnl. `webkrnlProvider` gives the core to the injector.

## WebKrnl in a Nest application

<!-- example id="nest/app" runtime="none" -->

`main.ts` of a Nest application adds WebKrnl after `NestFactory.create` and before `listen`. A service injects the core with `@Inject(WEBKRNL_CORE)`. The example does not run in the sandbox, because it needs Nest. `NestFactory` and `AppModule` stand for the classes of the application.

```ts file=main.ts
import { attachToNest, webkrnlProvider, WEBKRNL_CORE, type INestAppLike } from '@webkrnl/nest';
import { createServerCore } from '@webkrnl/server-core';

declare const NestFactory: {
  create(module: unknown): Promise<INestAppLike & { listen(port: number): Promise<void> }>;
};
declare const AppModule: unknown;

const core = createServerCore({ authenticate: ({ token }) => (token ? { userId: token } : null) });
// In AppModule: @Module({ providers: [webkrnlProvider(core)], exports: [WEBKRNL_CORE] })
console.log('provider token:', webkrnlProvider(core).provide === WEBKRNL_CORE);

const app = await NestFactory.create(AppModule);
attachToNest(app, core);
await app.listen(3000);
```
