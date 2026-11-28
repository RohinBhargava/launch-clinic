# PostgreSQL service storage

This service owns one table, `fee_schedule`, created by SQLx migrations in this folder. Use a separate database for each service: the migration ledger and table names are local to that database.

1. Provision PostgreSQL and a restricted runtime login with neither superuser, BYPASSRLS nor role-management privileges. Give a separate migration login schema ownership.
2. Set `MIGRATION_DATABASE_URL` and `TENANT_ID`, then run `make migrate` from this service. It applies the migrations and loads the sample fee schedule (fictional numbers) for that tenant. Running it again changes nothing. Grant the runtime role SELECT/INSERT/UPDATE/DELETE on `fee_schedule` through provisioning.
3. Set `DATABASE_URL` and the same `TENANT_ID`, then run `make run`. Remote PostgreSQL requires verified TLS. `DATABASE_ALLOW_PLAINTEXT_DEVELOPMENT=true` explicitly permits plaintext development networking, including local Docker service names.

The framework validates connections and the transaction-local tenant context. SQL includes explicit tenant predicates and the table has forced row-level security. The fee schedule is reference data, not personal data, so `persistence/entities/stored_fee.rs` classifies every member as `none` and nothing is encrypted. `persistence/compliance_schema.rs` compiles that exact entity source to produce the build output `.forklaunch/compliance.json`.

HTTP health queries this repository; unavailable storage returns a failure instead of reporting zero rows. Startup never runs migrations.
