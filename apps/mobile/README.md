# VIGIL Mobile

React Native 0.76.5 TypeScript package and Android-first owner-authorised device agent.

## Current implementation

- React Native device-protection screen with enrollment status, location disclosure, and explicit start/stop controls.
- Typed JavaScript interface for the Android native agent.
- Kotlin React Native module and package for Device Owner checks, Android Location Services control, and foreground location-service controls.
- Android Keystore-backed AES-GCM encrypted storage for per-device API credentials.
- Authenticated Android enrollment hand-off and owner device listing, revocation, and Android credential rotation clients.
- Build-time HTTPS API endpoint injected through Android BuildConfig and exposed through the typed native bridge.
- Encrypted offline location outbox: events are retained locally during network failures, retried when connectivity returns, and submitted in stable FIFO order with idempotent event IDs.
- Outbox is capped at 500 events and expires records after 48 hours; queued coordinates are purged when device credentials are cleared.

## API endpoint configuration

Set `VIGIL_API_BASE_URL` in the Android build environment or pass it as a Gradle project property. The value must use HTTPS.

PowerShell:
```powershell
$env:VIGIL_API_BASE_URL = "https://api.example.com"
cd apps/mobile/android
.\gradlew.bat assembleDebug
```

Git Bash / macOS / Linux:
```bash
export VIGIL_API_BASE_URL="https://api.example.com"
cd apps/mobile/android
./gradlew assembleDebug
```

Gradle property alternative:
```bash
./gradlew assembleDebug -PVIGIL_API_BASE_URL=https://api.example.com
```

CI builds may omit the value, but API operations fail closed at runtime until a valid HTTPS endpoint is configured. The endpoint is configuration, not an authentication secret.

## Enrollment and authentication

The enrollment function is `src/enrollment.ts`. Its caller must obtain a Firebase ID token after the owner completes the required MFA sign-in. The Firebase sign-in UI/provider is not yet configured. A Firebase Android app and matching package registration are required. Never put Firebase Admin service-account credentials in the mobile app.

The API returns the device token once. The native Android module encrypts it with an Android Keystore key. The raw token is not stored in AsyncStorage, plain preferences, logs, or analytics.

If secure credential storage fails after server enrollment, revoke the device server-side before retrying.

## Offline location delivery

Location events are encrypted at rest with a dedicated Android Keystore AES-GCM key. The foreground service queues each captured fix before attempting delivery, retries queued events when Android reports network connectivity and when a new fix arrives, and removes an event only after an accepted response or a permanent payload rejection. Transient network errors, rate limits, server errors, and authentication failures leave events queued for a later attempt. The queue is FIFO, limited to 500 events, and drops records older than 48 hours. Clearing device enrollment also deletes the queued location history and its encryption key. This is a bounded recovery buffer, not a guarantee of delivery while the device is powered off, the app is force-stopped, or Android restricts background execution.

## Android limitations

- Device Owner provisioning is user-visible and normally requires a clean test device.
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
- Add automated API and Android instrumentation tests.
- Verify managed-device provisioning and location behaviour on a physical test device.
