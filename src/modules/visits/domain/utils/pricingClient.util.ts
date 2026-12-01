import {
  measureDependencyCall,
  outboundRequestHeaders,
  type Metrics
} from '@launch-clinic/monitoring';
import type { OpenTelemetryCollector } from '@forklaunch/core/http';
import { universalSdk } from '@forklaunch/universal-sdk';
import { SERVICE_CALL_TIMEOUT_MS, withDeadline } from './deadline.util';
import type { PricingSdkClient } from '@launch-clinic/pricing';
import pricingOpenApi from '@launch-clinic/pricing/openapi.json' with { type: 'json' };
import type { VisitType } from '../enum/visitType.enum';

export interface PriceEstimate {
  totalCents: number;
  lines: { label: string; cents: number }[];
}

export interface PricingClient {
  /** Prices a visit, as the signed-in user (their token is forwarded). */
  estimate(
    request: { visitType: VisitType; durationMinutes: number; insured: boolean },
    authorization: string
  ): Promise<PriceEstimate>;
}

type RawRegistry = Extract<
  Parameters<typeof universalSdk>[0]['registryOptions'],
  { raw: unknown }
>['raw'];

// True when a host can only be reached from inside the deployment's own
// private network: a bare service name (`pricing`, how containers and the
// platform's service mesh name each other), a name under a private suffix, or
// a private address. A public name, anything with a registrable domain, is
// never one of these.
export function isPrivateNetworkHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const [a, b] = host.split('.').map(Number);
    return (
      a === 10 ||
      a === 127 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254)
    );
  }
  if (host.includes(':')) return host === '::1' || /^f[cd]/.test(host);
  return (
    !host.includes('.') ||
    /\.(internal|local|localhost)$/.test(host)
  );
}

// Whether the generated client may use plain http for this address. https is
// always fine. Plain http is accepted only where the traffic cannot leave the
// private network (see isPrivateNetworkHost), which is how the platform's
// service mesh and local containers connect services; plain http to a public
// name is refused, with or without the development switch.
export function plaintextAllowedFor(
  pricingUrl: string,
  allowPlaintextDevelopment: boolean
): boolean {
  let url: URL;
  try {
    url = new URL(pricingUrl);
  } catch {
    return false;
  }
  if (url.protocol !== 'http:') return false;
  return allowPlaintextDevelopment || isPrivateNetworkHost(url.hostname);
}

// The pricing service is written in Rust. Its typed client is generated into
// src/modules/pricing/sdk/typescript, together with the API description the
// client is built from.
export function createPricingClient(options: {
  pricingUrl: string | undefined;
  // The generated client refuses plain http to anything but this machine.
  // Inside a deployment services reach each other over the private network,
  // by service name, and that is allowed here without a switch. This switch
  // (PRICING_ALLOW_PLAINTEXT_DEVELOPMENT) is only for a development setup
  // whose names do not look private; it never opens a public name.
  allowPlaintextDevelopment?: boolean;
  otel: OpenTelemetryCollector<Metrics>;
}): PricingClient {
  let sdk: Promise<PricingSdkClient> | undefined;
  const client = () => {
    if (!options.pricingUrl)
      throw new Error('Set PRICING_URL to reach the pricing service.');
    // Built on first use, and again after a failure (the other service may
    // simply not be up yet).
    sdk ??= universalSdk<PricingSdkClient>({
      host: options.pricingUrl,
      registryOptions: { raw: pricingOpenApi as unknown as RawRegistry },
      allowPlaintextDevelopment: plaintextAllowedFor(
        options.pricingUrl,
        options.allowPlaintextDevelopment === true
      )
    }).catch((error: unknown) => {
      sdk = undefined;
      throw error;
    });
    return sdk;
  };
  return {
    async estimate(request, authorization) {
      const pricing = await client();
      const response = await measureDependencyCall(
        options.otel,
        'pricing',
        'createEstimate',
        () =>
          withDeadline(
            pricing.estimates.createEstimate({
              body: request,
              headers: { ...outboundRequestHeaders(), authorization }
            }),
            SERVICE_CALL_TIMEOUT_MS,
            'pricing createEstimate'
          )
      );
      if (response.code !== 200)
        throw new Error(`The pricing service answered ${response.code}.`);
      return response.response;
    }
  };
}
