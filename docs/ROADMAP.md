# Delivery roadmap

## Milestone 0 — repository foundation

- [x] Establish repository and core project documentation.
- [x] Establish pnpm workspace and backend package baseline.
- [x] Define initial relational data model.
- [x] Validate dependencies, Prisma schema and API build in CI.

## Milestone 1 — API and data foundation

- [x] Generate NestJS application and health endpoint.
- [ ] Configure PostgreSQL and PostGIS migrations.
- [ ] Add configuration validation and structured logging.
- [x] Add API build and typecheck to CI.

## Milestone 2 — identity and device enrollment

- [ ] Authentication, MFA and role model.
- [ ] Owner verification and auditable device enrollment.
- [x] Add Android Device Admin receiver and Device Owner location-control proof-of-concept source.
- [ ] Device revocation and account recovery.
- [ ] Generate React Native Android project and validate managed-device provisioning on a clean test device.

## Milestone 3 — authorised location pipeline

- [x] Add native Android foreground location-service implementation source.
- [x] Add Android Keystore-backed device credential storage.
- [x] Add device-authenticated location ingestion API.
- [ ] Connect the native service to the generated React Native application.
- [ ] Add runtime permission and disclosure screens.
- [ ] Add FCM command delivery with owner authorisation, expiry and replay protection.
- [ ] Add durable offline queue, retry/backoff and delivery acknowledgements.
- [ ] Add accuracy, capture/receipt timestamps and stale-location handling.
- [ ] Add PostGIS queries and authorised map feed.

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

Roadmap checkboxes indicate source or workflow work only; they do not imply a production-ready, device-tested feature.
