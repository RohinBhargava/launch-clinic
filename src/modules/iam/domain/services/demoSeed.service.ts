import { getEnvVar } from '@forklaunch/common';
import type { BetterAuth } from '../../auth';
import { withAuthEncryptionPolicy } from '../utils/authEncryptionPolicy.util';
import { withAuditActor } from '../utils/identityAudit.util';

/**
 * The actor named on every audit row the demo seed's writes produce: each
 * membership it adds, re-roles or removes is a role change, recorded by the
 * identity audit subscriber (which audits every Member write) in the same
 * transaction as the write.
 */
export const DEMO_SEED_ACTOR = 'service:iam:demo-seed';

// The demo's sign-ins and clinics. Everyone is invented. The passwords are
// never in the repository: they come from the environment (DEMO_*_PASSWORD),
// which is platform configuration when deployed and the git-ignored .env.demo
// on a developer's machine.
//
// The seed works on the server, through Better Auth's own server API, so it
// does not need public sign-up or clinic creation to be open (DEMO_LOCKED).
// It is safe to run again, and running it again is also the nightly reset: it
// puts the accounts, clinics and memberships back the way they are listed here.

export type DemoClinicKey = 'maple' | 'harbor';
type DemoPersonKey = DemoClinicKey | 'both';

// Read by name, one by one, so the release lists each of them as a setting of
// this service and a deploy is held until they are given.
const PEOPLE: Record<
  DemoPersonKey,
  {
    email: string;
    passwordVariable: string;
    password: () => string | undefined;
    firstName: string;
    lastName: string;
  }
> = {
  maple: {
    email: 'maple.frontdesk@example.com',
    passwordVariable: 'DEMO_MAPLE_PASSWORD',
    password: () => getEnvVar('DEMO_MAPLE_PASSWORD'),
    firstName: 'Mara',
    lastName: 'Frontdesk'
  },
  harbor: {
    email: 'harbor.frontdesk@example.com',
    passwordVariable: 'DEMO_HARBOR_PASSWORD',
    password: () => getEnvVar('DEMO_HARBOR_PASSWORD'),
    firstName: 'Hollis',
    lastName: 'Frontdesk'
  },
  both: {
    email: 'floating.nurse@example.com',
    passwordVariable: 'DEMO_BOTH_PASSWORD',
    password: () => getEnvVar('DEMO_BOTH_PASSWORD'),
    firstName: 'Noor',
    lastName: 'Floating'
  }
};

const CLINICS: Record<DemoClinicKey, { name: string; slug: string }> = {
  maple: { name: 'Maple Street Clinic', slug: 'maple-street-clinic' },
  harbor: { name: 'Harbor Family Practice', slug: 'harbor-family-practice' }
};

// The role the user who belongs to both clinics has in each.
const SHARED_MEMBER_ROLE = 'editor';
const OWNER_ROLE = 'owner';
const MIN_PASSWORD_LENGTH = 8;

export class DemoSeedNotConfiguredError extends Error {}

export interface DemoSeedResult {
  usersCreated: number;
  usersAlreadyThere: number;
  passwordsRestored: number;
  clinicsCreated: number;
  membershipsAdded: number;
  membershipsRemoved: number;
  invitationsRemoved: number;
  organizations: Record<DemoClinicKey, string>;
}

type Row = Record<string, unknown> & { id: string };
type Where = { field: string; value: string }[];

function settings() {
  const missing: string[] = [];
  const people = {} as Record<
    DemoPersonKey,
    { email: string; password: string; firstName: string; lastName: string }
  >;
  for (const key of Object.keys(PEOPLE) as DemoPersonKey[]) {
    const person = PEOPLE[key];
    const password = person.password() ?? '';
    if (password.length < MIN_PASSWORD_LENGTH)
      missing.push(person.passwordVariable);
    people[key] = {
      email: person.email,
      password,
      firstName: person.firstName,
      lastName: person.lastName
    };
  }
  if (missing.length)
    throw new DemoSeedNotConfiguredError(
      `The demo seed needs ${missing.join(', ')} (at least ${MIN_PASSWORD_LENGTH} characters each).`
    );
  return people;
}

export class DemoSeedService {
  constructor(private readonly auth: BetterAuth) {}

  /** Creates what is missing and puts back what was changed. */
  seed = (): Promise<DemoSeedResult> =>
    // The same encryption policy scope Better Auth's own routes run in.
    withAuthEncryptionPolicy(() =>
      withAuditActor(DEMO_SEED_ACTOR, () => this.run())
    );

