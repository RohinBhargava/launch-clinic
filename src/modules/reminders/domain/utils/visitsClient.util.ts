import {
  generateHmacAuthHeaders,
  type OpenTelemetryCollector
} from '@forklaunch/core/http';
import {
  measureDependencyCall,
  outboundRequestHeaders,
  type Metrics
} from '@launch-clinic/monitoring';
import { universalSdk } from '@forklaunch/universal-sdk';
import type { VisitsSdkClient } from '@launch-clinic/visits';

// Who to remind about a visit, when it is and at which clinic. Nothing about
// why: the visits service never hands the reason or a note to this worker.
export interface ReminderContact {
  visitId: string;
  status: string;
  alreadySent: boolean;
  firstName: string;
  email: string;
  phone: string;
  scheduledAt: string;
  clinicName: string;
  timezone: string;
}

export interface VisitsClient {
  /** Undefined when the visit no longer exists in that clinic. */
  getReminderContact(job: {
    visitId: string;
    organizationId: string;
  }): Promise<ReminderContact | undefined>;
  markReminderSent(job: {
    visitId: string;
    organizationId: string;
  }): Promise<void>;
}

export function createVisitsClient(options: {
  visitsUrl: string | undefined;
  hmacSecretKey: string;
  otel: OpenTelemetryCollector<Metrics>;
}): VisitsClient {
  let sdk: Promise<VisitsSdkClient> | undefined;
  const client = () => {
    if (!options.visitsUrl)
      throw new Error('Set VISITS_URL to reach the visits service.');
    // Built on first use, and again after a failure (the other service may
    // simply not be up yet).
    sdk ??= universalSdk<VisitsSdkClient>({
      host: options.visitsUrl,
      registryOptions: { path: 'api/v1/openapi' }
    }).catch((error: unknown) => {
      sdk = undefined;
      throw error;
    });
    return sdk;
  };
  return {
    async getReminderContact({ visitId, organizationId }) {
      const visits = await client();
      const response = await measureDependencyCall(
        options.otel,
        'visits',
        'getReminderContact',
        () =>
          visits.internal.getReminderContact({
            params: { id: visitId },
            query: { organizationId },
            headers: {
              ...outboundRequestHeaders(),
              ...generateHmacAuthHeaders({
                secretKey: options.hmacSecretKey,
                method: 'GET',
                path: `/internal/visits/${visitId}/reminder-contact`
              })
            }
          })
      );
      if (response.code === 404) return undefined;
      if (response.code !== 200)
        throw new Error(`The visits service answered ${response.code}.`);
      return response.response;
    },
    async markReminderSent({ visitId, organizationId }) {
      const visits = await client();
      const body = { organizationId };
      const response = await measureDependencyCall(
        options.otel,
        'visits',
        'markReminderSent',
        () =>
          visits.internal.markReminderSent({
            params: { id: visitId },
            body,
            headers: {
              ...outboundRequestHeaders(),
              ...generateHmacAuthHeaders({
                secretKey: options.hmacSecretKey,
                method: 'POST',
                path: `/internal/visits/${visitId}/reminder-sent`,
                body
              })
            }
          })
      );
      if (response.code !== 200)
        throw new Error(`The visits service answered ${response.code}.`);
    }
  };
}
