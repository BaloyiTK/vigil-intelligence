# VIGIL Android device agent — first native slice

This directory contains the first Kotlin implementation slice for the Android agent. It is not yet a complete React Native application: the RN shell, native bridge, Gradle project, FCM receiver and enrollment service still need to be generated and connected.

## Included

- `VigilDeviceAdminReceiver`: Android Device Admin receiver declaration.
- `DeviceOwnerLocationController`: enables the system Location setting only when the app is Device Owner, on Android 11+.
- `DeviceCredentialStore`: encrypts the per-device API credential using an AES/GCM key held by Android Keystore.
- `DeviceLocationService`: visible foreground service that reads Android location providers and submits observations to the authenticated API endpoint.
- `AndroidManifest.vigil.xml`: manifest declarations to merge into the generated RN Android manifest.
- `vigil_device_admin.xml`: minimal Device Admin metadata; no unrelated device-control policies are requested.

## Required Android app dependencies

When the React Native Android project is generated, add AndroidX Core (for `NotificationCompat`) and use the app's existing Android Gradle Plugin/Kotlin versions. Do not copy a second Gradle wrapper or overwrite the React Native root project.

The app must target a current Android SDK and declare the location foreground-service type. Request fine/coarse location and notification permissions through a user-visible onboarding flow. Background location permission must be requested separately where applicable and only after explaining why it is needed. The foreground service must be started from an allowed, explicit user action or a verified, policy-compliant Device Owner command flow.

## Device Owner provisioning

Device Owner is not silently granted to an ordinary installed app. For a development device, use a clean test device or factory-reset emulator and follow Android Enterprise provisioning. ADB test provisioning (development only) uses:

```bash
adb shell dpm set-device-owner com.vigil.mobile/.VigilDeviceAdminReceiver
```

The package and fully-qualified receiver must match the generated application ID. Do not run this against a personal device containing data you need to keep. Production enrollment needs a transparent QR/Android Enterprise provisioning flow and an unenrollment/recovery path.

## Current runtime behaviour

1. The app's trusted enrollment flow must provision `deviceId`, a high-entropy device token and an HTTPS API base URL into `DeviceCredentialStore`.
2. An explicit, authorised app action can call `DeviceOwnerLocationController.enableLocation()`. It returns a distinct result if the app is not Device Owner or Android is below API 30.
3. After permission checks and a clear disclosure, the app can call `DeviceLocationService.start(context)`.
4. The foreground service shows a persistent notification and sends location observations to `POST /api/devices/:deviceId/location`.
5. Credentials are encrypted at rest with Android Keystore. The API URL must be HTTPS.

## Not implemented yet

- React Native NativeModule bridge and UI.
- FCM command delivery, server-side command authorisation, command expiry and replay protection.
- Device enrollment/token issuance and rotation.
- Durable offline location queue, retry/backoff and delivery acknowledgements.
- Runtime permission/onboarding screens, boot behaviour or manufacturer-specific validation.
- Android instrumentation tests and a generated Gradle project.

Do not interpret a missing location report as evidence that a device is stationary. Offline, powered-off, permission-revoked, reset or disconnected devices cannot provide guaranteed live updates. Location is an investigative lead, not proof of a person's identity or presence.
