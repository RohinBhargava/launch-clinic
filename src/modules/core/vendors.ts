/**
 * Every third party that receives this app's personal, health or payment
 * data, in one place. Outbound clients for these recipients are created with
 * `approvedRecipient(...)`, which refuses a data class the recipient is not
 * approved for, so health data cannot reach a vendor that has no business
 * associate agreement by accident.
 *
 * Adding a vendor: add it here with what it receives and under which
 * agreement, then build its client through `approvedRecipient`. The data
 * processing agreements themselves are tracked in USER-ACTIONS.md.
 */

export type DataClass = 'none' | 'pii' | 'phi' | 'pci';

export type DataRecipient = {
  /** Who the recipient is. */
  name: string;
  /** What the app sends it for. */
  purpose: string;
  /** Which services send it data. */
  usedBy: readonly string[];
  /** The data classes it is approved to receive. */
  receives: readonly DataClass[];
  /** The agreement that covers what it receives. */
  agreement: 'baa' | 'dpa' | 'pci-dss' | 'none';
  /** Hosts the app may send it data at, when the address is configurable. */
  hosts?: readonly string[];
};

export const DATA_RECIPIENTS = {
  'forklaunch-model-gateway': {
    name: 'ForkLaunch platform model gateway',
    purpose:
      'Visit summaries and the clinic assistant: language-model completions',
    usedBy: ['visits', 'assistant'],
    receives: ['none', 'pii', 'phi'],
    agreement: 'baa'
  },
  'forklaunch-evidence-engine': {
    name: 'ForkLaunch Evidence Engine (MCP)',
    purpose:
      'Clinic assistant: literature search and claim checks for clinical questions',
    usedBy: ['assistant'],
    receives: ['none', 'phi'],
    agreement: 'baa',
    hosts: ['evidence.forklaunch.com']
  },
  'forklaunch-email-gateway': {
    name: 'ForkLaunch platform email gateway',
    purpose: 'Appointment reminders and account email',
    usedBy: ['reminders'],
    receives: ['none', 'pii'],
    agreement: 'baa'
  },
  'forklaunch-sms-gateway': {
    name: 'ForkLaunch platform SMS gateway',
    purpose: 'Appointment reminders by text message',
    usedBy: ['reminders'],
    receives: ['none', 'pii'],
    agreement: 'baa'
  },
  'forklaunch-payments-gateway': {
    name: 'ForkLaunch platform payments gateway',
    purpose: 'Shop checkout and payment onboarding',
    usedBy: ['ecommerce'],
    receives: ['none', 'pii'],
    agreement: 'dpa'
  },
  stripe: {
    name: 'Stripe',
    purpose: 'Card payments for shop orders',
    usedBy: ['ecommerce'],
    receives: ['none', 'pii', 'pci'],
    agreement: 'pci-dss'
  },
  paypal: {
    name: 'PayPal',
    purpose: 'PayPal payments for shop orders',
    usedBy: ['ecommerce'],
    receives: ['none', 'pii', 'pci'],
    agreement: 'pci-dss'
  }
} as const satisfies Record<string, DataRecipient>;

export type DataRecipientId = keyof typeof DATA_RECIPIENTS;

export class UnapprovedRecipientError extends Error {
  constructor(recipient: string, dataClass: DataClass) {
    super(
      `${recipient} is not approved to receive ${dataClass} data (see core/vendors.ts)`
    );
    this.name = 'UnapprovedRecipientError';
  }
}

/** Throws unless `recipient` is listed and approved for `dataClass`. */
export function assertRecipientApproved(
  recipient: string,
  dataClass: DataClass
): DataRecipient {
  const entry = (DATA_RECIPIENTS as Record<string, DataRecipient>)[recipient];
  if (!entry || !entry.receives.includes(dataClass)) {
    throw new UnapprovedRecipientError(recipient, dataClass);
  }
  return entry;
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1']);

/**
 * Throws unless `url` is an address the recipient is listed at: https on one
 * of its `hosts` (or, for local development, http on this machine).
 */
export function assertRecipientEndpoint(recipient: string, url: string): void {
  const entry = (DATA_RECIPIENTS as Record<string, DataRecipient>)[recipient];
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new UnapprovedRecipientError(recipient, 'none');
  }
  const local = LOCAL_HOSTS.has(parsed.hostname);
  const listed =
    parsed.protocol === 'https:' &&
    (entry?.hosts ?? []).includes(parsed.hostname.toLowerCase());
  if (!entry || !(listed || (local && parsed.protocol === 'http:'))) {
    throw new UnapprovedRecipientError(recipient, 'none');
  }
}

/**
 * Builds a vendor client only after checking the vendor is listed for the
 * most sensitive data class the caller will send it.
 */
export function approvedRecipient<T>(
  recipient: DataRecipientId,
  dataClass: DataClass,
  create: () => T
): T {
  assertRecipientApproved(recipient, dataClass);
  return create();
}
