# Security and privacy baseline

## Non-negotiable controls
- Verify account identity and device ownership before enrollment or recovery actions.
- Require clear owner authorisation and an auditable enrollment process. Device Owner provisioning is a managed-device capability, not a permission available to an ordinary app.
- Enforce least privilege, role-based access and organisation/case scoping before multi-organisation access is introduced.
- Require multi-factor authentication for privileged users and investigators. The device-enrollment API accepts either a Firebase MFA sign-in claim or a VIGIL-issued `vigil_mfa` claim, which is minted only after a verified owner completes TOTP.
- Encrypt network traffic; protect secrets with a managed secret store in deployed environments.
- Keep R2 buckets private and use short-lived, server-authorised upload/download URLs.
- Record access to sensitive device, location, incident and evidence records in append-only or tamper-evident audit storage.
- Hash evidence files with SHA-256 and preserve provenance, timestamps and custody actions.
- Apply rate limits, replay protection, command expiry and device-side command validation.
- Minimise collected data and define retention/deletion rules before production use.

## Owner authentication and enrollment
- Firebase Authentication is the owner identity provider. The API accepts Firebase ID tokens only after server-side signature, issuer, audience and revocation verification through Firebase Admin.
- Owner email must be verified. MFA is required unless REQUIRE_OWNER_MFA=false is explicitly set for a non-production development environment.
- The client first signs in with Firebase and obtains a base ID token. It then completes VIGIL TOTP setup or challenge over HTTPS. The API returns a Firebase custom token with the `vigil_mfa` claim only after valid TOTP verification; the client exchanges that custom token with Firebase for an ID token before calling privileged routes.
- Owner records are matched by immutable Firebase UID first. A verified email may link an unlinked legacy record, but an email already linked to a different Firebase UID is rejected; email matching must never transfer an established identity.
- Device enrollment is an explicit authenticated owner action. The API creates an active device record, returns a cryptographically random per-device credential once, and persists only its SHA-256 hash.
- Never log or return the raw device credential again. Store it only in Android Keystore-backed encrypted storage.
- Revoke a device by changing its status and clearing its credential hash. A dedicated owner-facing revoke/rotation workflow is still required before production.
- Firebase project configuration and service-account private keys must be stored in a secret manager in deployed environments, never committed to source control or shipped in the mobile app.

## Investigative use
A device location is a lead about a device, not proof of a person's identity or presence. VIGIL must not encourage confrontation or vigilante action. Law-enforcement access must be separately verified, authorised, scoped to a lawful purpose and logged. The platform is not a substitute for legal process or an investigator's assessment.

## Platform limitations
Android system settings and background behaviour are governed by Android version, provisioning state, permissions, policy and hardware. An offline or powered-off device cannot receive remote commands or transmit fresh coordinates. No implementation should promise uninterrupted tracking or remote control outside documented platform capabilities.

## South African deployment
Before handling real personal information, complete a POPIA impact and compliance review, define the responsible party/operator roles, retention periods, data-subject processes, cross-border processing assessment and incident response procedure. Obtain qualified legal review for law-enforcement integrations and any processing under statutory authority.

## Spark-compatible owner MFA
- Firebase built-in MFA is not used on the Spark plan. VIGIL uses RFC 6238 TOTP with a 30-second step, 6-digit code, and a one-step clock-skew window.
- Pending and active TOTP seeds are AES-256-GCM encrypted in PostgreSQL. Set `OWNER_MFA_ENCRYPTION_KEY` to a base64-encoded random 32-byte key in each environment. Keep this key in Render secrets, back it up securely, and do not rotate it without re-encrypting stored seeds.
- Enrollment requires a recently authenticated, verified Firebase email account. A new seed expires after 10 minutes and is not enabled until the owner confirms a code.
- Challenge attempts are rate-limited in the database: five invalid codes lock the credential for 15 minutes. Accepted TOTP steps cannot be replayed.
- The API issues a Firebase custom token with the `vigil_mfa: true` claim only after successful TOTP verification. Privileged routes continue to verify Firebase signatures, revocation, verified email, and this claim (or Firebase native MFA).
- There is no self-service MFA reset endpoint. Recovering a lost authenticator requires an administrator to verify the owner out of band and remove the credential so setup can be repeated.
