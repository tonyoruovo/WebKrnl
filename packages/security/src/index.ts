/**
 * @fileoverview
 * @summary `@webkrnl/security`: the Security group of WebKrnl, with Auth, Crypto and Consent as members.
 * @description
 * One unit, `security`, with three members (ARCHITECTURE §26.3). Each member
 * is a module of this package, and the root exports all of them:
 *
 * ```text
 *   createSecurity            the group, with the options of each member
 *   auth/    §19.2            createAuth: the session, the tokens, refresh, permissions, elevation
 *   crypto/  §18.1            createCrypto: keys, encryption, signing, the key store
 *   consent/ §13              createConsent: the grants of the user
 *   @webkrnl/security/crypto-worker   the worker entry of the processor of Crypto
 *   ```
 *
 * @example
 * The group in a kernel
 * ```ts
 * import { Kernel } from '@webkrnl/core';
 * import { createSecurity } from '@webkrnl/security';
 *
 * const kernel = new Kernel([createSecurity()]);
 * await kernel.start();
 * ```
 *
 * @author MathAid
 */

export * from './auth';
export * from './crypto';
export * from './consent';
export { SECURITY_ID } from './security.const';
export type { ISecurityOptions } from './security.types';
export { createSecurity } from './security';
