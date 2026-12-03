import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import {
  isSandboxEmail,
  postToPeer,
  purgeRows,
  SANDBOX_CREATES_PER_CLIENT_PER_HOUR,
  SANDBOX_CREATES_PER_HOUR,
  SANDBOX_EMAIL_DOMAIN,
  SANDBOX_LIFETIME_MINUTES,
  SANDBOX_MAX_LIVE,
  SANDBOX_PURGES_PER_SWEEP,
  type PurgeCounts,
  type SandboxRole
} from '@launch-clinic/core';
import type { EntityManager } from '@mikro-orm/core';
import type { BetterAuth } from '../../auth';
import { DemoSandbox } from '../../persistence/entities/demoSandbox.entity';
import { Team } from '../../persistence/entities/team.entity';
import { withAuthEncryptionPolicy } from '../utils/authEncryptionPolicy.util';

// Public demo sandboxes, the IAM half.
//
// "Try the demo" asks this service for a sandbox. It makes a private copy of
// the shared demo: two clinics with the demo's names, the three demo people
// (Maple front desk, Harbor front desk, the floating nurse who works at both)
// as fresh sign-ins of their own, and asks the visits service to write the
// sample patients and visits into the two clinics. Then it signs the visitor
// in as the person they picked. Nobody else can see that copy: it is two
// ordinary organizations, so the same clinic walls that keep Maple Street
// and Harbor apart keep every sandbox apart from every other.
//
// A sandbox ends SANDBOX_LIFETIME_MINUTES after it was made (or earlier, when
// the cap is reached and it is the oldest). Ending signs everyone in it out at
// once. The visits service's scheduled sweep then asks for ended sandboxes
// (`due`), deletes their rows in every service, and finally asks this service
// to delete the sign-ins and clinics (`purge`). The registry row stays (see
// DemoSandbox).

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
// A sandbox still being made after this long was cut short: clean it up.
const CREATING_GRACE_MS = 10 * MINUTE;

const PEOPLE: Record<
  SandboxRole,
  { local: string; firstName: string; lastName: string }
> = {
  maple: { local: 'maple.frontdesk', firstName: 'Mara', lastName: 'Frontdesk' },
  harbor: {
    local: 'harbor.frontdesk',
    firstName: 'Hollis',
    lastName: 'Frontdesk'
  },
  both: { local: 'floating.nurse', firstName: 'Noor', lastName: 'Floating' }
};
const CLINICS = {
  maple: { name: 'Maple Street Clinic', slug: 'maple-street-clinic' },
  harbor: { name: 'Harbor Family Practice', slug: 'harbor-family-practice' }
} as const;

export class DemoSandboxDisabledError extends Error {}
export class DemoSandboxLimitError extends Error {
  constructor(
    message: string,
    readonly retryAfterSeconds: number
  ) {
    super(message);
  }
}
export class DemoSandboxNotFoundError extends Error {}

export interface SandboxInfo {
  sandboxId: string;
  role: SandboxRole;
  expiresAt: Date;
  lifetimeMinutes: number;
}

export interface StartedSandbox extends SandboxInfo {
  /** Set-Cookie values that sign the visitor in. */
  cookies: string[];
}

export interface DueSandbox {
  sandboxId: string;
  organizationIds: string[];
  userIds: string[];
}

type Row = DemoSandbox;

const organizationIdsOf = (row: Row) =>
  [row.mapleOrganizationId, row.harborOrganizationId].filter(
    (id): id is string => Boolean(id)
  );
const userIdsOf = (row: Row) =>
  [row.mapleUserId, row.harborUserId, row.bothUserId].filter(
    (id): id is string => Boolean(id)
  );
const userIdFor = (row: Row, role: SandboxRole) =>
  ({ maple: row.mapleUserId, harbor: row.harborUserId, both: row.bothUserId })[
    role
  ];
// The clinic the picked person starts in. The nurse starts at Maple Street
// and switches with one press, as with the shared demo account.
const clinicFor = (row: Row, role: SandboxRole) =>
  role === 'harbor' ? row.harborOrganizationId : row.mapleOrganizationId;
const roleOf = (row: Row, userId: string): SandboxRole | undefined =>
  row.mapleUserId === userId
    ? 'maple'
    : row.harborUserId === userId
      ? 'harbor'
      : row.bothUserId === userId
        ? 'both'
        : undefined;

const DEFAULT_LIMITS = {
  lifetimeMinutes: SANDBOX_LIFETIME_MINUTES,
  maxLive: SANDBOX_MAX_LIVE,
  perClientPerHour: SANDBOX_CREATES_PER_CLIENT_PER_HOUR,
  perHour: SANDBOX_CREATES_PER_HOUR
};

const newPassword = () => randomBytes(24).toString('base64url');

