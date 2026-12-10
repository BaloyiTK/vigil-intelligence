# VIGIL Mobile

React Native Android-first client for VIGIL Intelligence.

## Current implementation

- React Native 0.76.5 TypeScript package and app entry point.
- Initial device-protection screen with enrollment status, location disclosure, and explicit start/stop controls.
- Typed JavaScript interface for the Android native agent.
- Kotlin React Native module and package for Device Owner checks, Android Location Services control, and foreground location service controls.
- Native Android Gradle project, Gradle 8.10.2 wrapper, application entry points, manifest, Device Admin receiver, and location foreground-service declarations.
- Android Keystore-backed device credential storage and authenticated location ingestion source are present in the Android source tree.

## Android integration

The Android project registers `VigilAgentPackage` in `MainApplication.kt`. The manifest declares the permissions, Device Admin receiver, and location foreground service. AndroidX Core is included for the service notification.

Build locally with:

~~~bash
pnpm install
pnpm --filter @vigil/mobile typecheck
pnpm --filter @vigil/mobile android
~~~

A successful CI Android build is still required before calling this app build-verified.

## Enrollment and security

The API currently accepts authenticated device location events, but it does not yet provide a secure user-authenticated device enrollment/token-issuance endpoint. Consequently, the native credential store cannot yet be populated by a production enrollment flow, and location reporting will not start until that secure flow exists. Do not put device tokens in source code, app configuration, or manual user-facing fields.

Device Owner provisioning is user-visible and normally requires a clean test device. It cannot be silently granted to an ordinary app install.

## Device validation

A physical Android device or emulator with Android Enterprise Device Owner provisioning is required to validate managed-device capabilities. Do not use a personal device containing data you need to keep.

## Remaining release blockers

- Implement authenticated owner sign-in, device enrollment, one-time device credential issuance and token rotation in the API.
- Add durable offline location queue and retry/backoff.
- Add automated Android instrumentation tests.
- Verify Device Owner provisioning and location behaviour on a physical test device.
