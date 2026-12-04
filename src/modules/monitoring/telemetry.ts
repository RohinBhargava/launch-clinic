import { randomUUID } from 'node:crypto';
import type { OpenTelemetryCollector } from '@forklaunch/core/http';
import {
  context,
  propagation,
  trace,
  type Attributes
} from '@opentelemetry/api';
import type { Metrics } from './metricsDefinitions';
import { pseudonymousAddress } from './addresses';
import { recordRef } from './recordRef';

export { pseudonymousAddress };

type Collector = OpenTelemetryCollector<Metrics>;

const CORRELATION_ATTRIBUTE = 'correlation.id';

/** The id of the request being handled, as the framework recorded it on the active span. */
export function currentCorrelationId(): string | undefined {
  const span = trace.getActiveSpan() as
    | (ReturnType<typeof trace.getActiveSpan> & {
        attributes?: Record<string, unknown>;
      })
    | undefined;
  const value = span?.attributes?.[CORRELATION_ATTRIBUTE];
  return value !== 'none' ? safeCorrelationId(value) : undefined;
}

/**
 * Headers every call to another service carries: the W3C trace context
 * (`traceparent`, `tracestate`), so the callee's spans join this trace, and the
 * request id (`x-correlation-id` and `x-request-id`), so both services' log
 * lines for one user action share an id.
 */
export function outboundRequestHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  propagation.inject(context.active(), headers);
  const correlationId = currentCorrelationId();
  if (correlationId) {
    headers['x-correlation-id'] = correlationId;
    headers['x-request-id'] = correlationId;
  }
  return headers;
}

/** Trace context and request id to store with a queued job. */
export type JobTraceContext = {
  traceparent?: string;
  tracestate?: string;
  correlationId?: string;
};

export function captureJobTraceContext(): JobTraceContext {
  const carrier: Record<string, string> = {};
  propagation.inject(context.active(), carrier);
  return {
    ...(carrier.traceparent ? { traceparent: carrier.traceparent } : {}),
    ...(carrier.tracestate ? { tracestate: carrier.tracestate } : {}),
    ...(currentCorrelationId() ? { correlationId: currentCorrelationId() } : {})
  };
}

/**
 * Runs a job handler inside a span that continues the trace of the request
 * that queued it, with the request id on the span (and so on every log line
 * written while the job runs).
 */
export async function runJobInTraceContext<T>(
  queue: string,
  jobId: string,
  traceContext: JobTraceContext | null | undefined,
  fn: () => Promise<T>
): Promise<T> {
  const carrier: Record<string, string> = {};
  if (traceContext?.traceparent) carrier.traceparent = traceContext.traceparent;
  if (traceContext?.tracestate) carrier.tracestate = traceContext.tracestate;
  const parent = propagation.extract(context.active(), carrier);
  const tracer = trace.getTracer('launch-clinic-workers');
  return tracer.startActiveSpan(
    `job ${queue}`,
    {
      attributes: {
        'job.queue': queue,
        'job.id': jobId,
        ...(safeCorrelationId(traceContext?.correlationId)
          ? {
              [CORRELATION_ATTRIBUTE]: safeCorrelationId(
                traceContext?.correlationId
              ) as string
            }
          : {})
      }
    },
    parent,
    async (span) => {
      try {
        return await fn();
      } catch (error) {
        span.recordException(redactedException(error));
        throw error;
      } finally {
        span.end();
      }
    }
  );
}

/**
 * Times a call to another service or vendor and records its duration and
 * outcome, so a slow or failing dependency shows up in the metrics.
 */
/** How long a call to another service or provider may take by default. */
export const DEFAULT_DEPENDENCY_TIMEOUT_MS = 20_000;

/** A dependency did not answer within its deadline. */
export class DependencyTimeoutError extends Error {
  constructor(dependency: string, operation: string, timeoutMs: number) {
    super(`${dependency} ${operation} did not answer within ${timeoutMs} ms`);
    this.name = 'DependencyTimeoutError';
  }
}

/**
 * Calls a dependency, timing it and counting its failures. The call has a
 * deadline (20 s unless the caller gives one): a dependency that does not
 * answer in time fails the call instead of holding the request.
 */
