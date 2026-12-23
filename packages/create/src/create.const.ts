/**
 * @fileoverview
 * @summary The constants of `@webkrnl/create`.
 * @author MathAid
 */

/**
 * @summary The templates that exist.
 * @description The values of {@linkcode TTemplate}, in a fixed order. The tuple is
 * public, so it is frozen. Use {@linkcode isTemplate} to test a value.
 * @constant
 * @public
 */
export const TEMPLATES = Object.freeze(['vue', 'vanilla'] as const);

/**
 * @summary The help of the command.
 * @public
 */
export const HELP: string = `Create a WebKrnl app.

Usage: npm init @webkrnl <folder> [--template vue|vanilla] [--name <name>] [--local <path>]

  --template  vue (Vue 3, vue-router, @webkrnl/vue) or vanilla (TypeScript only). Default: vue.
  --name      the package name of the app. Default: the name of the folder.
  --local     a local checkout of the WebKrnl monorepo: link its packages instead of the registry.
  --help      this text.`;

/**
 * @summary The TypeScript `paths` of an app that links a local checkout.
 * @description
 * With `--local`, a package of the checkout resolves `vue` and `vue-router`
 * from the checkout, so TypeScript sees two copies, and a `Ref` of one copy
 * is not a `Ref` of the other. Vite removes the second copy at run time
 * (`@vitejs/plugin-vue` sets `resolve.dedupe`). These paths do the same for
 * TypeScript. The scaffolder writes them in place of the `{{localPaths}}`
 * placeholder of a `tsconfig.json`.
 * @constant
 * @internal
 */
export const LOCAL_PATHS: string =
  ',\n    "paths": {\n      "vue": ["./node_modules/vue"],\n      "vue-router": ["./node_modules/vue-router"]\n    }';
