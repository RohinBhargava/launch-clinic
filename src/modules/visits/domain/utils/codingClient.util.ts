import { generateHmacAuthHeaders } from '@forklaunch/core/http';
import { universalSdk } from '@forklaunch/universal-sdk';
import type { OpenTelemetryCollector } from '@forklaunch/core/http';
import {
  measureDependencyCall,
  outboundRequestHeaders,
  type Metrics
} from '@launch-clinic/monitoring';
import type { CacSdkClient } from '@launch-clinic/cac';
import { VisitCodeKind } from '../enum/visitCodeKind.enum';
import { VisitCodeStatus } from '../enum/visitCodeStatus.enum';
import type { ClaimCheck, VisitCode } from '../types/visits.types';
import { SERVICE_CALL_TIMEOUT_MS, withDeadline } from './deadline.util';

/** A code or claim check is a few calls in a row; the whole check gets two service-call budgets. */
const CODING_CALL_TIMEOUT_MS = 2 * SERVICE_CALL_TIMEOUT_MS;

/** The codes a person entered for a visit, before they are checked. */
export interface EnteredCodes {
  diagnosisCodes: string[];
  procedures: { code: string; units: number }[];
}

/** What the coding service is given to check a visit's claim. */
export interface ClaimCheckRequest {
  /** The visit's id; the coding service keeps the encounter under it. */
  visitId: string;
  /** The patient's id in this service. Never a name. */
  patientReference: string;
  visitDate: Date;
  diagnosisCodes: string[];
  charges: { procedureCode: string; units: number }[];
}

export interface CodingClient {
  /**
   * Checks each entered code against the coding service's code sets, as the
   * signed-in user. Every code comes back, valid or not.
   */
  checkCodes(entered: EnteredCodes, authorization: string): Promise<VisitCode[]>;
  /**
   * Runs the claim check ("scrub") on a visit's codes, as the signed-in
   * user, and returns what it found. Nothing is submitted to anyone.
   */
  checkClaim(
    request: ClaimCheckRequest,
    authorization: string
  ): Promise<ClaimCheck>;
}

// The coding module does not read notes and does not suggest codes. A person
// chooses the codes. When they are written out in the note ("J06.9",
// "PROC-001 x2") instead of entered in their own fields, they are picked up
// here by their shape alone, and the coding service then says which of them
// are real codes.
const WRITTEN_PROCEDURE = /\b(PROC-\d{3}|[A-V]\d{4})\b(?:\s*[x×]\s*(\d{1,2})\b)?/g;
const WRITTEN_DIAGNOSIS = /\b[A-TV-Z]\d[0-9A-Z](?:\.[0-9A-Z]{1,4})?\b/g;
const MAX_WRITTEN_CODES = 20;

export function codesWrittenIn(note: string): EnteredCodes {
  const procedures = new Map<string, number>();
  for (const [, code, units] of note.matchAll(WRITTEN_PROCEDURE))
    procedures.set(code, units ? Number(units) : (procedures.get(code) ?? 1));
  const diagnosisCodes = new Set(
    (note.replace(WRITTEN_PROCEDURE, ' ').match(WRITTEN_DIAGNOSIS) ?? []).filter(
      (code) => !procedures.has(code)
    )
  );
  return {
    diagnosisCodes: [...diagnosisCodes].slice(0, MAX_WRITTEN_CODES),
    procedures: [...procedures]
      .slice(0, MAX_WRITTEN_CODES)
      .map(([code, units]) => ({ code, units }))
  };
}

// A code is letters, digits, a dot or a dash. Anything else is refused here
// and never put in a request to the coding service.
const CODE_SHAPE = /^[A-Z0-9][A-Z0-9.-]{1,11}$/;
const tidy = (code: string) => code.trim().toUpperCase();

// The signed-in user's own token, passed on as it arrived.
function asSignedIn(authorization: string): {
  authorization: `Bearer ${string}`;
} {
  if (!authorization.startsWith('Bearer '))
    throw new Error('The coding service needs the signed-in user’s token.');
  return {
    ...outboundRequestHeaders(),
    authorization: authorization as `Bearer ${string}`
  };
}