export async function measureDependencyCall<T>(
  otel: Collector,
  dependency: string,
  operation: string,
  fn: () => Promise<T>,
  timeoutMs: number = DEFAULT_DEPENDENCY_TIMEOUT_MS
): Promise<T> {
  const started = performance.now();
  let outcome = 'success';
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      fn(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new DependencyTimeoutError(dependency, operation, timeoutMs)
            ),
          timeoutMs
        );
      })
    ]);
  } catch (error) {
    outcome = 'error';
    otel
      .getMetric('dependency_call_errors_total')
      .add(1, { dependency, operation });
    throw error;
  } finally {
    clearTimeout(timer);
    otel
      .getMetric('dependency_call_duration_ms')
      .record(performance.now() - started, { dependency, operation, outcome });
  }
}

/** Counts a domain event (a visit booked, a checkout paid, a reminder sent). */
export function recordBusinessEvent(
  otel: Collector,
  event: string,
  attributes: Attributes = {}
): void {
  otel.getMetric('business_events_total').add(1, { event, ...attributes });
}

export type SecurityEventSeverity = 'low' | 'medium' | 'high';

/**
 * Logs a security event as a named, structured record and counts it, so it
 * can be searched in the logs and alerted on from the metrics. Attributes
 * must already be safe to log (hashed or de-identified).
 */
export function recordSecurityEvent(
  otel: Collector,
  eventType: string,
  severity: SecurityEventSeverity,
  attributes: Record<string, string | number | boolean | undefined> = {}
): void {
  const { 'client.address': clientAddress, ...rest } = attributes;
  const safe = Object.fromEntries(
    Object.entries({
      ...rest,
      ...(typeof clientAddress === 'string'
        ? pseudonymousAddress(clientAddress)
        : {})
    })
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [
        key,
        typeof value === 'string' ? redactSensitiveText(value) : value
      ])
  ) as Attributes;
  otel
    .getMetric('security_events_total')
    .add(1, { event_type: eventType, severity });
  otel.warn(`security_event ${eventType}`, {
    'event.name': eventType,
    'security.severity': severity,
    ...safe
  });
}

/**
 * Reports an error that nothing else handled: one redacted log line (type,
 * message, stack and context), the exception recorded on the active span (or
 * on a span of its own) so it reaches the trace backend's error view, and the
 * errors_reported_total counter the error alerts watch.
 */
export function reportError(
  otel: Collector,
  message: string,
  error: unknown,
  context: Record<string, string | number | boolean | undefined> = {}
): void {
  const fields = safeErrorFields(error);
  otel.error(message, { ...context, ...fields });
  const exception = redactedException(error);
  const active = trace.getActiveSpan();
  if (active) {
    active.recordException(exception);
  } else {
    const span = trace.getTracer('launch-clinic-errors').startSpan(message);
    span.recordException(exception);
    span.end();
  }
  otel.getMetric('errors_reported_total').add(1, {
    'error.type': String(fields['error.type'] ?? 'Error')
  });
}

/** Records how long a job took and how it ended. */
export function recordJobOutcome(
  otel: Collector,
  queue: string,
  outcome: 'succeeded' | 'failed' | 'dead_lettered',
  durationMs: number
): void {
  otel.getMetric('worker_jobs_total').add(1, { queue, outcome });
  otel
    .getMetric('worker_job_duration_ms')
    .record(durationMs, { queue, outcome });
}

/**
 * Exponential backoff with full jitter: a random delay between zero and
 * `baseMs * 2^attempt`, capped at `capMs`.
 */
export function jitteredBackoffMs(
  attempt: number,
  baseMs: number,
  capMs: number
): number {
  const ceiling = Math.min(capMs, baseMs * 2 ** Math.max(0, attempt));
  return Math.floor(Math.random() * ceiling);
}

/**
 * A worker's poll that keeps failing is retried with growing, jittered
 * delays, and only so many times in a row: after this many consecutive
 * failures the worker gives up (its process exits and is restarted), rather
 * than hammering a dependency that is down.
 */
export const MAX_CONSECUTIVE_POLL_FAILURES = 30;

/** The wait before the next poll after `consecutiveFailures` failed ones. */
export function pollRetryDelayMs(
  consecutiveFailures: number,
  intervalMs: number
): number {
  return intervalMs + jitteredBackoffMs(consecutiveFailures, 1_000, 60_000);
}

