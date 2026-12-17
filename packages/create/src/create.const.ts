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
