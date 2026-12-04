import { Migration } from '@mikro-orm/migrations';

// The coding audit trail and the record history are append-only for the
// application: no row is ever changed, and the application's database login
// can delete no audit event at all. A history row can be deleted only in the
// same transaction as the audit event recording that delete (erasure), which
// is what marks that one row deletable, for that transaction only. Rows past
// six years (the HIPAA documentation period) are disposed of by a separate
// archiver login (member of phi_audit_archiver), never by the application.
export class Migration20261204130000 extends Migration {
  override name = 'Migration20261204130000';

  override up(): void {
    // The archiver login group: the only logins the audit tables let delete a
    // row, and only past six years. The application's own login is never a
    // member. Creating it needs CREATEROLE; without it the tables simply stay
    // append-only for everyone, and the role is made by an administrator
    // (USER-ACTIONS.md).
    this.addSql(
      `do $$ begin if not exists (select 1 from pg_roles where rolname = 'phi_audit_archiver') then create role phi_audit_archiver nologin; end if; exception when insufficient_privilege then raise notice 'phi_audit_archiver role not created: insufficient privilege'; end $$;`
    );
    this.addSql(
      `create or replace function "phi_audit_event_append_only_fn"() returns trigger as $$ begin if tg_op = 'DELETE' and old.occurred_at < now() - interval '6 years' and exists (select 1 from pg_auth_members m join pg_roles r on r.oid = m.roleid join pg_roles u on u.oid = m.member where r.rolname = 'phi_audit_archiver' and u.rolname = session_user) then return old; end if; raise exception 'phi_audit_event rows cannot be changed or deleted'; end; $$ language plpgsql;`
    );
    this.addSql(
      `create or replace function "phi_audit_event_marks_history_delete_fn"() returns trigger as $$ begin if new.action = 'delete' and new.entity_type = 'PhiRecordHistory' then perform set_config('app.audited_history_deletes', coalesce(current_setting('app.audited_history_deletes', true), '') || ',' || new.record_id, true); end if; return new; end; $$ language plpgsql;`
    );
    // An empty audit table (a new database) gets its retention index here;
    // an existing one gets it built concurrently by Migration20261204130001.
    this.addSql(
      `do $$ begin if not exists (select 1 from "phi_audit_event" limit 1) then create index if not exists "phi_audit_event_occurred_at_index" on "phi_audit_event" ("occurred_at"); end if; end $$;`
    );
    this.addSql(`drop trigger if exists "marks_history_delete" on "phi_audit_event";`);
    this.addSql(
      `create trigger "marks_history_delete" AFTER INSERT on "phi_audit_event" for each ROW execute function "phi_audit_event_marks_history_delete_fn"();`
    );
    this.addSql(
      `create or replace function "phi_record_history_append_only_fn"() returns trigger as $$ begin if tg_op = 'DELETE' and (position(',' || old.id::text || ',' in coalesce(current_setting('app.audited_history_deletes', true), '') || ',') > 0 or (old.created_at < now() - interval '6 years' and exists (select 1 from pg_auth_members m join pg_roles r on r.oid = m.roleid join pg_roles u on u.oid = m.member where r.rolname = 'phi_audit_archiver' and u.rolname = session_user))) then return old; end if; raise exception 'phi_record_history rows cannot be changed, or deleted without an audit event'; end; $$ language plpgsql;`
    );
    this.addSql(`drop trigger if exists "append_only" on "phi_record_history";`);
    this.addSql(
      `create trigger "append_only" BEFORE UPDATE OR DELETE on "phi_record_history" for each ROW execute function "phi_record_history_append_only_fn"();`
    );
  }

  override down(): void {
    this.addSql(`drop index if exists "phi_audit_event_occurred_at_index";`);
    this.addSql(`drop trigger if exists "append_only" on "phi_record_history";`);
    this.addSql(`drop function if exists "phi_record_history_append_only_fn"();`);
    this.addSql(`drop trigger if exists "marks_history_delete" on "phi_audit_event";`);
    this.addSql(`drop function if exists "phi_audit_event_marks_history_delete_fn"();`);
    this.addSql(
      `create or replace function "phi_audit_event_append_only_fn"() returns trigger as $$ begin raise exception 'phi_audit_event rows cannot be changed or deleted'; end; $$ language plpgsql;`
    );
  }
}
