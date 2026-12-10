# VIGIL Mobile

React Native Android-first client for VIGIL Intelligence.

## Current implementation

- React Native 0.76.5 TypeScript package and app entry point.
- Initial device-protection screen with enrollment status, location disclosure, and explicit start/stop controls.
- Typed JavaScript interface for the Android native agent.
- Kotlin React Native module and package for Device Owner checks, Android Location Services control, and foreground location-service controls.
- Native Android Gradle project, Gradle 8.10.2 wrapper, application entry points, manifest, Device Admin receiver, and location foreground-service declarations.
- Android Keystore-backed encrypted storage for per-device API credentials.

## Android integration

The Android project registers VigilAgentPackage in MainApplication.kt. The manifest declares the permissions, Device Admin receiver, and location foreground service. AndroidX Core is included for the service notification.

Build locally with:

~~~bash
pnpm install
pnpm --filter @vigil/mobile typecheck
pnpm --filter @vigil/mobile android
~~~

A successful CI Android build is required before calling this app build-verified.

## Enrollment and security

The API now exposes POST /api/devices/enroll. It requires a verified Firebase ID token and, by default, a Firebase MFA sign-in claim. The API returns a per-device credential once and stores only its SHA-256 hash. Firebase sign-in and the secure transfer of that credential into DeviceCredentialStore are not yet integrated in this mobile client.

Never put device tokens in source code, app configuration, logs, analytics or manual user-facing fields. Do not enable location reporting until the device has completed authenticated enrollment and the credential is securely stored.

Device Owner provisioning is user-visible and normally requires a clean test device. It cannot be silently granted to an ordinary app install.

## Device validation

A physical Android device or emulator with Android Enterprise Device Owner provisioning is required to validate managed-device capabilities. Do not use a personal device containing data you need to keep.

## Remaining release blockers

- Integrate Firebase Authentication and MFA in the mobile client.
- Call the authenticated enrollment endpoint and save its one-time credential through a narrow native bridge into Android Keystore-backed storage.
- Add owner-facing device listing, revocation and token rotation.
- Add durable offline location queue and retry/backoff.
- Add automated API and Android instrumentation tests.
- Verify Device Owner provisioning and location behaviour on a physical test device.
