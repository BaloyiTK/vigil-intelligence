# Development setup

## Prerequisites

- Node.js 22 LTS or newer compatible with the selected React Native toolchain.
- pnpm 10.
- PostgreSQL with PostGIS available.
- Android Studio, Android SDK and a physical Android test device for device-management work.
- Java version required by the React Native Android template selected for the mobile milestone.

## Initial setup

1. Clone the repository.
2. Run `pnpm install` from the repository root.
3. Copy `.env.example` to `.env` and configure a local PostgreSQL database.
4. Create the development database and enable PostGIS: `CREATE EXTENSION IF NOT EXISTS postgis;`.
5. Run `pnpm db:validate` and `pnpm db:generate`.
6. Start the API with `pnpm dev:api`.

The mobile and web application folders are placeholders until their native and dashboard scaffolds are added in their respective milestones. Do not create production credentials in local examples or commit real `.env` files.

## Local services

Use local PostgreSQL and Redis for development. Cloudflare R2 should use a dedicated development bucket with private access. Keep development, staging and production accounts and keys separate.

## Quality gates

Before each milestone is considered complete:

- Run formatting and type checks.
- Run unit and integration tests for changed modules.
- Validate Prisma schema and migrations against a disposable development database.
- Review authentication, authorisation, audit logging and sensitive-data handling.
- Confirm no secrets, personal location data or real evidence files were committed.