export class DemoSandboxService {
  constructor(
    private readonly auth: BetterAuth,
    private readonly em: () => EntityManager,
    private readonly options: {
      enabled: boolean;
      hmacSecretKey: string;
      visitsUrl: string | undefined;
      log: (message: string, meta?: Record<string, unknown>) => void;
      now?: () => Date;
      /** The limits; the constants in @launch-clinic/core unless a test says otherwise. */
      limits?: Partial<typeof DEFAULT_LIMITS>;
    }
  ) {
    this.limits = { ...DEFAULT_LIMITS, ...options.limits };
  }

  private readonly limits: typeof DEFAULT_LIMITS;
  private now = () => this.options.now?.() ?? new Date();

  private save = (row: Row, values: Partial<Row>) =>
    this.em().nativeUpdate(DemoSandbox, { id: row.id }, values);

  get lifetimeMinutes(): number {
    return this.limits.lifetimeMinutes;
  }

  get enabled(): boolean {
    return this.options.enabled && Boolean(this.options.visitsUrl);
  }

  /** A keyed digest of the visitor's address: never stored in the clear. */
  clientKey(address: string): string {
    return createHmac('sha256', this.options.hmacSecretKey)
      .update(`demo-sandbox:${address}`)
      .digest('hex')
      .slice(0, 32);
  }

  // ---- making one ---------------------------------------------------------

  /**
   * Makes a sandbox and signs the visitor in as `role`. Throws
   * DemoSandboxLimitError when this visitor (or everyone together) has made
   * too many in the last hour.
   */
  async start(input: {
    role: SandboxRole;
    clientAddress: string;
    userAgent?: string;
  }): Promise<StartedSandbox> {
    if (!this.enabled)
      throw new DemoSandboxDisabledError('Demo sandboxes are switched off.');
    const row = await this.reserve(this.clientKey(input.clientAddress));
    try {
      const passwords = await this.createPeople(row);
      await this.createClinics(row);
      await postToPeer({
        service: 'visits',
        baseUrl: this.options.visitsUrl!,
        path: '/internal/demo-sandbox/seed',
        body: {
          sandboxId: row.id,
          organizations: {
            maple: row.mapleOrganizationId!,
            harbor: row.harborOrganizationId!
          }
        },
        hmacSecretKey: this.options.hmacSecretKey,
        // Seeding wakes the visits service if it sleeps.
        timeoutMs: 40_000
      });
      row.status = 'live';
      await this.save(row, { status: 'live' });
      const cookies = await this.signIn(
        row,
        input.role,
        passwords[input.role],
        {
          userAgent: input.userAgent
        }
      );
      this.options.log('Demo sandbox created', {
        sandboxId: row.id,
        role: input.role
      });
      return {
        sandboxId: row.id,
        role: input.role,
        expiresAt: row.expiresAt,
        lifetimeMinutes: this.limits.lifetimeMinutes,
        cookies
      };
    } catch (error) {
      // Whatever was made is deleted by the next sweep.
      await this.end([row], 'failed');
      throw error;
    }
  }

  /**
   * Checks the limits and writes the registry row, under a lock so two
   * presses at once cannot both slip under a limit. Ends the oldest live
   * sandboxes when the cap is reached.
   */
  private async reserve(clientKey: string): Promise<Row> {
    const now = this.now();
    const hourAgo = new Date(now.getTime() - HOUR);
    const em = this.em();
    let overflow: Row[] = [];
    const row = await em.transactional(async (tx) => {
      await tx.getConnection().execute(
        'select pg_advisory_xact_lock(?)',
        [
          // One lock for every sandbox creation; they are rare and quick.
          918_273_645
        ]
      );
      const mine = await tx.find(
        DemoSandbox,
        { clientKey, createdAt: { $gt: hourAgo } },
        { orderBy: { createdAt: 'ASC' }, fields: ['id', 'createdAt'] }
      );
      if (mine.length >= this.limits.perClientPerHour)
        throw new DemoSandboxLimitError(
          `You have started ${mine.length} sandboxes in the last hour. Try again later.`,
          Math.ceil((mine[0].createdAt.getTime() + HOUR - now.getTime()) / 1000)
        );
      const everyone = await tx.count(DemoSandbox, {
        createdAt: { $gt: hourAgo }
      });
      if (everyone >= this.limits.perHour)
        throw new DemoSandboxLimitError(
          'A lot of people are trying the demo right now. Try again in a few minutes.',
          300
        );
      const live = await tx.find(
        DemoSandbox,
        { status: { $in: ['live', 'creating'] } },
        { orderBy: { createdAt: 'ASC' } }
      );
      overflow = live.slice(
        0,
        Math.max(0, live.length - this.limits.maxLive + 1)
      );
      return tx.create(DemoSandbox, {
        id: randomUUID(),
        createdAt: now,
        updatedAt: now,
        status: 'creating',
        expiresAt: new Date(
          now.getTime() + this.limits.lifetimeMinutes * MINUTE
        ),
        clientKey
      });
    });
    if (overflow.length) await this.end(overflow, 'evicted');
    return row;
  }

