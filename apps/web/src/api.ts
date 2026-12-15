import { auth } from './auth';
import { services, type ServiceName } from './config';
import { noteFailure } from './failures';

/* The one place the app talks to its services. It attaches the sign-in token
   and turns every failure into a sentence a person can read. */

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export const messageOf = (error: unknown) =>
  error instanceof Error && error.message ? error.message : 'Something went wrong. Try again.';

// ---- token -----------------------------------------------------------------
// IAM tokens last 15 minutes. Keep one in memory (never in storage) and get a
// new one shortly before it runs out, or when the active clinic changes.
let authGeneration = 0;
let cached: { token: string; expiresAt: number } | null = null;
let pending: Promise<string> | null = null;

function expiryOf(token: string) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const exp = (JSON.parse(atob(part)) as { exp?: number }).exp;
    if (typeof exp === 'number') return exp * 1000;
  } catch (error) {
    noteFailure('session token expiry unreadable; refreshing in 10 minutes', error);
  }
  return Date.now() + 10 * 60 * 1000;
}

function requireCurrentSignIn(generation: number) {
  if (generation !== authGeneration) throw new ApiError(409, 'Your sign-in or active clinic changed. Try again.');
}

export function forgetToken() {
  authGeneration++;
  cached = null;
  pending = null;
}

export async function getToken(fresh = false): Promise<string> {
  if (!fresh && cached && cached.expiresAt - Date.now() > 60_000) return cached.token;
  if (!fresh && pending) return pending;
  const generation = authGeneration;
  const request = (async () => {
    let result;
    try {
      result = await auth.token();
    } catch (error) {
      noteFailure('sign-in service', error);
      throw new ApiError(0, 'We can’t reach the sign-in service. Check that it is running, then try again.');
    }
    requireCurrentSignIn(generation);
    const token = result.data?.token;
    if (result.error || !token) throw new ApiError(401, 'Your sign-in ran out. Sign in again.');
    cached = { token, expiresAt: expiryOf(token) };
    return token;
  })();
  pending = request;
  try {
    return await request;
  } finally {
    if (pending === request) pending = null;
  }
}

// ---- requests --------------------------------------------------------------
type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  /** Send exactly once: no second try after a 401. For calls that must never repeat. */
  once?: boolean;
  /** How long to wait for the service before giving up (default 60 s). */
  timeoutMs?: number;
  headers?: Record<string, string>;
};

const DEFAULT_TIMEOUT_MS = 60_000;

/** A JSON object body, or undefined for plain text and anything malformed. */
function parseJsonObject(text: string): { message?: unknown; error?: unknown } | undefined {
  if (!text.startsWith('{')) return undefined;
  try {
    return JSON.parse(text) as { message?: unknown; error?: unknown };
  } catch (error) {
    noteFailure('error body is not valid JSON; showing it as text', error);
    return undefined;
  }
}

function readable(status: number, text: string, service: string) {
  let detail = text.trim();
  const parsed = parseJsonObject(detail);
  if (parsed) {
    const inner = parsed.message ?? parsed.error;
    if (typeof inner === 'string') detail = inner;
  }
  const plain = detail.length > 0 && detail.length <= 240 && !detail.startsWith('<') && !detail.startsWith('{');
  if (status === 401) return `The ${service} service did not accept your sign-in. Try signing in again.`;
  if (plain) return detail;
  if (status === 400) return 'Something in that request was not right. Check what you entered and try again.';
  if (status === 403) return 'Your role in this clinic does not allow that.';
  if (status === 404) return 'We could not find that.';
  if (status === 409) return 'That no longer fits the current state. Refresh and try again.';
  if (status === 429) return 'Too many requests. Wait a moment and try again.';
  if (status === 502 || status === 503) return `The ${service} service could not finish that. Try again in a moment.`;
  return `The ${service} service had a problem (${status}). Try again.`;
}

export async function request<T>(service: ServiceName, path: string, options: Options = {}): Promise<T> {
  const { name, url } = services[service];
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(options.query ?? {})) if (value !== undefined) search.set(key, String(value));
  const target = `${url}${path}${search.size ? `?${search}` : ''}`;
  const generation = authGeneration;
  const send = async (token: string) => {
    requireCurrentSignIn(generation);
    try {
      return await fetch(target, {
        method: options.method ?? 'GET',
        headers: {
          authorization: `Bearer ${token}`,
          ...(options.body !== undefined ? { 'content-type': 'application/json' } : {}),
          ...options.headers,
        },
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'TimeoutError') {
        throw new ApiError(0, `The ${name} service took too long to answer. Try again in a moment.`);
      }
      throw new ApiError(0, `We can’t reach the ${name} service. Check that it is running, then try again.`);
    }
  };
  let response = await send(await getToken());
  if (response.status === 401 && !options.once) {
    requireCurrentSignIn(generation);
    response = await send(await getToken(true));
  }
  const text = await response.text();
  if (!response.ok) throw new ApiError(response.status, readable(response.status, text, name));
  if (!text) return undefined as T;
  const contentType = response.headers.get('content-type') ?? '';
  return (contentType.includes('json') ? JSON.parse(text) : text) as T;
}

