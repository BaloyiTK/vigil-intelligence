# VIGIL Intelligence

VIGIL Intelligence is an Android-first, owner-authorised device location and incident intelligence platform designed to support lawful investigations and evidence handling.

## Project status

The repository now contains the API/database foundation, authenticated device-location ingestion, and an initial Kotlin Android agent source slice for Device Owner location control, encrypted device credentials and foreground location reporting. The React Native shell, enrollment/owner authentication, FCM command path, offline queue, dashboard and evidence workflows are still in progress. The Android Kotlin sources are not yet connected to a generated or device-tested React Native Android project.

## Technology

- Mobile: React Native + TypeScript, with native Kotlin integration for supported Android Enterprise/device-owner capabilities.
- API: NestJS + TypeScript.
- Data: PostgreSQL, Prisma ORM and PostGIS for geospatial queries.
- Web command dashboard: React + TypeScript.
- Maps: Google Maps Platform.
- Object storage: private Cloudflare R2 buckets.
- Messaging: Firebase Cloud Messaging (FCM).
- Background processing: Redis-backed queues (planned).

## Repository layout

- apps/api — NestJS backend.
- apps/mobile — React Native Android client; native Android project to be generated.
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

Milestone 0 — repository foundation. See docs/ROADMAP.md.