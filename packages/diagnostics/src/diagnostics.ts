/**
 * @fileoverview
 * @summary The Diagnostics group: one unit with the Logger and Analytics as its members.
 * @description
 * Implements ARCHITECTURE §26.3. Each member keeps its own scope and the
 * kernel addresses it by its full id:
 *
 * ```text
 *   diagnostics              the group (featurized)
 *     diagnostics/logger     logs and traces, buffered from the first moment of boot
 *     diagnostics/analytics  consent-gated, sampled analytics (with its options only)
 *   ```
 *
 * @author MathAid
 */

import {
  defineGroup,
  withFeatures,
  type ISubsystemDefinition,
  type TDefinedGroup,
} from '@webkrnl/core';

import { createAnalytics } from './analytics/analytics';
import { DIAGNOSTICS_ID } from './diagnostics.const';
import type { IDiagnosticsOptions } from './diagnostics.types';
import { createLogger } from './logger/logger';

/**
 * @summary The members of the Diagnostics group, as a tuple of their definitions.
 * @internal
 */
type TDiagnosticsMembers = readonly [
  ReturnType<typeof createLogger>,
  ReturnType<typeof createAnalytics>,
];

/**
 * @summary Creates the Diagnostics group: the Logger and Analytics as members of one unit.
 *
 * @description
 * The Logger is in the group by default, and `false` leaves it out.
 * Analytics needs an endpoint or a `send` function, so it is in the group
 * only with its options. No member is centralized: each one can be
 * disabled, and the whole group can be unloaded. `@webkrnl/platform`
 * builds the group with the options of the platform.
 *
 * @example
 * Example 1: In a kernel
 * ```ts
 * const kernel = new Kernel([createDiagnostics({ logger: { sessionId: 's1' } })]);
 * await kernel.start();
 * kernel.controls['diagnostics/logger']?.commands.log('INFO', 'Started');
 * ```
 *
 * @example
 * Example 2: With Analytics
 * ```ts
 * createDiagnostics({ analytics: { send: async (batch) => upload(batch) } });
 * ```
 *
 * @param {IDiagnosticsOptions} [options] The options of each member, and more members.
 * @returns {TDefinedGroup<typeof DIAGNOSTICS_ID, TDiagnosticsMembers>} The definition of the group.
 * @throws {FeatureConflictError} When a member of `features` has the id of a built-in member.
 *
 * @public
 */
export function createDiagnostics(
  options: IDiagnosticsOptions = {},
): TDefinedGroup<typeof DIAGNOSTICS_ID, TDiagnosticsMembers> {
  const members: ISubsystemDefinition[] = [];
  if (options.logger !== false) members.push(createLogger(options.logger) as ISubsystemDefinition);
  if (options.analytics) members.push(createAnalytics(options.analytics) as ISubsystemDefinition);
  const group = defineGroup({ id: DIAGNOSTICS_ID, members });
  return withFeatures(group, options.features) as unknown as TDefinedGroup<
    typeof DIAGNOSTICS_ID,
    TDiagnosticsMembers
  >;
}