  private async run(): Promise<DemoSeedResult> {
    const people = settings();
    const context = await this.auth.$context;
    const { adapter, internalAdapter, password } = context;
    const result: DemoSeedResult = {
      usersCreated: 0,
      usersAlreadyThere: 0,
      passwordsRestored: 0,
      clinicsCreated: 0,
      membershipsAdded: 0,
      membershipsRemoved: 0,
      invitationsRemoved: 0,
      organizations: { maple: '', harbor: '' }
    };

    // ---- accounts ---------------------------------------------------------
    const userIds = {} as Record<DemoPersonKey, string>;
    for (const key of Object.keys(people) as DemoPersonKey[]) {
      const person = people[key];
      const found = await internalAdapter.findUserByEmail(person.email, {
        includeAccounts: true
      });
      if (!found) {
        const user = await internalAdapter.createUser(
          {
            email: person.email,
            name: `${person.firstName} ${person.lastName}`,
            firstName: person.firstName,
            lastName: person.lastName,
            emailVerified: true
          },
          { method: 'admin' }
        );
        await internalAdapter.linkAccount({
          userId: user.id,
          providerId: 'credential',
          accountId: user.id,
          password: await password.hash(person.password)
        });
        userIds[key] = user.id;
        result.usersCreated++;
        continue;
      }
      userIds[key] = found.user.id;
      result.usersAlreadyThere++;
      const credential = found.accounts.find(
        (account) => account.providerId === 'credential'
      );
      if (!credential) {
        await internalAdapter.linkAccount({
          userId: found.user.id,
          providerId: 'credential',
          accountId: found.user.id,
          password: await password.hash(person.password)
        });
        result.passwordsRestored++;
      } else if (
        !credential.password ||
        !(await password.verify({
          hash: credential.password,
          password: person.password
        }))
      ) {
        await internalAdapter.updatePassword(
          found.user.id,
          await password.hash(person.password)
        );
        // A password change ends every session signed in with the old one.
        await internalAdapter.deleteUserSessions(found.user.id);
        result.passwordsRestored++;
      }
    }

    // ---- clinics ----------------------------------------------------------
    for (const key of Object.keys(CLINICS) as DemoClinicKey[]) {
      const clinic = CLINICS[key];
      const where: Where = [{ field: 'slug', value: clinic.slug }];
      const existing = await adapter.findOne<Row>({
        model: 'organization',
        where
      });
      if (existing) {
        result.organizations[key] = existing.id;
        if (existing.name !== clinic.name)
          await adapter.update({
            model: 'organization',
            where: [{ field: 'id', value: existing.id }],
            update: { name: clinic.name }
          });
        continue;
      }
      // With `userId` and no session this is a server action, which Better
      // Auth allows even when users may not create organizations themselves.
      const created = await this.auth.api.createOrganization({
        body: { name: clinic.name, slug: clinic.slug, userId: userIds[key] }
      });
      if (!created?.id)
        throw new Error(`Could not create the clinic ${clinic.name}.`);
      result.organizations[key] = created.id;
      result.clinicsCreated++;
    }

    // ---- memberships ------------------------------------------------------
    for (const key of Object.keys(CLINICS) as DemoClinicKey[]) {
      const organizationId = result.organizations[key];
      const wanted = new Map<string, string>([
        [userIds[key], OWNER_ROLE],
        [userIds.both, SHARED_MEMBER_ROLE]
      ]);
      const members = await adapter.findMany<Row>({
        model: 'member',
        where: [{ field: 'organizationId', value: organizationId }]
      });
      for (const member of members) {
        const role = wanted.get(String(member.userId));
        if (!role) {
          await adapter.delete({
            model: 'member',
            where: [{ field: 'id', value: member.id }]
          });
          result.membershipsRemoved++;
        } else if (member.role !== role) {
          await adapter.update({
            model: 'member',
            where: [{ field: 'id', value: member.id }],
            update: { role }
          });
        }
      }
      for (const [userId, role] of wanted) {
        if (members.some((member) => member.userId === userId)) continue;
        await this.auth.api.addMember({
          body: { userId, organizationId, role: role as 'owner' }
        });
        result.membershipsAdded++;
      }
      const invitations = await adapter.findMany<Row>({
        model: 'invitation',
        where: [{ field: 'organizationId', value: organizationId }]
      });
      for (const invitation of invitations) {
        await adapter.delete({
          model: 'invitation',
          where: [{ field: 'id', value: invitation.id }]
        });
        result.invitationsRemoved++;
      }
    }
    return result;
  }
}
