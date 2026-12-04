import { Migration } from '@mikro-orm/migrations';

// The record history (the values a change to a health record replaced) is
// append-only for the application: no row is ever changed, and a row is
// deleted only in the same transaction as the audit event that records its
// delete (erasure); writing that audit event is what marks the one row as
// deletable, for that transaction only. Rows past six years are disposed of
// by a separate archiver login (member of phi_audit_archiver), never by the
// application's own login.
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
      `create or replace function "phi_audit_event_marks_history_delete_fn"() returns trigger as $$ begin if new.action = 'delete' and new.entity_type = 'PhiRecordHistory' then perform set_config('app.audited_history_deletes', coalesce(current_setting('app.audited_history_deletes', true), '') || ',' || new.record_id, true); end if; return new; end; $$ language plpgsql;`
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
    this.addSql(`drop trigger if exists "append_only" on "phi_record_history";`);
    this.addSql(`drop function if exists "phi_record_history_append_only_fn"();`);
    this.addSql(`drop trigger if exists "marks_history_delete" on "phi_audit_event";`);
    this.addSql(`drop function if exists "phi_audit_event_marks_history_delete_fn"();`);
  }
}
