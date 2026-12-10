# VIGIL Mobile

React Native 0.76.5 TypeScript package and Android-first owner-authorised device agent.

## Current implementation

- React Native device-protection screen with enrollment status, location disclosure, and explicit start/stop controls.
- Typed JavaScript interface for the Android native agent.
- Kotlin React Native module and package for Device Owner checks, Android Location Services control, and foreground location-service controls.
- Android Keystore-backed AES-GCM encrypted storage for per-device API credentials.
- Authenticated Android enrollment hand-off: POSTs a Firebase ID token to `/api/devices/enroll`, then sends the one-time device credential directly to the native Keystore bridge.
- Credential status and local clear operations exposed through the native bridge.

## Enrollment integration

The mobile enrollment function is `src/enrollment.ts`. Its caller must obtain a Firebase ID token from a Firebase Authentication session after the owner completes the required MFA sign-in, then call `enrollAndroidDevice(firebaseIdToken, displayName)`.

The Firebase sign-in UI/provider itself is not yet configured in this repository. A Firebase Android app, matching package registration, and Firebase client configuration are required before that final authentication screen can be enabled. Never put Firebase Admin service-account credentials in the mobile app.

The API returns the device token once. The enrollment function passes it immediately to the native Android module, which encrypts it with an Android Keystore key. The raw token is not stored in AsyncStorage, plain preferences, logs, or analytics. Android Keystore-backed ciphertext is persisted in app-private preferences.

If the secure-store hand-off fails after server enrollment, the device record must be revoked server-side before retrying. Device listing/revocation endpoints are a remaining server milestone.

## Android limitations

- Device Owner provisioning is user-visible and normally requires a clean test device. It cannot be silently granted to an ordinary app install.
- Location sharing starts only after explicit owner action, granted Android permissions, and successful enrollment.
- Ordinary apps cannot silently switch Android Location Services back on remotely. Managed-device capabilities require valid Device Owner provisioning and supported Android versions.
- Powered-off or offline devices cannot transmit live location.

## Build and validation

```bash
pnpm install
pnpm --filter @vigil/mobile typecheck
pnpm --filter @vigil/mobile android
```

A successful CI Android build is required before calling this app build-verified. A physical Android device or emulator is required to validate Firebase MFA, Keystore persistence, permissions, and Device Owner behaviour.

## Remaining release blockers

- Configure Firebase Authentication and implement the MFA sign-in/enrolment UI.
- Add owner-facing device listing, revocation and token rotation.
- Add durable offline location queue and retry/backoff.
- Add automated API and Android instrumentation tests.
- Verify managed-device provisioning and location behaviour on a physical test device.
