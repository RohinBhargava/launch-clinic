# Service level objectives

The same objectives, machine-readable: `src/modules/monitoring/slos.json`.

Measured per service over a rolling 30 days from the request metrics every
service exports (`http_requests_total`, `http_errors_total`,
`http_request_duration_ms`). The alerts in `src/modules/monitoring/alerts.json`
fire well before an objective is at risk.

| Service | Availability (non-5xx share of requests) | Latency (p95) | Notes |
| --- | --- | --- | --- |
| iam (sign-in, sessions) | 99.9% | 500 ms | Everything else depends on it |
| visits (visits, patients) | 99.9% | 800 ms | Excludes the visit summary, which waits on the model |
| visits: visit summary | 99.0% | 15 s | Model gateway call |
| cac (coding checks) | 99.5% | 1.5 s | |
| pricing | 99.9% | 300 ms | |
| reminders (API) | 99.5% | 800 ms | |
| reminders (delivery) | 99% of due reminders sent within 30 min | n/a | `worker_jobs_total`, `worker_dead_letter_jobs` |
| assistant | 99.0% | 20 s | Model calls |
| ecommerce (shop, checkout) | 99.9% | 1 s | Checkout waits on Stripe/PayPal |

Error budget: 0.1% of requests a month at 99.9%. When a service has spent
its budget, feature work on it stops until the cause is fixed.
