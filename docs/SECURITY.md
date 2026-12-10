# Security and privacy baseline

## Non-negotiable controls
- Verify account identity and device ownership before enrollment or recovery actions.
- Require clear owner authorisation and an auditable enrollment process. Device Owner provisioning is a managed-device capability, not a permission available to an ordinary app.
- Enforce least privilege, role-based access and organisation/case scoping before multi-organisation access is introduced.
- Require multi-factor authentication for privileged users and investigators. The device-enrollment API requires a verified Firebase email identity and an MFA sign-in claim by default.
- Encrypt network traffic; protect secrets with a managed secret store in deployed environments.
- Keep R2 buckets private and use short-lived, server-authorised upload/download URLs.
- Record access to sensitive device, location, incident and evidence records in append-only or tamper-evident audit storage.
- Hash evidence files with SHA-256 and preserve provenance, timestamps and custody actions.
- Apply rate limits, replay protection, command expiry and device-side command validation.
- Minimise collected data and define retention/deletion rules before production use.

## Owner authentication and enrollment
- Firebase Authentication is the owner identity provider. The API accepts Firebase ID tokens only after server-side signature, issuer, audience and revocation verification through Firebase Admin.
- Owner email must be verified. MFA is required unless REQUIRE_OWNER_MFA=false is explicitly set for a non-production development environment.
- The client sends Authorization: Bearer <Firebase-ID-token> over HTTPS.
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