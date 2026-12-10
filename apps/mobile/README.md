# VIGIL Mobile

React Native 0.76.9 with Expo SDK 52 and Expo Dev Client. Android-first owner-authorised device agent.

## Cloud development builds with EAS

Build from the mobile app directory:

```bash
cd apps/mobile
pnpm dlx eas-cli login
pnpm dlx eas-cli init
```

During `eas init`, link this app to the VIGIL project in your Expo account. This writes the EAS project ID into the Expo app config. Do not commit credentials or API secrets.

Create the `VIGIL_API_BASE_URL` environment variable in the Expo dashboard under the **development** environment. It must be the HTTPS URL of the deployed VIGIL API and reachable from the Android device. The variable is injected into the native Android build at build time.

Start an internal Android development-client APK build:

```bash
pnpm dlx eas-cli build --platform android --profile development
```

Install the APK from the EAS build page or its QR code. Then start Metro from `apps/mobile`:

```bash
pnpm start
```

Open the installed VIGIL development client and connect it to Metro. Rebuild the development client after native Kotlin, Android manifest, Gradle, native dependency, or Firebase Android config changes. JavaScript-only changes can use Metro without a new APK.

Other profiles:
- `preview`: internal-distribution Android APK.
- `production`: Android App Bundle for a release build.

## Local development

From the repository root:

```bash
pnpm install
pnpm --filter @vigil/mobile typecheck
```

For a local Android build, set the HTTPS API endpoint before building. The endpoint must be reachable by the Android device:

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

## Native implementation

- React Native device-protection screen with enrollment status, location disclosure, and explicit start/stop controls.
- Typed JavaScript interface for the Android native agent.
- Kotlin React Native module and package for Device Owner checks, Android Location Services control, and foreground location-service controls.
- Android Keystore-backed AES-GCM encrypted storage for per-device API credentials.
- Authenticated Android enrollment hand-off and owner device listing, revocation, and Android credential rotation clients.
- Build-time HTTPS API endpoint injected through Android BuildConfig and exposed through the typed native bridge.
- Expo Dev Client launcher and development menu integrated without replacing the existing native Android project.

## Enrollment and authentication

The enrollment function is `src/enrollment.ts`. The API supports Spark-compatible TOTP: obtain a base Firebase ID token after email/password sign-in, complete `POST /api/auth/mfa/setup` plus `/setup/confirm` during first-time enrollment or `/challenge` on later sign-ins, exchange the returned Firebase custom token with Firebase Auth, then pass the resulting ID token to privileged API calls. The Android client now uses Firebase Authentication email/password. It submits the base Firebase ID token to the VIGIL MFA endpoints for first-time TOTP setup or later challenges. The client exchanges the returned Firebase custom token, and the app opens only when the resulting ID token carries the `vigil_mfa` claim. The Firebase Android app config is stored in `android/app/google-services.json` and is registered as `com.vigil.mobile` in project `vigil-intelligence-a8778`; never put Firebase Admin service-account credentials or the TOTP encryption key in the mobile app.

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