// ---- visits service (shapes copied from src/modules/visits/domain/schemas) ---
export type VisitStatus = 'scheduled' | 'completed' | 'cancelled';
export type VisitType = 'new-patient' | 'follow-up' | 'telehealth' | 'procedure';
export type VisitSummary = {
  id: string;
  patientId: string;
  patientName: string;
  scheduledAt: string;
  visitType: VisitType;
  durationMinutes: number;
  status: VisitStatus;
  estimateCents?: number;
  reminderSentAt?: string;
};
// Viewers get the minimum: no reason, note, summary or codes.
export type Visit = VisitSummary & {
  reason?: string;
  clinicianNote?: string;
  codes: VisitCode[];
  summary?: string;
  /** pending while the summary is being written; failed when it could not be. */
  summaryStatus?: 'pending' | 'ready' | 'failed';
};
export type VisitCode = {
  code: string;
  kind: 'diagnosis' | 'procedure';
  /** ICD-10-CM for a diagnosis; for a procedure "mock" (the sample set, not CPT), HCPCS or CPT. */
  codeSet: string;
  status: 'valid' | 'invalid';
  description?: string;
  reason?: string;
  units?: number;
};
export type CompleteVisit = {
  clinicianNote: string;
  /** Leave both lists out and codes written in the note are used instead. */
  diagnosisCodes?: string[];
  procedures?: { code: string; units?: number }[];
};
export type ClaimFinding = { category: string; carcCode: string; message: string; chargeLine?: number; code?: string };
export type ClaimCheck = {
  visitId: string;
  clean: boolean;
  claimStatus: string;
  codeSet: string;
  findings: ClaimFinding[];
  checkedAt: string;
};
export type VisitEstimate = { visitId: string; estimateCents: number; lines: { label: string; cents: number }[] };
// The reminder is queued; the reminders worker sends it on the channels the
// patient agreed to.
export type VisitReminder = { visitId: string; queued: boolean; channels: { email: boolean; sms: boolean } };
// Demo sandboxes only: the reminder emailed to an address the visitor typed.
// `remaining` is how many more this sandbox may send.
export type OwnInboxReminder = { visitId: string; sent: boolean; remaining: number };
export type PatientSummary = { id: string; name: string; birthYear: string; phoneMasked: string };
export type Patient = {
  id: string;
  name: string;
  // Left out for viewers (minimum necessary).
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  notes?: string;
  emailReminders?: boolean;
  smsReminders?: boolean;
  remindersConsentAt?: string;
  remindersConsentSource?: string;
  createdAt: string;
};
export type NewPatient = {
  name: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  notes?: string;
  emailReminders?: boolean;
  smsReminders?: boolean;
};
export type NewVisit = {
  patientId: string;
  scheduledAt: string;
  visitType: VisitType;
  durationMinutes: number;
  reason: string;
};
export type Clinic = { name: string; timezone: string; configured: boolean };

export const visitsApi = {
  listPatients: () => request<PatientSummary[]>('visits', '/patients'),
  /** The full record. The visits service records every call as a reveal. The id travels in the body, never in the URL. */
  revealPatient: (id: string) => request<Patient>('visits', '/patients/record', { method: 'POST', body: { id } }),
  // The key makes a retried submit return the patient the first one registered.
  createPatient: (body: NewPatient, idempotencyKey: string) =>
    request<Patient>('visits', '/patients', { method: 'POST', body, headers: { 'idempotency-key': idempotencyKey } }),
  listVisits: (query: { status?: VisitStatus; from?: string; to?: string } = {}) =>
    request<VisitSummary[]>('visits', '/visits', { query }),
  // The patient goes in the body, not the address, so it stays out of logs.
  listPatientVisits: (patientId: string) =>
    request<VisitSummary[]>('visits', '/visits/for-patient', { method: 'POST', body: { patientId } }),
  getVisit: (id: string) => request<Visit>('visits', `/visits/${id}`),
  // The key makes a retried submit return the visit the first one booked.
  createVisit: (body: NewVisit, idempotencyKey: string) =>
    request<Visit>('visits', '/visits', { method: 'POST', body, headers: { 'idempotency-key': idempotencyKey } }),
  cancelVisit: (id: string) => request<Visit>('visits', `/visits/${id}/cancel`, { method: 'POST' }),
  remindVisit: (id: string) => request<VisitReminder>('visits', `/visits/${id}/remind`, { method: 'POST' }),
  // The address goes in the body, never the URL, and the service does not keep it.
  remindVisitToMe: (id: string, email: string) =>
    request<OwnInboxReminder>('visits', `/visits/${id}/remind/own-email`, { method: 'POST', body: { email } }),
  completeVisit: (id: string, body: CompleteVisit) =>
    request<Visit>('visits', `/visits/${id}/complete`, { method: 'POST', body }),
  /** Checks a completed visit's codes the way a payer would. Nothing is submitted. */
  checkClaim: (id: string) => request<ClaimCheck>('visits', `/visits/${id}/claim-check`, { method: 'POST' }),
  estimateVisit: (id: string, insured: boolean) =>
    request<VisitEstimate>('visits', `/visits/${id}/estimate`, { method: 'POST', body: { insured } }),
  summarizeVisit: (id: string) => request<Visit>('visits', `/visits/${id}/summary`, { method: 'POST' }),
  getClinic: () => request<Clinic>('visits', '/clinic'),
  setClinic: (body: { name: string; timezone: string }) => request<Clinic>('visits', '/clinic', { method: 'PUT', body }),
};

