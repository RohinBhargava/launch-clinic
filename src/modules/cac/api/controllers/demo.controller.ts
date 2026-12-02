/**
 * The demo seed for the coding service, called by the visits service's demo
 * seed and reset with the key services use between themselves. It loads the
 * sample diagnosis codes with the module's own loader. Codes already in the
 * table are kept, so a full CDC release loaded by hand stays.
 */
import { wrapEmWithTenantContext } from '@forklaunch/core/persistence';
import type { EntityManager } from '@mikro-orm/postgresql';

import { Readable } from 'node:stream';
import {
  boolean,
  handlers,
  number,
  optional,
  schemaValidator
} from '@launch-clinic/core';
import { ci, tokens } from '../../bootstrapper';
import { DEMO_ICD10_CODES } from '../../domain/demo/demoCodes';
import { CodeSetLoaderService } from '../../persistence/etl/codeSetLoader.service';
import { loadIcd10Codes } from '../../persistence/etl/icd10.loader';

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);
const orm = ci.resolve(tokens.Orm);
const HMAC_SECRET_KEY = ci.resolve(tokens.HMAC_SECRET_KEY);
const HMAC_NONCE_STORE = ci.resolve(tokens.HmacNonceStore);

export const seedDemo = handlers.post(
  schemaValidator,
  '/demo/seed',
  {
    name: 'Seed Demo',
    access: 'internal',
    summary: 'Loads the sample ICD-10-CM diagnosis codes of the demo',
    auth: {
      hmac: {
        secretKeys: { default: HMAC_SECRET_KEY },
        nonceStore: HMAC_NONCE_STORE
      }
    },
    body: { restore: optional(boolean) },
    responses: { 200: { diagnosisCodes: number } }
  },
  async (_req, res) => {
    const loader = new CodeSetLoaderService(
      wrapEmWithTenantContext(orm.em.fork(), undefined) as EntityManager,
      openTelemetryCollector
    );
    const result = await loadIcd10Codes(
      loader,
      Readable.from([DEMO_ICD10_CODES]),
      { replaceRelease: false }
    );
    if (result.rowsSkipped > 0)
      throw new Error(
        `${result.rowsSkipped} sample diagnosis code line(s) could not be read`
      );
    openTelemetryCollector.info('Demo diagnosis codes loaded', result);
    res.status(200).json({ diagnosisCodes: result.rowsUpserted });
  }
);