  private async createPeople(row: Row): Promise<Record<SandboxRole, string>> {
    const short = row.id.slice(0, 8);
    const passwords = {} as Record<SandboxRole, string>;
    await withAuthEncryptionPolicy(async () => {
      const { internalAdapter, password } = await this.auth.$context;
      for (const role of Object.keys(PEOPLE) as SandboxRole[]) {
        const person = PEOPLE[role];
        passwords[role] = newPassword();
        const user = await internalAdapter.createUser(
          {
            email: `${person.local}.${short}@${SANDBOX_EMAIL_DOMAIN}`,
            name: `${person.firstName} ${person.lastName}`,
            firstName: person.firstName,
            lastName: person.lastName,
            emailVerified: true
          },
          { method: 'admin' }
        );
        const column = (
          {
            maple: 'mapleUserId',
            harbor: 'harborUserId',
            both: 'bothUserId'
          } as const
        )[role];
        row[column] = user.id;
        await this.save(row, { [column]: user.id });
        await internalAdapter.linkAccount({
          userId: user.id,
          providerId: 'credential',
          accountId: user.id,
          password: await password.hash(passwords[role])
        });
      }
    });
    return passwords;
  }

  private async createClinics(row: Row): Promise<void> {
    const short = row.id.slice(0, 8);
    await withAuthEncryptionPolicy(async () => {
      for (const key of ['maple', 'harbor'] as const) {
        const clinic = CLINICS[key];
        // With `userId` and no session this is a server action, allowed even
        // when visitors may not create clinics (DEMO_LOCKED). The owner is
        // that clinic's front desk; the nurse joins both as an editor, as in
        // the shared demo.
        const created = await this.auth.api.createOrganization({
          body: {
            name: clinic.name,
            slug: `${clinic.slug}-${short}`,
            userId: key === 'maple' ? row.mapleUserId! : row.harborUserId!,
            metadata: { demoSandbox: row.id }
          }
        });
        if (!created?.id)
          throw new Error(
            `Could not create the sandbox clinic ${clinic.name}.`
          );
        const column =
          key === 'maple' ? 'mapleOrganizationId' : 'harborOrganizationId';
        row[column] = created.id;
        await this.save(row, { [column]: created.id });
        await this.auth.api.addMember({
          body: {
            userId: row.bothUserId!,
            organizationId: created.id,
            role: 'editor' as 'owner'
          }
        });
      }
    });
  }

  /** Signs in as one of the sandbox's people and returns the session cookie. */
  private async signIn(
    row: Row,
    role: SandboxRole,
    password: string,
    context: { userAgent?: string }
  ): Promise<string[]> {
    const userId = userIdFor(row, role)!;
    return withAuthEncryptionPolicy(async () => {
      const { internalAdapter } = await this.auth.$context;
      const user = await internalAdapter.findUserById(userId);
      if (!user) throw new Error('The sandbox sign-in is missing.');
      const { headers, response } = await this.auth.api.signInEmail({
        body: { email: user.email, password, rememberMe: false },
        headers: new Headers(
          context.userAgent ? { 'user-agent': context.userAgent } : {}
        ),
        returnHeaders: true
      });
      // Starts in that person's clinic. The session's own lifetime is left
      // to Better Auth (it renews sessions in use); the sandbox's end is
      // enforced by the sweep, which deletes every session in it.
      await internalAdapter.updateSession(response.token, {
        activeOrganizationId: clinicFor(row, role)
      });
      return headers.getSetCookie();
    });
  }

  // ---- while it lives ------------------------------------------------------

  /** The sandbox the signed-in person belongs to, if they are in one that is live. */
  async current(
    headers: Headers
  ): Promise<(SandboxInfo & { row: Row }) | null> {
    const session = await withAuthEncryptionPolicy(() =>
      this.auth.api.getSession({ headers })
    );
    const userId = session?.user?.id;
    if (!userId || !isSandboxEmail(session.user.email)) return null;
    const row = await this.em().findOne(DemoSandbox, {
      status: 'live',
      $or: [
        { mapleUserId: userId },
        { harborUserId: userId },
        { bothUserId: userId }
      ]
    });
    if (!row || row.expiresAt <= this.now()) return null;
    return {
      row,
      sandboxId: row.id,
      role: roleOf(row, userId)!,
      expiresAt: row.expiresAt,
      lifetimeMinutes: this.limits.lifetimeMinutes
    };
  }

