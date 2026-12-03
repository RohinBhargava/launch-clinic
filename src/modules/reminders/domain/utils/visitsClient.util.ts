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
import { SERVICE_CALL_TIMEOUT_MS, withDeadline } from './deadline.util';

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
  /** The patient agreed to reminders by email / by text. */
  emailConsent: boolean;
  smsConsent: boolean;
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
    sdk ??= withDeadline(
      universalSdk<VisitsSdkClient>({
        host: options.visitsUrl,
        registryOptions: { path: 'api/v1/openapi' }
      }),
      SERVICE_CALL_TIMEOUT_MS,
      'visits SDK registry'
    ).catch((error: unknown) => {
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
          withDeadline(visits.internal.getReminderContact({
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
          }), SERVICE_CALL_TIMEOUT_MS, 'visits getReminderContact')
      );
      if (response.code === 404) return undefined;
      if (response.code !== 200)
        throw new Error(`The visits service answered ${response.code}.`);
      const contact = response.response as Partial<ReminderContact> &
        Omit<ReminderContact, 'emailConsent' | 'smsConsent'>;
      // A visits release from before consent was recorded sends neither
      // field; only an explicit false withholds a channel.
      return {
        ...contact,
        emailConsent: contact.emailConsent !== false,
        smsConsent: contact.smsConsent !== false
      };
    },
    async markReminderSent({ visitId, organizationId }) {
      const visits = await client();
      const body = { organizationId };
      const response = await measureDependencyCall(
        options.otel,
        'visits',
        'markReminderSent',
        () =>
          withDeadline(visits.internal.markReminderSent({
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
          }), SERVICE_CALL_TIMEOUT_MS, 'visits markReminderSent')
      );
      if (response.code !== 200)
        throw new Error(`The visits service answered ${response.code}.`);
    }
  };
}
