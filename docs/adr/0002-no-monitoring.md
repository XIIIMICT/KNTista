# ADR-0002: Monitoring is out of scope (2026-11-29)

**Status:** Accepted — user decision, 2026-11-29.

## Context

During the 2026-11-29 modernization discussion the question of metrics,
dashboards, log aggregation and alerting was raised. The audit (`AUDIT.md` §11)
also lists open SLO/error-budget questions and notes there is no appointed
owner for database administration or backups. Adding a monitoring stack now
would create configuration without an owner, a data-retention policy or agreed
service targets.

## Decision

Monitoring is **explicitly out of scope** for this modernization. Do not create:

- monitoring/observability documentation or sections in existing docs;
- Prometheus/Grafana/Loki/Alloy/Alertmanager configuration or compose services;
- metrics endpoints, exporters, dashboards, alert rules or notification wiring
  justified by "future monitoring";
- claims that such things exist or are wired into CI.

Health/readiness endpoints and structured request-id logging remain ordinary
application concerns (`docs/API.md`) and are not a monitoring stack.

## Consequences

- `docs/ARCHITECTURE.md` describes deployment topology without monitoring;
  `docs/RUNBOOKS.md` has no monitoring/alert section.
- Nightly CI audits are report-only and surface in the Actions UI; no mail,
  chat or webhook delivery is claimed (`docs/WORKFLOW.md`).
- Backup ownership and RPO/RTO stay open operator questions; the audit's
  figures remain assumptions, not policy.
- Revisiting this decision requires a new dated user decision plus a named
  owner and explicit retention/access rules. Until then, "no monitoring" is the
  correct answer to a request for dashboards or alerts.
