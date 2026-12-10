# Architecture overview

## Product boundary

VIGIL is an owner-authorised device and incident intelligence platform. The initial delivery target is Android. Device enrollment must be transparent and tied to a verified owner or an organisation with documented authority. The platform must not enable covert tracking of unrelated people or public exposure of live device locations.

## Services

- **VIGIL Mobile:** React Native client with native Kotlin modules for Android Enterprise capabilities that are explicitly supported by the OS and available to a properly provisioned Device Owner.
- **VIGIL API:** NestJS API responsible for authentication, authorisation, enrollment, incident workflows, location ingestion and evidence metadata.
- **VIGIL Command:** React web dashboard for authorised owners and investigators.
- **PostgreSQL + PostGIS:** durable relational and geospatial data store. Prisma manages application models; specialised geospatial queries may use parameterised SQL.
- **Cloudflare R2:** private object storage for evidence files. Store object keys and integrity metadata in PostgreSQL, not file bytes.
- **Google Maps Platform:** map rendering and route visualisation. Maps do not collect device location; the enrolled Android client is the location source.
- **Firebase Cloud Messaging:** delivery channel for authenticated, server-authorised device commands. FCM delivery is not guaranteed and commands must expire, be idempotent and be acknowledged.
- **Redis (planned):** queues, rate limiting and short-lived coordination data. PostgreSQL remains the source of truth.

## Location event flow

1. An enrolled device obtains a location through Android APIs under granted permissions and applicable device-management policies.
2. The client sends a signed/authenticated event to the API when connectivity is available.
3. The API validates device enrollment, event shape, timestamps, rate limits and authorization context.
4. The API persists coordinates, accuracy, capture time, receipt time, source and device association.
5. The dashboard receives authorised updates and renders them on Google Maps.

A location event is a device-reported observation, not proof of who possessed the device. Display capture time, receipt time and accuracy. Clearly label stale or unavailable locations. Do not interpolate missing points as if they were observed.

## Evidence flow

The API authorises an upload and issues a short-lived presigned URL for a private R2 object. The client uploads directly to R2. The API verifies the resulting object metadata and records the object key, size, media type, SHA-256 digest, uploader, incident association and timestamps. Downloads require fresh authorisation and short-lived access. Evidence access and export actions are audited.

## Reliability

Devices can be offline, powered off, reset, out of battery or unable to obtain a location. Remote commands can be delayed or never delivered. The UI must report last contact and command state honestly; it must never imply guaranteed live tracking.
