# VIGIL Mobile

React Native Android-first client for VIGIL Intelligence.

## Current implementation slice

- React Native 0.76.5 TypeScript package and app entry point.
- Initial device-protection screen with enrollment status, location disclosure, and explicit start/stop controls.
- Typed JavaScript interface for the Android native agent.
- Kotlin React Native module and package for Device Owner checks, Android Location Services control, and foreground location service controls.
- Android Keystore-backed device credential storage and authenticated location ingestion source are present in the Android source tree.

## Important integration status

This is **not yet a buildable Android application**. The generated React Native CLI Android project files (Gradle settings/build files, wrapper, MainActivity, MainApplication, resources and the real AndroidManifest.xml) still need to be generated and committed. The current AndroidManifest.vigil.xml is a merge reference, not an installable manifest.

The React Native app must register VigilAgentPackage in MainApplication.kt, merge the declarations in AndroidManifest.vigil.xml, include AndroidX Core for NotificationCompat, and use application ID com.vigil.mobile.

The API currently accepts authenticated device location events, but it does not yet provide a secure user-authenticated device enrollment/token-issuance endpoint. Consequently, the native credential store cannot yet be populated by a production enrollment flow, and location reporting will not start until that secure flow exists. Do not put device tokens in source code, app configuration, or manual user-facing fields.

## Local development target

Use React Native CLI / bare Android, not Expo Go. After the native project is generated:

~~~bash
pnpm install
pnpm --filter @vigil/mobile start
pnpm --filter @vigil/mobile android
~~~

A physical Android device or emulator with Android Enterprise Device Owner provisioning is required to validate the managed-device features. Device Owner provisioning is user-visible and normally requires a clean test device. Do not use a personal device containing data you need to keep.

## Release blockers

- Generate and commit the full React Native CLI Android project.
- Complete MainApplication package registration and manifest merge.
- Implement authenticated owner sign-in, device enrollment, one-time device credential issuance and token rotation in the API.
- Add durable offline location queue and retry/backoff.
- Add automated Android build/instrumentation tests.
- Verify Device Owner provisioning and location behaviour on a physical test device.
