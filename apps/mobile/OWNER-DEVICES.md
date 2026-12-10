# Mobile owner device management

The owner device management screen is implemented as a reusable component at `src/OwnerDevicesScreen.tsx`.

## Integration contract

- Render the component only after Firebase Authentication has completed the owner's MFA sign-in.
- Pass the current Firebase ID token as `firebaseIdToken`. Refresh that token through Firebase before rendering after expiry; never persist it in AsyncStorage or log it.
- The screen lists owner-scoped devices, supports server-side revocation, and supports Android credential rotation only.
- Rotation is for a device the owner can physically access. The server invalidates the old token before returning the new token once. The client passes it directly to the native Android module, which stores it using Android Keystore.
- If secure storage fails after rotation, revoke that device from a trusted session. Do not repeatedly rotate or assume the old credential remains valid.
- For a lost or stolen device, revoke it. Do not rotate its token.

## API

- `GET /api/devices`
- `DELETE /api/devices/:deviceId`
- `POST /api/devices/:deviceId/rotate-token`

All endpoints require a verified Firebase owner session and MFA. The API scopes every operation to the authenticated Firebase UID.
