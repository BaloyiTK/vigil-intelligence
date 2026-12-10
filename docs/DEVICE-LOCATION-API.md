# Device enrollment and location ingestion

## Owner-authenticated enrollment
POST /api/devices/enroll

Headers:
- Authorization: Bearer <Firebase-ID-token>
- Content-Type: application/json

Example body:
{"platform":"ANDROID","displayName":"Owner Android phone"}

The API verifies the Firebase ID token server-side, requires a verified email and (by default) an MFA sign-in claim, and associates the Firebase UID with the owner record. Identity resolution uses the Firebase UID first. A verified email can link a legacy owner record only when that record has no Firebase UID; an account already linked to a different Firebase UID is rejected with HTTP 409. This prevents an email match from silently transferring an established owner identity.
The API then creates an active device record and returns device metadata plus deviceToken, a cryptographically random per-device secret shown only in this response. A client must treat HTTP 409 during owner linking as a hard identity conflict and must not retry by changing the submitted email or creating a second owner identity.
Only the SHA-256 hash of the device token is persisted. The client must immediately place the raw token in Android Keystore-backed encrypted storage and must not log it, include it in analytics, or expose it to the dashboard. If the response is lost, revoke the device credential and enroll again; the API cannot recover the original secret.
Firebase Admin configuration is required on the API: FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY. REQUIRE_OWNER_MFA defaults to true; set it to false only in a non-production development environment. Configure MFA in Firebase Authentication as well. The app must obtain the ID token through Firebase Authentication; never collect Firebase passwords in the VIGIL API.

## Device location ingestion
POST /api/devices/:deviceId/location

Headers:
- Content-Type: application/json
- X-Vigil-Device-Token: <device-specific-secret>

Example request:
{"eventId":"android-install-uuid:00000042","latitude":-26.2041,"longitude":28.0473,"accuracyMeters":12.5,"source":"FUSED","capturedAt":"2026-12-10T13:30:00.000Z"}

Optional numeric fields are altitudeMeters, speedMps and headingDegrees. Valid sources are GNSS, NETWORK, FUSED and UNKNOWN.
Successful submissions return HTTP 202 with accepted, duplicate and eventId. Replayed event IDs for the same device are idempotently acknowledged. Reusing an event ID for another device returns HTTP 409. Invalid payloads return HTTP 400; missing, invalid, revoked or inactive device credentials return HTTP 401.

## Remaining release requirements
- Add an owner-facing device list, revoke and token-rotation workflow.
- Integrate Firebase Authentication and secure credential provisioning into the Android client.
- Add rate limiting, request-size limits, durable offline retry and automated API tests.
- Apply the SQL migration before deploying the new Prisma schema.
- Remote location activation is not implemented by this endpoint. It will require an auditable owner-authorised incident action, an expiring command, FCM delivery and a Device Owner-capable Android agent.

A device that is offline or powered off cannot receive a remote command or send a fresh location. This is an implementation milestone, not a production-ready investigation system.