const REDACTIONS: Array<[RegExp, string]> = [
  // Authorization headers and bearer tokens
  [/\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, '$1 [redacted]'],
  // JSON web tokens
  [
    /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}/g,
    '[redacted-jwt]'
  ],
  // key=value / "key": "value" pairs for secrets and credentials
  [
    /((?:password|passwd|secret|token|api[_-]?key|authorization|cookie|session)["']?\s*[:=]\s*["']?)[^"'\s,;&}]+/gi,
    '$1[redacted]'
  ],
  // Email addresses
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[redacted-email]'],
  // Phone numbers in E.164 form
  [/\+[1-9]\d{7,14}\b/g, '[redacted-phone]']
];

/**
 * Strips credentials and personal identifiers from free text before it is
 * logged: error messages and stacks can quote request data.
 */
export function redactSensitiveText(text: string): string {
  return REDACTIONS.reduce(
    (current, [pattern, replacement]) => current.replace(pattern, replacement),
    text
  );
}

/** The parts of an error that are safe to log: name, redacted message and stack, code. */
/**
 * What a span records of an exception: its type, and its message and stack
 * with personal data and secrets redacted (the original can echo a request).
 */
export function redactedException(error: unknown): {
  name: string;
  message: string;
  stack?: string;
} {
  const fields = safeErrorFields(error);
  return {
    name: String(fields['error.type'] ?? 'Error'),
    message: String(fields['error.message'] ?? ''),
    ...(fields['error.stack'] ? { stack: String(fields['error.stack']) } : {})
  };
}

export function safeErrorFields(
  error: unknown
): Record<string, string | number | undefined> {
  if (!(error instanceof Error)) {
    return { 'error.message': redactSensitiveText(String(error)) };
  }
  const { code, status, statusCode } = error as Error & {
    code?: unknown;
    status?: unknown;
    statusCode?: unknown;
  };
  return {
    'error.type': error.name,
    'error.message': redactSensitiveText(error.message),
    'error.stack': error.stack ? redactSensitiveText(error.stack) : undefined,
    'error.code':
      typeof code === 'string' || typeof code === 'number' ? code : undefined,
    'http.response.status_code':
      typeof status === 'number'
        ? status
        : typeof statusCode === 'number'
          ? statusCode
          : undefined
  };
}

/**
 * The log level a service runs at: OTEL_LEVEL, but never debug or trace in
 * production, where those levels would write request data to the logs.
 */
export function effectiveLogLevel(
  level: string | undefined,
  nodeEnv: string | undefined = process.env.NODE_ENV
): string {
  const requested = (level || 'info').toLowerCase();
  return nodeEnv === 'production' &&
    (requested === 'debug' || requested === 'trace')
    ? 'info'
    : requested;
}

const LOG_LEVELS = new Set(['info', 'warn', 'error', 'debug', 'trace']);
const isPlainRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  !(value instanceof Error) &&
  Object.getPrototypeOf(value) === Object.prototype;

/**
 * The service logger every module resolves from DI, bound to the request (or
 * job) being handled: each log line gets `correlation.id`, and the trace and
 * span ids, of the active request, whatever code path writes it.
 */
export function withRequestContext<T extends object>(collector: T): T {
  return new Proxy(collector, {
    get(target, property, receiver) {
      const value = Reflect.get(target, property, receiver);
      if (typeof property !== 'string' || !LOG_LEVELS.has(property)) {
        return typeof value === 'function' ? value.bind(target) : value;
      }
      return (message: unknown, ...args: unknown[]) => {
        const context = requestLogContext();
        const safeMessage =
          typeof message === 'string' ? redactSensitiveText(message) : message;
        const safeArgs = args.map((arg) =>
          isPlainRecord(arg) ? safeLogFields(arg) : arg
        );
        if (Object.keys(context).length === 0) {
          return (value as (...a: unknown[]) => unknown).call(
            target,
            safeMessage,
            ...safeArgs
          );
        }
        const last = safeArgs[safeArgs.length - 1];
        const withContext = isPlainRecord(last)
          ? [...safeArgs.slice(0, -1), { ...context, ...last }]
          : [...safeArgs, context];
        return (value as (...a: unknown[]) => unknown).call(
          target,
          safeMessage,
          ...withContext
        );
      };
    }
  });
}

