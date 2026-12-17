/**
 * @fileoverview
 * @summary The constants of `@webkrnl/create`.
 * @author MathAid
 */

import type { TTemplate } from './create.types.ts';

/**
 * @summary The templates that exist.
 * @public
 */
export const TEMPLATES: readonly TTemplate[] = ['vue', 'vanilla'];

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
