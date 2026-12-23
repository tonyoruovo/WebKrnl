# Examples: the command line of `@webkrnl/create`

The `create-webkrnl` command makes a new app from a template. It reads the name, the template and the flags, then prints the next steps.

## Create an app from the terminal

<!-- example id="create/terminal" runtime="none" -->

A Vue app (the default template), then a plain TypeScript app. `npm init @webkrnl` runs the package `@webkrnl/create`.

```ts file=main.ts
// npm init @webkrnl shop
// cd shop && npm install && npm run dev
//
// npm init @webkrnl notes -- --template vanilla
// cd notes && npm install && npm test
export {};
```