/**
 * Log fields that name a person's or a customer's record by its raw id. The
 * logger writes each as `<name>Ref`, a keyed pseudonym (recordRef): lines
 * about one record still group together, but the id itself never reaches the
 * log store. Tenant, job and trace ids are not personal and stay as they are.
 */
const RECORD_ID_FIELD =
  /^(order|cart|payment|customer|patient|visit|user|account|member|claim|encounter|denial|event|variant|reminder|subject|actor|record|existingPendingOrder|cancelledOrder|session|sandbox|charge|insurance|remittance|invitation)(Id|_id)$/i;

/**
 * What the service logger writes for a line's fields: raw record ids become
 * keyed pseudonyms, and free text is stripped of credentials, emails and
 * phone numbers (see redactSensitiveText).
 */
export function safeLogFields(
  fields: Record<string, unknown>,
  key: string = process.env.HMAC_SECRET_KEY ?? ''
): Record<string, unknown> {
  const safe: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(fields)) {
    const match = RECORD_ID_FIELD.exec(name);
    if (match && (typeof value === 'string' || typeof value === 'number')) {
      safe[`${match[1]}Ref`] = recordRef(String(value), key);
    } else if (typeof value === 'string') {
      safe[name] = redactSensitiveText(value);
    } else {
      safe[name] = value;
    }
  }
  return safe;
}

/** The request or job identifiers a log line should carry right now. */
export function requestLogContext(): Record<string, string> {
  const context: Record<string, string> = {};
  const correlationId = currentCorrelationId();
  if (correlationId) context[CORRELATION_ATTRIBUTE] = correlationId;
  const spanContext = trace.getActiveSpan()?.spanContext();
  if (spanContext && trace.isSpanContextValid(spanContext)) {
    context.trace_id = spanContext.traceId;
    context.span_id = spanContext.spanId;
  }
  return context;
}

const CORRELATION_ID_SHAPE = /^[A-Za-z0-9][A-Za-z0-9._-]{3,63}$/;

/**
 * A caller-supplied request id is recorded on spans and logs only when it
 * looks like an id (4–64 characters of letters, digits, `.`, `_`, `-`), so a
 * client cannot put a credential or a personal value into the trace by
 * sending it as `x-correlation-id`.
 */
export function safeCorrelationId(value: unknown): string | undefined {
  return typeof value === 'string' && CORRELATION_ID_SHAPE.test(value)
    ? value
    : undefined;
}

/**
 * A span-safe name for a request path: segments that carry values (tokens,
 * ids, emails, anything with digits or longer than 24 characters) become
 * `:param`, so `/reset-password/<token>` is recorded as `reset-password/:param`.
 */
export function routeLabel(path: string): string {
  return path
    .split('/')
    .filter(Boolean)
    .map((segment) =>
      segment.length > 24 || /[0-9@=%.]/.test(segment) ? ':param' : segment
    )
    .join('/');
}

type CorrelationRequest = {
  headers: Record<string, string | string[] | undefined>;
  context?: {
    correlationId?: string;
    span?: { setAttribute: (key: string, value: string) => unknown };
  };
};
type CorrelationResponse = {
  setHeader: (name: string, value: string) => unknown;
};

/**
 * Keeps a caller-supplied `x-correlation-id` out of spans, logs and the
 * response unless it looks like an id. The framework copies the header onto
 * the request context, the response and the request span before any app
 * middleware runs; this replaces a value that fails `safeCorrelationId` with
 * a fresh random id everywhere it was copied, before the span is exported.
 * Every service mounts it right after creating the app.
 */
export function correlationIdGuard() {
  return (
    req: CorrelationRequest,
    res: CorrelationResponse,
    next: () => void
  ): void => {
    const supplied = req.context?.correlationId ?? req.headers['x-correlation-id'];
    if (supplied !== undefined && safeCorrelationId(supplied) === undefined) {
      const replacement = randomUUID();
      req.headers['x-correlation-id'] = replacement;
      if (req.context) {
        req.context.correlationId = replacement;
        req.context.span?.setAttribute(CORRELATION_ATTRIBUTE, replacement);
      }
      res.setHeader('x-correlation-id', replacement);
    }
    next();
  };
}