  /** Signs the visitor in as another of the same sandbox's three people. */
  async switchRole(
    headers: Headers,
    role: SandboxRole,
    userAgent?: string
  ): Promise<StartedSandbox> {
    const found = await this.current(headers);
    if (!found) throw new DemoSandboxNotFoundError('You are not in a sandbox.');
    const userId = userIdFor(found.row, role)!;
    // The sandbox's passwords are never kept: a switch gives the person a new
    // one and signs in with it.
    const password = newPassword();
    await withAuthEncryptionPolicy(async () => {
      const ctx = await this.auth.$context;
      await ctx.internalAdapter.updatePassword(
        userId,
        await ctx.password.hash(password)
      );
    });
    const cookies = await this.signIn(found.row, role, password, { userAgent });
    // The old session is no use any more.
    await withAuthEncryptionPolicy(async () => {
      const old = await this.auth.api.getSession({ headers });
      if (old?.session?.token)
        await (
          await this.auth.$context
        ).internalAdapter.deleteSession(old.session.token);
    });
    return {
      sandboxId: found.sandboxId,
      role,
      expiresAt: found.expiresAt,
      lifetimeMinutes: this.limits.lifetimeMinutes,
      cookies
    };
  }

  // ---- ending and deleting ---------------------------------------------------

  /** Marks sandboxes ended and signs out everyone in them. */
  private async end(rows: Row[], reason: string): Promise<void> {
    const em = this.em();
    const now = this.now();
    for (const row of rows) {
      await em.nativeUpdate(
        DemoSandbox,
        { id: row.id, status: { $in: ['creating', 'live'] } },
        { status: 'ended', endedAt: now, endReason: reason }
      );
      await this.signOutEveryone(row);
    }
    if (rows.length)
      this.options.log('Demo sandboxes ended', { count: rows.length, reason });
  }

  private async signOutEveryone(row: Row): Promise<void> {
    await withAuthEncryptionPolicy(async () => {
      const { internalAdapter } = await this.auth.$context;
      for (const userId of userIdsOf(row))
        await internalAdapter.deleteUserSessions(userId);
    });
  }

  /**
   * For the sweep: ends every sandbox whose time is up (and any whose making
   * was cut short), and lists the ended ones that still have data, oldest
   * first.
   */
  async due(limit = SANDBOX_PURGES_PER_SWEEP): Promise<DueSandbox[]> {
    const now = this.now();
    const em = this.em();
    const expired = await em.find(DemoSandbox, {
      status: 'live',
      expiresAt: { $lte: now }
    });
    await this.end(expired, 'expired');
    const stuck = await em.find(DemoSandbox, {
      status: 'creating',
      createdAt: { $lte: new Date(now.getTime() - CREATING_GRACE_MS) }
    });
    await this.end(stuck, 'failed');
    const ended = await this.em().find(
      DemoSandbox,
      { status: 'ended' },
      { orderBy: { endedAt: 'ASC' }, limit }
    );
    return ended.map((row) => ({
      sandboxId: row.id,
      organizationIds: organizationIdsOf(row),
      userIds: userIdsOf(row)
    }));
  }

  /**
   * Deletes an ended sandbox's sign-ins and clinics, after every other service
   * has deleted its rows, and records the purge on the registry row.
   */
  async purge(
    sandboxId: string,
    report: Record<string, PurgeCounts>
  ): Promise<PurgeCounts> {
    const em = this.em();
    const row = await em.findOne(DemoSandbox, { id: sandboxId });
    if (!row) throw new DemoSandboxNotFoundError('No such sandbox.');
    if (row.status === 'purged') return row.purgeReport?.iam ?? {};
    if (row.status !== 'ended')
      throw new DemoSandboxNotFoundError('That sandbox has not ended.');
    // No one may be signed in while the accounts go.
    await this.signOutEveryone(row);
    const organizationIds = organizationIdsOf(row);
    const userIds = userIdsOf(row);
    const teams = organizationIds.length
      ? await em.find(
          Team,
          { organizationId: { $in: organizationIds } },
          { fields: ['id'] }
        )
      : [];
    const rows = await purgeRows(em, [
      {
        property: 'teamId',
        values: teams.map((team) => team.id)
      },
      { property: 'organizationId', values: organizationIds, tenant: true },
      // Members and team members carry `userId`; sessions and accounts a
      // `user` relation.
      { property: 'userId', values: userIds },
      { property: 'user', values: userIds },
      { property: 'id', values: organizationIds, only: ['Organization'] },
      { property: 'id', values: userIds, only: ['User'] }
    ]);
    await em.nativeUpdate(
      DemoSandbox,
      { id: row.id },
      {
        status: 'purged',
        purgedAt: this.now(),
        clientKey: null,
        purgeReport: { ...report, iam: rows }
      }
    );
    this.options.log('Demo sandbox deleted', {
      sandboxId,
      rows: Object.values(rows).reduce((sum, count) => sum + count, 0)
    });
    return rows;
  }
}
