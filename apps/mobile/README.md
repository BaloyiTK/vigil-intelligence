# VIGIL Mobile

React Native 0.76.9 with Expo SDK 52 and Expo Dev Client. Android-first owner-authorised device agent.

## Development with Expo Dev Client

VIGIL uses Expo Dev Client, not Expo Go. The development build includes the custom Kotlin VIGIL agent, Android Keystore integration, Device Owner support, and foreground location service.

From the repository root:

```bash
pnpm install
pnpm --filter @vigil/mobile typecheck
```

Set the HTTPS API endpoint before building. The endpoint must be reachable by the Android device:

Git Bash:
```bash
export VIGIL_API_BASE_URL="https://your-api-host.example"
pnpm --filter @vigil/mobile android --device
```

PowerShell:
```powershell
$env:VIGIL_API_BASE_URL = "https://your-api-host.example"
pnpm --filter @vigil/mobile android --device
```

The first Android run compiles and installs the VIGIL development client. Once installed, start Metro from the repository root:

```bash
pnpm --filter @vigil/mobile start
```

Open VIGIL on the device and connect to the development server. Keep the development server running while testing. After native dependencies or Kotlin/Gradle code changes, rebuild and reinstall the development client.

## Native implementation

- React Native device-protection screen with enrollment status, location disclosure, and explicit start/stop controls.
- Typed JavaScript interface for the Android native agent.
- Kotlin React Native module and package for Device Owner checks, Android Location Services control, and foreground location-service controls.
- Android Keystore-backed AES-GCM encrypted storage for per-device API credentials.
- Authenticated Android enrollment hand-off and owner device listing, revocation, and Android credential rotation clients.
- Build-time HTTPS API endpoint injected through Android BuildConfig and exposed through the typed native bridge.
- Expo Dev Client launcher and development menu integrated without replacing the existing native Android project.

## Enrollment and authentication

The enrollment function is `src/enrollment.ts`. Its caller must obtain a Firebase ID token after the owner completes the required MFA sign-in. The Firebase sign-in UI/provider is not yet configured. A Firebase Android app and matching package registration are required. Never put Firebase Admin service-account credentials in the mobile app.

The API returns the device token once. The native Android module encrypts it with an Android Keystore key. The raw token is not stored in AsyncStorage, plain preferences, logs, or analytics.

If secure credential storage fails after server enrollment, revoke the device server-side before retrying.

## Android limitations

- Device Owner provisioning is user-visible and normally requires a clean test device.
- Location sharing starts only after explicit owner action, granted Android permissions, and successful enrollment.
- Ordinary apps cannot silently switch Android Location Services back on remotely. Managed-device capabilities require valid Device Owner provisioning and supported Android versions.
- Powered-off or offline devices cannot transmit live location.

## Validation and remaining release blockers

CI validates Expo package compatibility, the Android JavaScript bundle, TypeScript, and the Android debug build.

Physical-device testing is still required for Firebase MFA, Keystore persistence, runtime permissions, deep-link connection to Metro, and Device Owner behaviour.

Remaining application work:
- Configure Firebase Authentication and implement the MFA sign-in/enrolment UI.
- Add automated API and Android instrumentation tests.
- Verify managed-device provisioning and location behaviour on a physical test device.
