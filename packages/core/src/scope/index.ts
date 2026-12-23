/**
 * @fileoverview
 * @summary The Scope module (ARCHITECTURE §11): scope boundaries and the send rule, the Page-scope route source (§11.2.1), and the Global-scope wire protocol (§11.4).
 * @author MathAid
 */

export { SCOPE, SCOPES, WIRE_PROTOCOL_VERSION } from './scope.const';
export { ScopeViolationError, WireProtocolError } from './scope.error';
export { assertSendAllowed, reaches, WireEnvelopeSchema, isRelation } from './scope.schema';
export type {
  IMemoryRouteSource,
  IRouteSource,
  IRouteWindow,
  IWireIssue,
  IWireParseFailure,
  IWireParser,
  IWireParseSuccess,
  IWireVersion,
  THostLocation,
  THostNavigation,
  TRelation,
  TScope,
  TWireEnvelope,
  TWireParseResult,
} from './scope.types';
export {
  createBrowserRouteSource,
  createMemoryRouteSource,
  decodeWire,
  encodeWire,
} from './scope.utils';