export function createCodingClient(options: {
  cacUrl: string | undefined;
  hmacSecretKey: string;
  otel: OpenTelemetryCollector<Metrics>;
}): CodingClient {
  let sdk: Promise<CacSdkClient> | undefined;
  const client = () => {
    if (!options.cacUrl)
      throw new Error('Set CAC_URL to reach the coding service.');
    // Built on first use, and again after a failure (the other service may
    // simply not be up yet).
    sdk ??= universalSdk<CacSdkClient>({
      host: options.cacUrl,
      registryOptions: { path: 'api/v1/openapi' }
    }).catch((error: unknown) => {
      sdk = undefined;
      throw error;
    });
    return sdk;
  };
  // The code-set reference routes hold no clinic's data and take the
  // service-to-service key. Everything about a clinic's own visits goes with
  // the signed-in user's token instead, so the coding service decides for
  // itself which clinic is asking.
  const serviceKey = (path: string) => ({
    ...outboundRequestHeaders(),
    ...generateHmacAuthHeaders({
      secretKey: options.hmacSecretKey,
      method: 'GET',
      path
    })
  });
  const refused = (what: string, code: number) =>
    new Error(`The coding service answered ${code} to ${what}.`);

  const client_: CodingClient = {
    async checkCodes(entered, authorization) {
      const cac = await client();
      const codes: VisitCode[] = [];

      for (const written of entered.diagnosisCodes) {
        const code = tidy(written);
        const base = { code, kind: VisitCodeKind.DIAGNOSIS, codeSet: 'ICD-10-CM' };
        if (!CODE_SHAPE.test(code)) {
          codes.push({
            ...base,
            status: VisitCodeStatus.INVALID,
            reason: 'Not written like a code.'
          });
          continue;
        }
        const response = await cac.codeValidation.validateIcd10Code({
          params: { code },
          headers: serviceKey(`/icd10/${code}`)
        });
        if (response.code !== 200) throw refused('a diagnosis code', response.code);
        codes.push(
          response.response.valid
            ? {
                ...base,
                status: VisitCodeStatus.VALID,
                description: response.response.description
              }
            : {
                ...base,
                status: VisitCodeStatus.INVALID,
                reason: 'Not in the ICD-10-CM codes the coding service has loaded.'
              }
        );
      }

      if (entered.procedures.length === 0) return codes;
      // Which procedure code set this clinic is on: the module's placeholder
      // codes ("mock") unless the clinic has loaded its own licensed CPT.
      const headers = asSignedIn(authorization);
      const codeSet = await cac.codeSet.describeCodeSet({ headers });
      if (codeSet.code !== 200) throw refused('the code set', codeSet.code);
      const procedureCodeSet =
        codeSet.response.codeSetType === 'cpt' ? 'CPT' : 'mock';

      for (const entry of entered.procedures) {
        const code = tidy(entry.code);
        const base = {
          code,
          kind: VisitCodeKind.PROCEDURE,
          units: entry.units
        };
        if (!CODE_SHAPE.test(code)) {
          codes.push({
            ...base,
            codeSet: procedureCodeSet,
            status: VisitCodeStatus.INVALID,
            reason: 'Not written like a code.'
          });
          continue;
        }
        const found = await cac.codeSet.lookupProcedureCode({
          params: { code },
          headers
        });
        if (found.code === 200) {
          codes.push({
            ...base,
            codeSet: procedureCodeSet,
            status: VisitCodeStatus.VALID,
            description: found.response.description
          });
          continue;
        }
        if (found.code !== 404) throw refused('a procedure code', found.code);
        // Not in the clinic's procedure code set. It may be a HCPCS Level II
        // code, which the claim check accepts as well.
        const hcpcs = await cac.codeValidation.validateHcpcsCode({
          params: { code },
          headers: serviceKey(`/hcpcs/${code}`)
        });
        if (hcpcs.code !== 200) throw refused('a procedure code', hcpcs.code);
        codes.push(
          hcpcs.response.valid
            ? {
                ...base,
                codeSet: 'HCPCS',
                status: VisitCodeStatus.VALID,
                description: hcpcs.response.description
              }
            : {
                ...base,
                codeSet: procedureCodeSet,
                status: VisitCodeStatus.INVALID,
                reason:
                  procedureCodeSet === 'mock'
                    ? 'Not one of the sample procedure codes (PROC-001 to PROC-011) or a loaded HCPCS code.'
                    : "Not in the clinic's procedure codes or a loaded HCPCS code."
              }
        );
      }
      return codes;
    },

    async checkClaim(request, authorization) {
      const cac = await client();
      const headers = asSignedIn(authorization);

      // 1. Give the coding service the encounter: codes, units, the date and
      //    a patient reference. No name, no date of birth, no note.
      const recorded = await cac.encounter.recordEncounter({
        params: { id: request.visitId },
        body: {
          patientReference: request.patientReference,
          visitDate: request.visitDate.toISOString(),
          diagnosisCodes: request.diagnosisCodes,
          charges: request.charges
        },
        headers
      });
      if (recorded.code !== 200) throw refused('the encounter', recorded.code);

      // 2. One claim per encounter: build it the first time, reuse it after.
      let claim = recorded.response.claim;
      if (!claim) {
        const built = await cac.claim.buildClaim({
          body: { encounterId: request.visitId },
          headers
        });
        if (built.code !== 200) throw refused('building the claim', built.code);
        claim = built.response;
      }

      // 3. Scrub it. The result is a list of findings for a person to read.
      const scrubbed = await cac.claim.scrubClaim({
        params: { id: claim.id },
        headers
      });
      if (scrubbed.code !== 200) throw refused('the claim check', scrubbed.code);
      return {
        clean: scrubbed.response.denials.length === 0,
        claimStatus: scrubbed.response.status,
        codeSet: claim.codeSetType,
        findings: scrubbed.response.denials
      };
    }
  };
  return {
    checkCodes: (entered, authorization) =>
      measureDependencyCall(options.otel, 'cac', 'checkCodes', () =>
        withDeadline(
          client_.checkCodes(entered, authorization),
          CODING_CALL_TIMEOUT_MS,
          'The coding service'
        )
      ),
    checkClaim: (request, authorization) =>
      measureDependencyCall(options.otel, 'cac', 'checkClaim', () =>
        withDeadline(
          client_.checkClaim(request, authorization),
          CODING_CALL_TIMEOUT_MS,
          'The coding service'
        )
      )
  };
}
