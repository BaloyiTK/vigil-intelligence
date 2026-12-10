# Device management

The owner-authenticated API supports listing enrolled devices, revoking a device, and rotating its device credential.

- `GET /devices`: list the authenticated owner's devices.
- `DELETE /devices/:deviceId`: revoke a device and invalidate its credential.
- `POST /devices/:deviceId/rotate-token`: invalidate the prior credential and return a replacement once.

The mobile app must securely install a rotated credential using Android Keystore. If a device is lost or inaccessible, revoke it instead of rotating its token.
