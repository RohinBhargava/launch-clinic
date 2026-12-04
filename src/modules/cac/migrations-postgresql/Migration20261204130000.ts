import { Migration } from '@mikro-orm/migrations';

// The coding audit trail stays append-only: every update and truncate is
// refused, and so is every delete of a row younger than six years. Rows past
// six years (the HIPAA documentation period, counted from when the access
// happened) may now be deleted, which the scheduled retention run does.
//
// The record history (the values a change to a health record replaced) is
// append-only too: no row is ever changed, and a row is deleted only once it
// is six years old (retention) or in the same transaction as the audit event
// that records its delete (erasure). Writing that audit event is what marks
// the one row as deletable, for the rest of that transaction only.
export class Migration20261204130000 extends Migration {
  override name = 'Migration20261204130000';

  override up(): void {
    this.addSql(
      `create or replace function "phi_audit_event_append_only_fn"() returns trigger as $$ begin if tg_op = 'DELETE' and old.occurred_at < now() - interval '6 years' then return old; end if; raise exception 'phi_audit_event rows cannot be changed, or deleted before six years'; end; $$ language plpgsql;`
    );
    this.addSql(
      `create index if not exists "phi_audit_event_occurred_at_index" on "phi_audit_event" ("occurred_at");`
    );
    this.addSql(
      `create or replace function "phi_audit_event_marks_history_delete_fn"() returns trigger as $$ begin if new.action = 'delete' and new.entity_type = 'PhiRecordHistory' then perform set_config('app.audited_history_deletes', coalesce(current_setting('app.audited_history_deletes', true), '') || ',' || new.record_id, true); end if; return new; end; $$ language plpgsql;`
    );
    this.addSql(`drop trigger if exists "marks_history_delete" on "phi_audit_event";`);
    this.addSql(
      `create trigger "marks_history_delete" AFTER INSERT on "phi_audit_event" for each ROW execute function "phi_audit_event_marks_history_delete_fn"();`
    );
    this.addSql(
      `create or replace function "phi_record_history_append_only_fn"() returns trigger as $$ begin if tg_op = 'DELETE' and (old.created_at < now() - interval '6 years' or position(',' || old.id::text || ',' in coalesce(current_setting('app.audited_history_deletes', true), '') || ',') > 0) then return old; end if; raise exception 'phi_record_history rows cannot be changed, or deleted without an audit event'; end; $$ language plpgsql;`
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
    this.addSql(`drop index if exists "phi_audit_event_occurred_at_index";`);
    this.addSql(
      `create or replace function "phi_audit_event_append_only_fn"() returns trigger as $$ begin raise exception 'phi_audit_event rows cannot be changed or deleted'; end; $$ language plpgsql;`
    );
  }
}
