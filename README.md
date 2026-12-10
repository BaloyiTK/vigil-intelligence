# VIGIL Intelligence

VIGIL Intelligence is an Android-first, owner-authorised device location and incident intelligence platform designed to support lawful investigations and evidence handling.

## Project status

The repository now contains the API/database foundation, Kotlin Android agent source, and a generated Expo/React Native Android client with Firebase email/password and Spark TOTP sign-in source. Secure enrollment API work (PR #4) and owner-device API work (PR #5) are merged to main. The mobile owner-device UI remains open in PR #6 and is wired to the API in draft PR #11; dev-client/API URL, offline-queue, and Spark MFA integration work also remains in open PRs. Render still deploys from a separate feature branch without the PR #5 API or PR #11 integration. No physical Android end-to-end test has been completed. See docs/ROADMAP.md for the verified status and dependencies.

## Technology

- Mobile: React Native + TypeScript, with native Kotlin integration for supported Android Enterprise/device-owner capabilities.
- API: NestJS + TypeScript.
- Data: PostgreSQL, Prisma ORM and PostGIS for geospatial queries.
- Web command dashboard: React + TypeScript.
- Maps: Google Maps Platform.
- Object storage: private Cloudflare R2 buckets.
- Identity: Firebase Authentication email/password with VIGIL-issued TOTP MFA on Spark (implementation in draft PR #11).
- Messaging: Firebase Cloud Messaging (FCM); command delivery is still planned.
- Background processing: Redis-backed queues (planned).

## Repository layout

- apps/api — NestJS backend.
- apps/mobile — Expo/React Native Android client with a committed native Android project.
- apps/web — React command dashboard (planned).
- packages/shared — shared contracts and types (planned).
- prisma — Prisma schema and migrations.
- docs — architecture, security and development notes.

## Getting started

See docs/DEVELOPMENT.md for prerequisites and setup. Copy .env.example to .env and supply your own local credentials. Never commit secrets, service-account files, signing keys, or production location data.

## Security principles

- Track only devices enrolled by, and authorised for, their verified owner or an organisation with documented authority.
- Do not expose public live-location maps.
- Enforce least-privilege access and record access to sensitive location and evidence data.
- Treat device location as an investigative lead, not proof of a person's identity.
- Keep evidence objects private; issue short-lived, permission-checked access links.
- Preserve timestamps, accuracy, provenance and tamper-evident audit records.
- Respect Android/iOS platform restrictions. Offline, powered-off, reset or disconnected devices cannot provide guaranteed live location.

## Current milestone

Milestone 2 — identity and device enrollment. Source implementation remains in open PRs and is not yet a single deployed, device-tested system. See docs/ROADMAP.md.