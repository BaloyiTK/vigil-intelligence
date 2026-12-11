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

The Android client source uses Firebase Authentication email/password with verified-email enforcement. On first sign-in it calls `POST /api/auth/mfa/setup`, shows the TOTP secret and confirms a six-digit code through `/setup/confirm`; later sign-ins use `/challenge`. It exchanges the returned Firebase custom token, and the app gate opens only for an ID token carrying the `vigil_mfa` claim. The Firebase Android config is stored in `android/app/google-services.json` for package `com.vigil.mobile` in project `vigil-intelligence-a8778`. Never put Firebase Admin service-account credentials or the TOTP encryption key in the mobile app. The Firebase JS Auth session uses in-memory persistence, so the owner signs in and completes MFA again after an app restart.

The API returns the device token once. The native Android module encrypts it with an Android Keystore key. The raw token is not stored in AsyncStorage, plain preferences, logs, or analytics.

If secure credential storage fails after server enrollment, revoke the device server-side before retrying.

## Android limitations

- Device Owner provisioning is user-visible and normally requires a clean test device.
- Location sharing starts only after explicit owner action, granted Android permissions, and successful enrollment.
- Ordinary apps cannot silently switch Android Location Services back on remotely. Managed-device capabilities require valid Device Owner provisioning and supported Android versions.
- Powered-off or offline devices cannot transmit live location.

## Validation and remaining release blockers

On PR #11 head `d6eed480`, CI passed Prisma validation, mobile TypeScript, Expo Android JavaScript export, API typecheck and API build. The Android debug-build job failed because Maven Central returned HTTP 429 while Gradle fetched a Kotlin plugin dependency. No physical Android-device or full Firebase-to-location end-to-end tests have been completed.

Remaining application work:
- Move the integrated owner-device list/revoke/rotate flow in draft PR #11 into the merged PR stack; PR #6 remains open on its original base branch.
- Deploy the MFA API and database migration after the draft PR is reviewed and merged; the Render encryption key is saved and will take effect on the next deploy.
- Build and install a fresh Android development APK, then verify Firebase sign-in, initial and repeat TOTP, owner enrollment/revocation, Keystore storage, Device Owner provisioning, foreground location and API ingestion on a physical test device.
- Complete the planned FCM command path, offline retry integration, stale-location handling, PostGIS and dashboard work.
