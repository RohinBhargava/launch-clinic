# Incident response

1. **Declare.** Whoever is paged owns the incident until they hand it over.
   Open an incident note (time, alert, what users see).
2. **Stabilize first.** If a deploy started it, roll back (`rollback.md`).
   If a vendor is down, the affected feature degrades (estimates, summaries,
   checkout); say so on the status channel.
3. **Investigate** with `forklaunch observe` (logs, metrics, traces). Every log
   line has `trace_id` and `correlation.id`.
4. **Personal or health data involved?** If data may have been exposed or
   changed by someone who should not have, preserve logs, and notify the
   privacy owner the same day: HIPAA breach notification runs on a 60-day
   clock from discovery.
5. **Close** with a short write-up: timeline, cause, what changes so it does
   not recur. Add an ADR if the fix changes a design decision.
