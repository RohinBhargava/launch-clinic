import type { EntityManager } from '@mikro-orm/core';
import { APIError, createAuthEndpoint, freshSessionMiddleware } from 'better-auth/api';
import type { BetterAuthPlugin } from 'better-auth';
import {
  Account,
  Session,
  TwoFactor,
  User
} from '../../persistence/entities';
import { wrapEmWithTenantContext } from '@forklaunch/core/persistence';
import {
  AUTH_ENCRYPTION_CONTEXT,
  withAuthEncryptionPolicy
} from './authEncryptionPolicy.util';
import { withAuditActor } from './identityAudit.util';

type ForkableOrm = { em: { fork(): EntityManager } };

/** An entity manager bound to the identity-service context every IAM row is sealed under. */
const identityEm = (orm: ForkableOrm): EntityManager =>
  wrapEmWithTenantContext(
    orm.em.fork(),
    AUTH_ENCRYPTION_CONTEXT
  ) as unknown as EntityManager;

export type ClosedAccount = {
  closedAt: Date;
  sessionsEnded: number;
  credentialsRemoved: number;
};

/**
 * Closes a user's account, as the user.
 *
 * At once: every sign-in session ends and the account's credentials (password
 * hash, linked provider tokens) are deleted, so nothing can sign in as them
 * (the endpoint below also removes their clinic and team memberships). The user
 * row and its second-factor secret are stamped `deletedAt`; the scheduled
 * retention run deletes them 30 days later (see the User and TwoFactor
 * retention policies). Every change is written through the unit of work, so
 * the identity audit trail records each one, with the user as the actor, in
 * the same transaction.
 */
export async function closeAccount(
  orm: ForkableOrm,
  userId: string,
  now: Date = new Date()
): Promise<ClosedAccount | null> {
  return withAuthEncryptionPolicy(() =>
    withAuditActor(userId, () =>
      identityEm(orm).transactional(async (em) => {
        const user = await em.findOne(
          User,
          { id: userId },
          { fields: ['id', 'deletedAt'] }
        );
        if (!user) return null;
        if (user.deletedAt) {
          return {
            closedAt: user.deletedAt,
            sessionsEnded: 0,
            credentialsRemoved: 0
          };
        }
        user.deletedAt = now;
        for (const factor of await em.find(
          TwoFactor,
          { user: userId },
          { fields: ['id', 'deletedAt'] }
        ))
          factor.deletedAt = now;
        const sessions = await em.find(Session, { user: userId });
        const accounts = await em.find(Account, { user: userId });
        for (const row of [...sessions, ...accounts]) em.remove(row);
        await em.flush();
        return {
          closedAt: now,
          sessionsEnded: sessions.length,
          credentialsRemoved: accounts.length
        };
      })
    )
  );
}

/** Whether the account was closed: a closed account cannot start a session. */
export async function isAccountClosed(
  orm: ForkableOrm,
  userId: string
): Promise<boolean> {
  const user = await identityEm(orm).findOne(
    User,
    { id: userId },
    { fields: ['id', 'deletedAt'] }
  );
  return Boolean(user?.deletedAt);
}

/**
 * `POST /close-account` under Better Auth's base path. Needs a fresh session
 * (signed in within Better Auth's `freshAge`), so a stolen old cookie cannot
 * close the account. The user comes from that verified session only.
 */
export function accountClosurePlugin(orm: ForkableOrm) {
  return {
    id: 'account-closure',
    endpoints: {
      closeAccount: createAuthEndpoint(
        '/close-account',
        { method: 'POST', use: [freshSessionMiddleware] },
        async (ctx) => {
          const userId = ctx.context.session.user.id;
          // The person leaves every clinic and team first, through Better
          // Auth's adapter (each membership delete is audited, with the
          // person as the actor), then the account is closed.
          const adapter = ctx.context.adapter;
          const membershipsRemoved = await withAuthEncryptionPolicy(() =>
            withAuditActor(userId, async () => {
              let removed = 0;
              for (const model of ['member', 'teamMember'])
                removed += await adapter.deleteMany({
                  model,
                  where: [{ field: 'userId', value: userId }]
                });
              return removed;
            })
          );
          const closed = await closeAccount(orm, userId);
          if (!closed)
            throw new APIError('NOT_FOUND', { message: 'Account not found.' });
          return ctx.json({
            closed: true,
            membershipsRemoved,
            deletesAfterDays: 30,
            closedAt: closed.closedAt.toISOString()
          });
        }
      )
    }
  } satisfies BetterAuthPlugin;
}
