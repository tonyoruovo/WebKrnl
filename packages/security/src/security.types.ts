/**
 * @fileoverview
 * @summary The types of the Security group.
 * @author MathAid
 */

import type { ISubsystemDefinition } from '@webkrnl/core';

import type { IAuthOptions } from './auth/auth.types';
import type { IConsentOptions } from './consent/consent.types';
import type { ICryptoOptions } from './crypto/crypto.types';

/**
 * @summary Options of {@linkcode createSecurity}: the options of each member.
 * @description Crypto and Consent are on by default, and `false` leaves one
 * out. Auth needs the handlers of the application, so it is in the group
 * only with its options.
 * @example
 * Example 1: Crypto and Consent
 * ```ts
 * const options: ISecurityOptions = {};
 * ```
 * @example
 * Example 2: With Auth
 * ```ts
 * const options: ISecurityOptions = { auth: { handlers } };
 * ```
 * @public
 */
export interface ISecurityOptions {
  /**
   * @summary The options of Auth. Without them, the group has no Auth.
   */
  readonly auth?: IAuthOptions<never>;
  /**
   * @summary The options of Crypto, or `false` to leave it out.
   */
  readonly crypto?: ICryptoOptions | false;
  /**
   * @summary The options of Consent, or `false` to leave it out.
   */
  readonly consent?: IConsentOptions | false;
  /**
   * @summary More members of the group, from the application (ARCHITECTURE §24.5, §26.3).
   * @description Each one is a subsystem definition. Its id must not be the id of a built-in member.
   */
  readonly features?: readonly ISubsystemDefinition[];
}
