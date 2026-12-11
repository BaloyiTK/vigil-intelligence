# Delivery roadmap

Status reviewed: 2026-12-11.

**Active milestone: Milestone 2 — identity and device enrollment.**

Enrollment and owner-device API PRs #4 and #5 have merged to main. Mobile client, Spark MFA and location work remains in open, stacked PRs. The live Render API is still on `feat/expo-dev-client-android` at commit `135010cf`. Firebase email/password and Spark TOTP client/API code is in draft PR #11 and is not deployed. `OWNER_MFA_ENCRYPTION_KEY` is now saved in Render; it was saved without triggering a deploy and will take effect on the next deployment.

Status markers:
- `[x]` Source or workflow exists in the current implementation branch.
- `[~]` Partially implemented or present only in an open PR; integration or verification remains.
- `[ ]` Not implemented or not validated.

## Milestone 0 — repository foundation

- [x] Establish repository and core project documentation.
- [x] Establish pnpm workspace and backend package baseline.
- [x] Define initial relational data model.
- [x] Validate dependencies, Prisma schema and API build in CI.

## Milestone 1 — API and data foundation

- [~] PostgreSQL datasource and Prisma migrations exist and are checked by CI; Render has a `DATABASE_URL`. The live migration state has not been reverified. PostGIS extensions, spatial columns and spatial queries are not implemented.
- [ ] Add configuration validation and structured logging.
- [x] Add API build and typecheck to CI. The latest API/database job passed; the Android debug-build job failed while Maven Central returned HTTP 429 fetching a Kotlin Gradle plugin dependency.

## Milestone 2 — identity and device enrollment

- [~] Firebase email/password, verified-email handling and Spark-compatible TOTP source are in draft PR #11. A complete role/permission model and live deployment remain outstanding.
- [~] Owner verification and enrollment API source from PR #4 is merged to main. Spark MFA integration is in draft PR #11; audit coverage and end-to-end enrollment validation remain outstanding.
- [~] Device revocation and rotation API source from PR #5 is merged to main. The mobile UI remains open in PR #6; it is wired to the merged API in draft PR #11, but neither that integration nor the MFA guard is live in Render. Recovery is administrator-led and out of band; there is no self-service recovery flow.
- [x] Add Android Device Admin receiver and Device Owner location-control proof-of-concept source.
- [x] Generate the React Native Android/Expo client and connect the native-agent source in the open PR stack. Clean-device Device Owner provisioning and physical-device validation remain outstanding.

## Milestone 3 — authorised location pipeline

- [x] Add native Android foreground location-service implementation source.
- [x] Add Android Keystore-backed device credential storage source.
- [x] Add device-authenticated location-ingestion API source.
- [~] Connect the native service to the React Native client and provide runtime permission and location-disclosure screens. This source is in the open PR stack; a merged APK and physical end-to-end test are still outstanding.
- [ ] Add FCM command delivery with owner authorisation, expiry and replay protection.
- [~] Durable offline queue and retry source is in open PR #8, but it is not included in the live Render branch or the PR #11 branch stack.
- [~] Location accuracy and capture-time fields exist in source. Receipt-time and stale-location behavior still need review and end-to-end validation.
- [ ] Add PostGIS queries and an authorised map feed.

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

## Integration and validation snapshot

- PRs #4 and #5 are merged to main. Open work remains stacked: PR #6 is still based on the #4 feature branch; PR #7 depends on #6; PRs #8 and #9 depend on #7; PR #11 depends on the #9 branch. PR #5 code is merged to main and included in draft PR #11, but not in the Render branch.
- Render service `vigil-api` deploys from `feat/expo-dev-client-android`; the latest live deploy inspected is commit `135010cf`. PR #11 is draft and has not deployed.
- On PR #11 head `d6eed480`, GitHub Actions passed Prisma validation, mobile TypeScript, Expo Android JavaScript export, API typecheck and API build. Android debug build failed during dependency resolution because Maven Central returned HTTP 429.
- No physical Android-device or full Firebase-to-enrollment-to-location end-to-end test has been completed.

A checked source item means implementation exists; it does not claim the feature has merged, deployed, passed physical-device testing, or reached production readiness.
