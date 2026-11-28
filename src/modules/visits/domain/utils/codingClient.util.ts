import { generateHmacAuthHeaders } from '@forklaunch/core/http';
import { universalSdk } from '@forklaunch/universal-sdk';
import type { CacSdkClient } from '@launch-clinic/cac';
import type { VisitCode } from '../types/visits.types';

export interface CodingClient {
  /** Codes the coding service recognises for a clinician's note. */
  suggestCodes(note: string): Promise<VisitCode[]>;
}

// The cac module looks a code up in the active code set; it does not read
// notes. Candidates come from the note's wording (and any code written in it),
// and only the ones the coding service confirms are kept, with its description.
const CANDIDATES: { code: string; words: RegExp }[] = [
  { code: 'PROC-001', words: /\b(visit|exam|follow[- ]?up|consult|check)/i },
  { code: 'PROC-002', words: /\b(annual|physical|wellness)/i },
  { code: 'PROC-003', words: /\b(lab|panel|blood|a1c|cholesterol|cbc)/i }
];

export function candidateCodes(note: string): string[] {
  const written = note.toUpperCase().match(/\bPROC-\d{3}\b/g) ?? [];
  const worded = CANDIDATES.filter(({ words }) => words.test(note)).map(
    ({ code }) => code
  );
  return [...new Set([...worded, ...written])];
}

export function createCodingClient(options: {
  cacUrl: string | undefined;
  hmacSecretKey: string;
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
  return {
    async suggestCodes(note) {
      const cac = await client();
      const codes: VisitCode[] = [];
      for (const code of candidateCodes(note)) {
        const response = await cac.codeSet.lookupProcedureCode({
          params: { code },
          headers: generateHmacAuthHeaders({
            secretKey: options.hmacSecretKey,
            method: 'GET',
            path: `/codeSet/${code}`
          })
        });
        if (response.code === 200) codes.push(response.response);
        else if (response.code !== 404)
          throw new Error(`The coding service answered ${response.code}.`);
      }
      return codes;
    }
  };
}
