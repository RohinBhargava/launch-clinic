import { EntityManager } from '@mikro-orm/core';
import { Seeder } from '@mikro-orm/seeder';
import { applyDemoData } from '../demoData';
import { buildSeedClinics } from '../seed.data';

// `pnpm seed`: the sample clinics, written straight into the database of a
// developer's machine. The running service does the same through
// POST /internal/demo/seed (see domain/services/demo.service.ts), which is how
// ./dev.sh and a deployed copy are seeded.
export class ClinicsSeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    await applyDemoData(em, buildSeedClinics(), { restore: false });
  }
}
