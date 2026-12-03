# 0001. One service per domain, each with its own database

Status: Accepted

## Context

Launch Clinic covers sign-in and clinics (iam), visits and patients
(visits), medical coding checks (cac), pricing, reminders, the assistant and
the shop (ecommerce). They change at different rates and hold data with
different sensitivity: visits and cac hold health information, ecommerce
holds payment references, pricing holds fee schedules.

## Decision

Each domain is a ForkLaunch service with its own database schema and
migrations. Services call each other over HTTP with HMAC-signed internal
routes (`access: 'internal'`) or forward the caller's session token; no
service reads another service's tables. Tenancy is the organization
(clinic) id, enforced by the framework's tenant filter in every service.

## Consequences

- A breach or bug in one service exposes only that service's data, and each
  service's data classification and retention can be reviewed on its own.
- Cross-service features (a visit's estimate from pricing, its claim check
  from cac) are network calls: they need timeouts, trace propagation and
  idempotency.
- Erasure and export requests fan out to every service
  (`src/modules/client-sdk`).