// ---- assistant (shapes from src/modules/assistant/api/controllers/agent.controller.ts)
export type AgentTool = {
  name: string;
  title?: string;
  description: string;
  requiresApproval: boolean;
  available: boolean;
  unavailableReason: string | null;
};
export type Approval = {
  type: string;
  id: string;
  name: string;
  arguments: unknown;
  annotations: Record<string, unknown>;
  continuation: string;
};
export type TaskResult = {
  answer: string | null;
  model: string;
  toolCalls: { id: string; name: string; ok: boolean }[];
  approval?: Approval;
  memory?: string;
};

export const assistantApi = {
  tools: () => request<{ agent: string; model: string | null; tools: AgentTool[] }>('assistant', '/api/v1/agent/tools'),
  history: (memory: string) => request<{ messages: { role: 'user' | 'assistant'; content: string }[] }>(
    'assistant', '/api/v1/agent/history', { method: 'POST', body: { memory } }
  ),
  ask: (task: string, memory?: string) => request<TaskResult>('assistant', '/api/v1/agent/tasks', {
    method: 'POST', body: { task, memory },
  }),
  /** Sent exactly once. Replaying a continuation would run the action twice. */
  decide: (continuation: string, decision: 'approve' | 'deny', memory?: string) =>
    request<TaskResult>('assistant', '/api/v1/agent/tasks', {
      method: 'POST',
      body: { continuation, decision, memory },
      once: true,
    }),
};

// ---- shop (src/modules/ecommerce/api/controllers/shop.controller.ts)
export type Variant = {
  id: string;
  productId: string;
  title: string;
  sku?: string;
  priceCents: number;
  compareAtPriceCents?: number;
  stock?: number;
};
export type Product = {
  id: string;
  handle: string;
  title: string;
  descriptionHtml?: string;
  vendor?: string;
  productType?: string;
  images?: { src: string; position: number }[];
  variants: Variant[];
};
export type Cart = { id: string; status: string; items: { variantId: string; quantity: number }[] };
export type PaymentsStatus = { ready: boolean; reason?: string; requirementsDue?: string[] };
export type Order = {
  id: string;
  status: 'pending' | 'paid' | 'fulfilled' | 'cancelled' | 'refunded' | string;
  items: { variantId: string; quantity: number; unitPriceCents: number }[];
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  createdAt?: string;
};
/** This page without its #route: where Stripe sends people back to. The service checks it is this website. */
const thisPage = () => `${window.location.origin}${window.location.pathname}`;
export const shopApi = {
  catalog: () =>
    request<{ products: Product[]; total: number; limit: number; offset: number }>('shop', '/shop/catalog', {
      query: { limit: 48 },
    }),
  /** The signed-in person's own cart. There is no cart id: the service reads the user from the token. */
  getCart: () => request<Cart>('shop', '/shop/cart'),
  addItem: (variantId: string, quantity: number) =>
    request<Cart>('shop', '/shop/cart/items', { method: 'POST', body: { variantId, quantity } }),
  removeItem: (variantId: string) => request<Cart>('shop', `/shop/cart/items/${variantId}`, { method: 'DELETE' }),
  clearCart: () => request<Cart>('shop', '/shop/cart', { method: 'DELETE' }),
  /** Whether this clinic can take card payments yet. */
  paymentsStatus: () => request<PaymentsStatus>('shop', '/shop/payments/status'),
  /** A one-time link to Stripe's own sign-up form. Stripe sends the person back to this page. */
  paymentsSetupLink: () =>
    request<{ url: string }>('shop', '/shop/payments/onboarding-link', { method: 'POST', body: { returnUrl: thisPage() } }),
  /** Turns the cart into an order. `url` is Stripe's page to pay on; it is missing when the order is already paid. */
  checkout: () => request<{ order: Order; url?: string }>('shop', '/shop/checkout', { method: 'POST', body: { returnUrl: thisPage() } }),
  orders: () => request<Order[]>('shop', '/shop/orders'),
};
