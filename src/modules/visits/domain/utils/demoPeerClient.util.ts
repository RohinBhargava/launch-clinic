import {
  generateHmacAuthHeaders,
  type OpenTelemetryCollector
} from '@forklaunch/core/http';
import {
  measureDependencyCall,
  outboundRequestHeaders,
  type Metrics
} from '@launch-clinic/monitoring';

// Calls another service's demo seed route (POST /internal/demo/seed) with the
// key services use between themselves. No demo password is ever sent: each
// service reads its own settings.
export interface DemoPeerClient {
  seed(
    service: 'iam' | 'ecommerce' | 'cac',
    body: { restore: boolean }
  ): Promise<Record<string, unknown>>;
  has(service: 'iam' | 'ecommerce' | 'cac'): boolean;
}

const SEED_PATH = '/internal/demo/seed';
// A sleeping service has to wake and open its database first.
const TIMEOUT_MS = 25_000;

export function createDemoPeerClient(options: {
  urls: Record<'iam' | 'ecommerce' | 'cac', string | undefined>;
  hmacSecretKey: string;
  otel: OpenTelemetryCollector<Metrics>;
}): DemoPeerClient {
  return {
    has: (service) => Boolean(options.urls[service]),
    async seed(service, body) {
      const base = options.urls[service];
      if (!base)
        throw new Error(`No address is configured for the ${service} service.`);
      const response = await measureDependencyCall(
        options.otel,
        service,
        'demoSeed',
        () =>
          fetch(`${base.replace(/\/+$/, '')}${SEED_PATH}`, {
        method: 'POST',
        headers: {
          ...outboundRequestHeaders(),
          'content-type': 'application/json',
          ...generateHmacAuthHeaders({
            secretKey: options.hmacSecretKey,
            method: 'POST',
            path: SEED_PATH,
            body
          })
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS)
          })
      );
      const text = await response.text();
      if (!response.ok)
        throw new Error(
          `${service} answered ${response.status}: ${text.slice(0, 200)}`
        );
      return text ? (JSON.parse(text) as Record<string, unknown>) : {};
    }
  };
}
