/**
 * @fileoverview
 * @summary The Security group: one unit with Auth, Crypto and Consent as its members.
 * @description
 * Implements ARCHITECTURE §26.3. Each member keeps its own scope and
 * `receive`, and the kernel addresses it by its full id:
 *
 * ```text
 *   security                the group (featurized)
 *     security/auth         the session, the tokens, the permissions (Window scope, with its options only)
 *     security/crypto       the keys, encryption and signing, in a worker
 *     security/consent      the grants of the user (Window scope)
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

import { createAuth } from './auth/auth';
import { createConsent } from './consent/consent';
import { createCrypto } from './crypto/crypto';
import { SECURITY_ID } from './security.const';
import type { ISecurityOptions } from './security.types';

/**
 * @summary The members of the Security group, as a tuple of their definitions.
 * @internal
 */
type TSecurityMembers = readonly [
  ReturnType<typeof createAuth<never>>,
  ReturnType<typeof createCrypto>,
  ReturnType<typeof createConsent>,
];

/**
 * @summary Creates the Security group: Auth, Crypto and Consent as members of one unit.
 *
 * @description
 * Crypto and Consent are in the group by default, and `false` leaves one
 * out. Auth needs the handlers of the application, so it is in the group
 * only with its options. No member is centralized: each one can be
 * disabled, and the whole group can be unloaded. `@webkrnl/platform`
 * builds the group with the options of the platform.
 *
 * @example
 * Example 1: In a kernel
 * ```ts
 * const kernel = new Kernel([createSecurity({ auth: { handlers } })]);
 * await kernel.start();
 * kernel.controls['security/consent']; // IConsentControl | undefined
 * ```
 *
 * @example
 * Example 2: Consent only, in a test
 * ```ts
 * createSecurity({ crypto: false });
 * ```
 *
 * @param {ISecurityOptions} [options] The options of each member, and more members.
 * @returns {TDefinedGroup<typeof SECURITY_ID, TSecurityMembers>} The definition of the group.
 * @throws {FeatureConflictError} When a member of `features` has the id of a built-in member.
 *
 * @public
 */
export function createSecurity(
  options: ISecurityOptions = {},
): TDefinedGroup<typeof SECURITY_ID, TSecurityMembers> {
  const members: ISubsystemDefinition[] = [];
  if (options.auth) members.push(createAuth(options.auth) as ISubsystemDefinition);
  if (options.crypto !== false) members.push(createCrypto(options.crypto) as ISubsystemDefinition);
  if (options.consent !== false)
    members.push(createConsent(options.consent) as ISubsystemDefinition);
  const group = defineGroup({ id: SECURITY_ID, members });
  return withFeatures(group, options.features) as unknown as TDefinedGroup<
    typeof SECURITY_ID,
    TSecurityMembers
  >;
}
