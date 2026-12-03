# 0003. Reminders queue in Postgres, not a broker

Status: Accepted

## Context

Appointment reminders are a few hundred jobs a day per clinic, created by a
scheduled sweep. Running a broker (Kafka, BullMQ on Redis) adds an always-on
dependency to operate and secure.

## Decision

Reminder jobs are rows in the reminders service's database
(`RemindersEventRecord`), consumed by the reminders worker. The worker takes
bounded batches, retries with exponential backoff and jitter, and keeps jobs
that exhaust their retries as a dead-letter set for inspection and requeue.

## Consequences

- Jobs are as durable as the database and are covered by its backups.
- Throughput is bounded by polling; fine at this volume, revisit past
  roughly a thousand jobs a minute.
- Queue depth and dead-lettered jobs are exported as metrics
  (`worker_queue_depth`, `worker_dead_letter_jobs`) and alerted on.
