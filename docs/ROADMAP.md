# Delivery roadmap

## Milestone 0 — repository foundation

- [x] Establish repository and core project documentation.
- [x] Establish pnpm workspace and backend package baseline.
- [x] Define initial relational data model.
- [ ] Validate dependencies, Prisma schema and API build locally.

## Milestone 1 — API and data foundation

- [ ] Generate NestJS application and health endpoint.
- [ ] Configure PostgreSQL and PostGIS migrations.
- [ ] Add configuration validation and structured logging.
- [ ] Add automated unit tests and CI.

## Milestone 2 — identity and device enrollment

- [ ] Authentication, MFA and role model.
- [ ] Owner verification and auditable device enrollment.
- [ ] Android managed-device provisioning proof of concept.
- [ ] Device revocation and account recovery.

## Milestone 3 — authorised location pipeline

- [ ] Android location permission and foreground-service implementation.
- [ ] Device-authenticated location ingestion.
- [ ] Accuracy, capture/receipt timestamps and stale-location handling.
- [ ] PostGIS queries and authorised map feed.

## Milestone 4 — VIGIL Command

- [ ] React dashboard shell and role-aware navigation.
- [ ] Google Maps integration with restricted keys.
- [ ] Incident and device views.
- [ ] Real-time updates and connection status.

## Milestone 5 — evidence and investigations

- [ ] Private Cloudflare R2 integration.
- [ ] SHA-256 integrity verification and metadata.
- [ ] Incident workflow, audit trail and evidence export.
- [ ] Chain-of-custody review and access controls.

## Milestone 6 — hardening and pilot

- [ ] Security assessment and privacy impact review.
- [ ] Device compatibility and battery/performance testing.
- [ ] Disaster recovery, backups, monitoring and alerting.
- [ ] Controlled pilot with documented authority and consent.
