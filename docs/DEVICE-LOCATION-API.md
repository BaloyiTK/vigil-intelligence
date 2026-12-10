# Device location ingestion

The first location-pipeline endpoint accepts observations only from an active device whose bearer token matches the SHA-256 hash stored in `Device.deviceKeyHash`.

## Endpoint

`POST /api/devices/:deviceId/location`

Headers:

- `Content-Type: application/json`
- `X-Vigil-Device-Token: <device-specific-secret>`

Example request:

```json
{
  "eventId": "android-install-uuid:00000042",
  "latitude": -26.2041,
  "longitude": 28.0473,
  "accuracyMeters": 12.5,
  "source": "FUSED",
  "capturedAt": "2026-12-10T13:30:00.000Z"
}
```

Optional numeric fields are `altitudeMeters`, `speedMps` and `headingDegrees`. Valid sources are `GNSS`, `NETWORK`, `FUSED` and `UNKNOWN`.

Successful submissions return HTTP 202 with `accepted`, `duplicate` and `eventId`. Replayed event IDs for the same device are idempotently acknowledged. Reusing an event ID for another device returns HTTP 409. Invalid payloads return HTTP 400; missing, invalid, revoked or inactive device credentials return HTTP 401.

## Provisioning boundary

There is deliberately no public device-enrollment or token-issuance endpoint yet. A trusted enrollment flow must generate a cryptographically random per-device secret, store only its SHA-256 hash in `Device.deviceKeyHash`, and deliver the plaintext secret to the enrolled device once over an authenticated provisioning channel. Never place device tokens in source control, logs, analytics or client-visible dashboard responses. Token rotation and revocation belong to the enrollment milestone.

## Security and data handling

- Require HTTPS in every deployed environment.
- Keep device tokens unique per enrolled device and rotate them on suspected compromise.
- Apply API gateway rate limits and request-size limits before production.
- Do not accept a location observation as proof of a person's identity or presence.
- Preserve both `capturedAt` and server-side `receivedAt`; the dashboard must display accuracy and stale-data status.
- Remote location activation is not implemented by this endpoint. It will require verified owner authentication, an auditable owner-authorised incident action, an expiring command, FCM delivery and a Device Owner-capable Android agent.
- A device that is offline or powered off cannot receive a remote command or send a fresh location.

This endpoint is an initial backend slice, not a production-ready device enrollment or investigation system.
