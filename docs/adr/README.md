# Architecture decision records

One file per decision that would be expensive to reverse: what was decided,
why, and what it costs. Numbered in order; a superseded record stays and
points to the one that replaced it.

| ADR | Decision | Status |
| --- | --- | --- |
| [0001](0001-service-per-domain.md) | One service per domain, each with its own database | Accepted |
| [0002](0002-field-level-encryption.md) | Field-level encryption for personal and health data | Accepted |
| [0003](0003-database-backed-reminder-queue.md) | Reminders queue in Postgres, not a broker | Accepted |
