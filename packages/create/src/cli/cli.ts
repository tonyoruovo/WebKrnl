#!/usr/bin/env node
/// <reference types="node" />
/**
 * @fileoverview
 * @summary The command of `npm init @webkrnl`: writes a new WebKrnl app.
 * @description
 * `npm init @webkrnl <folder>` runs the package `@webkrnl/create`, which runs
 * this file (docs/ARCHITECTURE.md §22.4). In this monorepo, run it with Node
 * directly: `node packages/create/src/cli/cli.ts my-app --local .`.
 *
 * @example
 * From a terminal
 * ```ts
 * // npm init @webkrnl shop -- --template vanilla
 * ```
 *
 * @author MathAid
 */

import { DEFAULT_PROBE_URL, HELP } from '../create.const.ts';
import { askProbeUrl } from '../create.io.ts';
import { probeUrlProblem } from '../create.schema.ts';
import { parseArguments, scaffold, nextSteps } from '../create.ts';

try {
  const options = parseArguments(process.argv.slice(2));
  if ('help' in options) {
    console.log(HELP);
  } else {
    // Without --probe-url, ask in a terminal. Enter, or no terminal, keeps the default.
    const probeUrl = options.probeUrl ?? (await askProbeUrl(DEFAULT_PROBE_URL, probeUrlProblem));
    const result = await scaffold({ ...options, ...(probeUrl ? { probeUrl } : {}) });
    console.log(nextSteps(result, process.cwd(), options.local !== undefined));
  }
} catch (error) {
  console.error(`${(error as Error).message}\n\n${HELP}`);
  process.exitCode = 1;
}
