import { universalSdk } from '@forklaunch/universal-sdk';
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

// The pricing service is written in Rust. Its typed client is generated into
// src/modules/pricing/sdk/typescript, together with the API description the
// client is built from.
export function createPricingClient(options: {
  pricingUrl: string | undefined;
  // The client refuses plain http to anything but this machine. Local
  // containers reach each other by name over plain http, so Compose turns
  // this on (PRICING_ALLOW_PLAINTEXT_DEVELOPMENT); a deployment leaves it off.
  allowPlaintextDevelopment?: boolean;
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
      allowPlaintextDevelopment: options.allowPlaintextDevelopment === true
    }).catch((error: unknown) => {
      sdk = undefined;
      throw error;
    });
    return sdk;
  };
  return {
    async estimate(request, authorization) {
      const pricing = await client();
      const response = await pricing.estimates.createEstimate({
        body: request,
        headers: { authorization }
      });
      if (response.code !== 200)
        throw new Error(`The pricing service answered ${response.code}.`);
      return response.response;
    }
  };
}
