// The private runner only copies this suite and files.json's selected modules.
// Keep inputs synthetic and assertions local. No services, accounts or network.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  errorTypeName,
  releaseLabel
} from '../../src/modules/assistant/domain/utils/clientErrorLabels.util.ts';
import {
  approvedRecipient,
  UnapprovedRecipientError
} from '../../src/modules/core/vendors.ts';
import { splitErasedOrderEvents } from '../../src/modules/ecommerce/domain/utils/erasedOrderEvents.util.ts';
import {
  getAuthorizationScope,
  authorizationScopePath
} from '../../src/modules/iam/domain/utils/authorizationScope.util.ts';
import {
  reminderEmail,
  reminderText
} from '../../src/modules/reminders/domain/utils/reminderMessage.util.ts';
import {
  rememberCallerRoles,
  seesFullHealthRecord
} from '../../src/modules/visits/domain/utils/callerRoles.util.ts';

test('Record access follows the role on this request only', async () => {
  const auth = rememberCallerRoles({
    surfaceRoles: async (roles) => new Set(roles)
  });
  const staff = {};
  const viewer = {};
  await auth.surfaceRoles(['editor'], staff);
  await auth.surfaceRoles(['viewer'], viewer);
  assert.equal(seesFullHealthRecord(staff), true);
  assert.equal(seesFullHealthRecord(viewer), false);
  assert.equal(seesFullHealthRecord({}), false);
  await auth.surfaceRoles([], staff);
  assert.equal(seesFullHealthRecord(staff), false);
});

test('A session must identify a user and an active clinic', () => {
  const session = {
    sub: '11111111-1111-4111-8111-111111111111',
    activeOrganizationId: '22222222-2222-4222-8222-222222222222',
    sessionId: '33333333-3333-4333-8333-333333333333'
  };
  const scope = getAuthorizationScope(session);
  assert.deepEqual(scope, {
    userId: session.sub,
    organizationId: session.activeOrganizationId,
    sessionId: session.sessionId
  });
  for (const field of Object.keys(session)) {
    assert.equal(
      getAuthorizationScope({ ...session, [field]: undefined }),
      null
    );
  }
  for (const resource of ['permissions', 'roles']) {
    assert.equal(
      authorizationScopePath(scope, resource),
      `/user/${session.sub}/organizations/${session.activeOrganizationId}/sessions/${session.sessionId}/surface-${resource}`
    );
  }
});

const when = {
  scheduledAt: new Date('2030-09-10T17:30:00.000Z'),
  timezone: 'America/Los_Angeles'
};
const appointment = {
  ...when,
  firstName: 'ExampleGiven',
  lastName: 'ExampleFamily',
  clinicName: 'ExampleClinic',
  reason: 'ExampleReason',
  provider: 'ExampleProvider',
  notes: 'ExampleNotes'
};

test('A reminder text discloses the time but no identifying details', () => {
  const text = reminderText(appointment);
  assert.equal(text, reminderText(when));
  assert.match(text, /10:30/);
  assert.match(text, /STOP/);
  assert.doesNotMatch(text, /Example/);
});

test('Reminder email keeps the greeting out of the subject and omits clinical details', () => {
  const email = reminderEmail(appointment);
  assert.deepEqual(
    email,
    reminderEmail({ ...when, firstName: appointment.firstName })
  );
  assert.doesNotMatch(email.subject, /Example/);
  assert.match(email.text, /ExampleGiven/);
  assert.match(email.text, /10:30/);
  assert.doesNotMatch(
    email.text,
    /Example(Family|Clinic|Reason|Provider|Notes)/
  );
});

test('Reminder and payment recipients refuse health data before client creation', () => {
  let created = 0;
  const create = () => ++created;
  for (const recipient of [
    'forklaunch-email-gateway',
    'forklaunch-sms-gateway',
    'forklaunch-payments-gateway',
    'stripe',
    'paypal'
  ]) {
    assert.throws(
      () => approvedRecipient(recipient, 'phi', create),
      UnapprovedRecipientError
    );
    assert.equal(created, 0);
  }
  assert.equal(approvedRecipient('forklaunch-email-gateway', 'pii', create), 1);
});

test('Free text cannot become an assistant error type or release label', () => {
  assert.equal(errorTypeName('TypeError'), 'TypeError');
  assert.equal(releaseLabel('1.2.3-rc.4'), '1.2.3-rc.4');
  const detail = 'ExampleGiven ExampleFamily at ExampleClinic';
  assert.equal(errorTypeName(detail), 'Error');
  assert.equal(releaseLabel(detail), 'unknown');
});

test('Only existing orders continue through the event queue after erasure', () => {
  const first = { orderId: 'active', step: 1 };
  const removed = { orderId: 'erased', step: 1 };
  const next = { orderId: 'active', step: 2 };
  const events = [first, removed, next];
  assert.deepEqual(splitErasedOrderEvents(events, new Set(['active'])), {
    live: [first, next],
    erased: [removed]
  });
  assert.deepEqual(splitErasedOrderEvents(events, new Set()).live, []);
});
