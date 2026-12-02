import { recordRef } from '@launch-clinic/monitoring';
import {
  array,
  handlers,
  number,
  optional,
  schemaValidator,
  string,
  uuid
} from '@launch-clinic/core';
import { UniqueConstraintViolationException } from '@mikro-orm/core';
import { ci, tokens } from '../../bootstrapper';

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);
const serviceFactory = ci.scopedResolver(tokens.EncounterIntakeService);
const JWKS_PUBLIC_KEY_URL = ci.resolve(tokens.JWKS_PUBLIC_KEY_URL);

// The same permission as building and scrubbing a claim: recording the
// encounter is the first step of that.
const MANAGE_CLAIMS_PERMISSIONS = new Set(['coder:manage_claims']);

const MAX_DIAGNOSES = 12;
const MAX_CHARGE_LINES = 50;

// Launch Clinic's addition to the generated module: the route another service
// uses to give this one an encounter to check (see EncounterIntakeService).
// Signed-in user's token, like the claim routes, so the organization comes
// from the session and never from the request body.
export const recordEncounter = handlers.put(
  schemaValidator,
  '/:id',
  {
    name: 'Record Encounter',
    access: 'protected',
    summary:
      'Stores the diagnosis codes and charge lines of one encounter, replacing what was stored for it',
    auth: {
      jwt: {
        jwksPublicKeyUrl: JWKS_PUBLIC_KEY_URL
      },
      sessionSchema: {
        sub: string,
        organizationId: string
      },
      allowedPermissions: MANAGE_CLAIMS_PERMISSIONS
    },
    params: {
      id: uuid
    },
    body: {
      // The caller's identifier for the patient, not a name.
      patientReference: string.max(128),
      // ISO 8601
      visitDate: string.max(40),
      diagnosisCodes: array(string.max(16)).max(MAX_DIAGNOSES),
      charges: array({
        procedureCode: string.max(16),
        units: number,
        amountCents: optional(number)
      }).max(MAX_CHARGE_LINES)
    },
    responses: {
      200: {
        id: string,
        claim: optional({
          id: string,
          status: string,
          codeSetType: string
        })
      },
      400: string,
      409: string
    }
  },
  async (req, res) => {
    const { id } = req.params;
    const { patientReference, diagnosisCodes, charges } = req.body;
    const organizationId = req.session.organizationId;
    const visitDate = new Date(req.body.visitDate);
    if (Number.isNaN(visitDate.getTime())) {
      res.status(400).send('visitDate must be an ISO 8601 date and time');
      return;
    }
    if (!patientReference.trim()) {
      res.status(400).send('patientReference must not be empty');
      return;
    }
    if (
      diagnosisCodes.length > MAX_DIAGNOSES ||
      charges.length > MAX_CHARGE_LINES
    ) {
      res
        .status(400)
        .send(
          `An encounter takes up to ${MAX_DIAGNOSES} diagnoses and ${MAX_CHARGE_LINES} charge lines`
        );
      return;
    }
    openTelemetryCollector.debug('Recording encounter', { recordRef: recordRef(id) });
    let recorded;
    try {
      recorded = await serviceFactory({
        context: { tenantId: organizationId }
      }).recordEncounter(organizationId, req.session.sub, id, {
        patientReference: patientReference.trim(),
        visitDate,
        diagnosisCodes,
        charges
      });
    } catch (error: unknown) {
      // The id is taken by a row this organization cannot see.
      if (!(error instanceof UniqueConstraintViolationException)) throw error;
      recorded = null;
    }
    if (!recorded) {
      res
        .status(409)
        .send(`Encounter '${id}' cannot be recorded for this organization`);
      return;
    }
    res.status(200).json(recorded);
  }
);
