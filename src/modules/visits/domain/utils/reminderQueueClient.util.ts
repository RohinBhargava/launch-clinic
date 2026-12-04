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
import { SERVICE_CALL_TIMEOUT_MS, withDeadline } from './deadline.util';

// The one route of the reminders worker this service calls (its
// `enqueueReminder`, see src/modules/reminders/api/contracts). Declared here
// rather than imported: reminders already depends on this module's client to
// read who to remind, and two modules cannot each depend on the other.
type RemindersSdkClient = {
  reminders: {
    enqueueReminder: (request: {
      body: {
        visitId: string;
        organizationId: string;
        resend?: boolean;
        idempotencyKey?: string;
      };
      headers: Record<string, string>;
    }) => Promise<
      | { code: 200; response: { visitId: string; queued: boolean } }
      | { code: 400 | 401 | 403 | 404 | 500; response: string }
    >;
  };
};

export interface ReminderQueueClient {
  /**
   * Hands one visit to the reminders worker. The job carries ids only, never
   * patient data. Answers false when that visit is already waiting.
   * `resend` sends it even if a reminder for the visit already went out.
   * `idempotencyKey` names the request: sending it again (a retry) answers
   * with the job the first one queued instead of queuing another.
   */
  enqueue(job: {
    visitId: string;
    organizationId: string;
    resend?: boolean;
    idempotencyKey?: string;
  }): Promise<boolean>;
}

export function createReminderQueueClient(options: {
  remindersUrl: string | undefined;
  hmacSecretKey: string;
  otel: OpenTelemetryCollector<Metrics>;
}): ReminderQueueClient {
  let sdk: Promise<RemindersSdkClient> | undefined;
  const client = () => {
    if (!options.remindersUrl)
      throw new Error('Set REMINDERS_URL to reach the reminders worker.');
    // Built on first use, and again after a failure (the other service may
    // simply not be up yet).
    sdk ??= withDeadline(
      universalSdk<RemindersSdkClient>({
        host: options.remindersUrl,
        registryOptions: { path: 'api/v1/openapi' }
      }),
      SERVICE_CALL_TIMEOUT_MS,
      'reminders SDK registry'
    ).catch((error: unknown) => {
      sdk = undefined;
      throw error;
    });
    return sdk;
  };
  return {
    async enqueue(job) {
      const reminders = await client();
      const response = await measureDependencyCall(
        options.otel,
        'reminders',
        'enqueueReminder',
        () =>
          withDeadline(reminders.reminders.enqueueReminder({
            body: job,
            headers: {
              ...outboundRequestHeaders(),
              ...generateHmacAuthHeaders({
                secretKey: options.hmacSecretKey,
                method: 'POST',
                path: '/reminders',
                body: job
              })
            }
          }), SERVICE_CALL_TIMEOUT_MS, 'reminders enqueueReminder')
      );
      if (response.code !== 200)
        throw new Error(`The reminders worker answered ${response.code}.`);
      return response.response.queued;
    }
  };
}
