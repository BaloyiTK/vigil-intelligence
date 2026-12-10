# Owner device management API

All endpoints below require a Firebase ID token in the Authorization bearer header. The API verifies token revocation, verified email, and the Firebase MFA sign-in claim according to `REQUIRE_OWNER_MFA`.

## List enrolled devices

`GET /devices`

Returns only devices belonging to the authenticated Firebase owner. The response includes device ID, platform, status, display name, enrollment time, last-seen time, and record timestamps. It never returns device credential hashes or raw credentials.

## Revoke a device

`DELETE /devices/:deviceId`

Revocation is owner-scoped and audited. The API changes the device status to `REVOKED` and clears its credential hash in the same database transaction as the audit record. Subsequent location uploads using that credential are rejected.

Revocation is permanent for that enrollment record. Re-enrol the device through the normal owner-authenticated flow if it is later recovered and trusted again.

## Rotate a device credential

`POST /devices/:deviceId/rotate-token`

Creates a new random 256-bit credential, stores only its SHA-256 hash, and audits the rotation in one transaction. The old credential becomes invalid immediately. The raw replacement is returned once and must be handed directly to the Android Keystore bridge. If the device is unavailable, revoke it instead of rotating a credential that cannot be securely installed.

## Security properties

- Every operation is authenticated with Firebase and requires MFA by default.
- Device IDs are always scoped to the authenticated owner; guessing another owner's ID does not grant access.
- Revocation and rotation are atomic with their audit events.
- Raw device credentials are returned only during enrollment or explicit rotation and are never included in device-list responses.
- Location uploads remain authenticated by the device-specific credential, so revocation immediately disables further uploads.
