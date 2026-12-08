import { OpenTelemetryCollector } from '@forklaunch/core/http';
import { EntityManager } from '@mikro-orm/core';

import { freshUuid } from '../../persistence/freshUuid';
import { Metrics, safeErrorFields } from '@launch-clinic/monitoring';
import { applyDemoData } from '../../persistence/demoData';
import { buildSeedClinics } from '../../persistence/seed.data';
import type { DemoPeerClient } from '../utils/demoPeerClient.util';

export interface DemoPart {
  // 'ok', 'skipped' (that service is not part of this deployment) or 'failed'
  status: 'ok' | 'skipped' | 'failed';
  detail: string;
}

export interface DemoRunResult {
  ok: boolean;
  mode: 'seed' | 'reset';
  iam: DemoPart;
  visits: DemoPart;
  shop: DemoPart;
  codes: DemoPart;
}

const count = (value: unknown) => (typeof value === 'number' ? value : 0);

// Loads the whole demo, or puts it back, from inside the deployment: no
// database access from anyone's machine and no public sign-up. It asks IAM for
// the demo sign-ins and clinics, writes this service's sample patients and
// visits into those clinics, then asks the shop for its catalog and the coding
// service for its sample diagnosis codes.
//
// Every step is safe to repeat, so a run that was cut short is fixed by
// running it again.
export class DemoService {
  constructor(
    private readonly entityManager: EntityManager,
    private readonly openTelemetryCollector: OpenTelemetryCollector<Metrics>,
    private readonly peers: DemoPeerClient
  ) {}

  // A failed part answers with a reference to the log entry that holds the
  // error; the error itself (database or peer details) stays in the log.
  private failed = (part: string, error: unknown): DemoPart => {
    const referenceId = freshUuid();
    this.openTelemetryCollector.error('Demo part failed', {
      part,
      referenceId,
      ...safeErrorFields(error)
    });
    return { status: 'failed', detail: `failed; see the log entry ${referenceId}` };
  };

  run = async (options: { restore: boolean }): Promise<DemoRunResult> => {
    const result: DemoRunResult = {
      ok: false,
      mode: options.restore ? 'reset' : 'seed',
      iam: { status: 'skipped', detail: '' },
      visits: { status: 'skipped', detail: 'needs the clinics from IAM' },
      shop: { status: 'skipped', detail: 'ECOMMERCE_URL is not set' },
      codes: { status: 'skipped', detail: 'CAC_URL is not set' }
    };

    // The shop and the codes do not depend on the clinics; start them now.
    const shop = this.peers.has('ecommerce')
      ? this.peers.seed('ecommerce', options).then(
          (answer): DemoPart => ({
            status: 'ok',
            detail: `${count(answer.productsImported)} products, ${count(answer.cartsCleared)} carts cleared`
          }),
          (error: unknown) => this.failed('shop', error)
        )
      : undefined;
    const codes = this.peers.has('cac')
      ? this.peers.seed('cac', options).then(
          (answer): DemoPart => ({
            status: 'ok',
            detail: `${count(answer.diagnosisCodes)} diagnosis codes`
          }),
          (error: unknown) => this.failed('codes', error)
        )
      : undefined;

    try {
      const iam = await this.peers.seed('iam', options);
      const organizations = iam.organizations as
        | { maple?: string; harbor?: string }
        | undefined;
      if (!organizations?.maple || !organizations.harbor)
        throw new Error('IAM did not return the two clinics.');
      result.iam = {
        status: 'ok',
        detail: `${count(iam.usersCreated)} sign-ins created, ${count(iam.usersAlreadyThere)} already there, ${count(iam.clinicsCreated)} clinics created`
      };
      try {
        const data = await applyDemoData(
          this.entityManager,
          buildSeedClinics({
            maple: organizations.maple,
            harbor: organizations.harbor
          }),
          options
        );
        result.visits = {
          status: 'ok',
          detail: `${data.patientsCreated} patients and ${data.visitsCreated} visits created, ${data.visitsRestored} visits restored, ${data.patientsRemoved} patients and ${data.visitsRemoved} visits removed`
        };
      } catch (error) {
        result.visits = this.failed('visits', error);
      }
    } catch (error) {
      result.iam = this.failed('iam', error);
    }

    if (shop) result.shop = await shop;
    if (codes) result.codes = await codes;
    result.ok = [result.iam, result.visits, result.shop, result.codes].every(
      (part) => part.status !== 'failed'
    );
    this.openTelemetryCollector.info(`Demo ${result.mode} finished`, {
      ok: result.ok,
      iam: result.iam.status,
      visits: result.visits.status,
      shop: result.shop.status,
      codes: result.codes.status
    });
    return result;
  };
}
