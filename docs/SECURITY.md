# Security and privacy baseline

## Non-negotiable controls

- Verify account identity and device ownership before enrollment or recovery actions.
- Require clear owner authorisation and an auditable enrollment process. Device Owner provisioning is a managed-device capability, not a permission available to an ordinary app.
- Enforce least privilege, role-based access and organisation/case scoping before multi-organisation access is introduced.
- Require multi-factor authentication for privileged users and investigators.
- Encrypt network traffic; protect secrets with a managed secret store in deployed environments.
- Keep R2 buckets private and use short-lived, server-authorised upload/download URLs.
- Record access to sensitive device, location, incident and evidence records in append-only or tamper-evident audit storage.
- Hash evidence files with SHA-256 and preserve provenance, timestamps and custody actions.
- Apply rate limits, replay protection, command expiry and device-side command validation.
- Minimise collected data and define retention/deletion rules before production use.

## Investigative use

A device location is a lead about a device, not proof of a person's identity or presence. VIGIL must not encourage confrontation or vigilante action. Law-enforcement access must be separately verified, authorised, scoped to a lawful purpose and logged. The platform is not a substitute for legal process or an investigator's assessment.

## Platform limitations

Android system settings and background behaviour are governed by Android version, provisioning state, permissions, policy and hardware. An offline or powered-off device cannot receive remote commands or transmit fresh coordinates. No implementation should promise uninterrupted tracking or remote control outside documented platform capabilities.

## South African deployment

Before handling real personal information, complete a POPIA impact and compliance review, define the responsible party/operator roles, retention periods, data-subject processes, cross-border processing assessment and incident response procedure. Obtain qualified legal review for law-enforcement integrations and any processing under statutory authority.
