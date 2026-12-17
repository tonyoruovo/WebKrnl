/**
 * @fileoverview
 * @summary Scopes and the send rule.
 * @description
 * Implements docs/ARCHITECTURE.md §11.1 and §11.2 (amendment A1):
 *
 * - A **broadcast** is limited to its sender's scope. It reaches every
 *   subscriber inside that scope's boundary, whatever the subscriber's own
 *   scope ("receive from any").
 * - A **1-to-1 request** may target any reachable subsystem, and its **reply**
 *   always returns to the requester.
 *
 * ```text
 *   scope     reaches receivers at
 *   page      same-page
 *   tab       same-page, same-tab
 *   window    same-page, same-tab, same-site
 *   global    everything, including remote (through the server)
 *   ```
 *
 * @example
 * Checking whether a broadcast reaches another tab
 * ```ts
 * import { reaches } from '@webkrnl/core';
 *
 * reaches('tab', 'same-site');    // false: a tab broadcast stays in its tab
 * reaches('window', 'same-site'); // true
 * ```
 *
 * @example
 * Enforcing the send rule in a router or transport
 * ```ts
 * import { assertSendAllowed } from '@webkrnl/core';
 *
 * assertSendAllowed({ sender: 'ui', senderScope: 'page', packetScope: 'page', target: null }); // ok
 * ```
 *
 * @throws {ScopeViolationError} From {@linkcode assertSendAllowed} for a broadcast outside its sender's scope.
 * @author MathAid
 */
