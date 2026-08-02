export { IntrospectGate } from './introspectGate.js';
export {
  registerAuth,
  __resetIntrospectGateForTests,
  type AuthPrincipal,
  type SatelliteAuthConfig,
} from './auth.js';
export { registerCorrelation } from './correlation.js';
export { parseAllowedOrigins, registerBrowserCors } from './cors.js';
export { MetricsRegistry, type MetricsSnapshot } from './metrics.js';
export { createLogger } from './logger.js';
export {
  createSatelliteApp,
  type SatelliteConfig,
  type CreateSatelliteAppOptions,
} from './createApp.js';
export {
  registerErasureRoute,
  type ErasureResult,
  type ErasureContext,
  type RegisterErasureRouteOptions,
} from './erasure.js';
