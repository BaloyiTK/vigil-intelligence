import { API_BASE_URL, assertApiConfigured } from './config';
import { VigilAgent } from './native/VigilAgent';

type EnrollmentResponse = {
  device: {
    id: string;
    platform: 'ANDROID' | 'IOS';
    displayName: string;
    status: string;
    enrollmentAt: string;
  };
  deviceToken: string;
};

export type EnrollmentResult = {
  deviceId: string;
  displayName: string;
  enrollmentAt: string;
};

/**
 * Completes the authenticated API enrollment hand-off.
 *
 * The caller must obtain firebaseIdToken from Firebase Authentication after
 * the owner has completed the required MFA sign-in. The raw device token is
 * passed directly to the native module and encrypted by Android Keystore.
 * It is never written to AsyncStorage, app preferences, logs, or analytics.
 */
export async function enrollAndroidDevice(
  firebaseIdToken: string,
  displayName: string,
): Promise<EnrollmentResult> {
  if (!firebaseIdToken.trim()) throw new Error('A Firebase sign-in token is required.');
  if (displayName.trim().length < 2 || displayName.trim().length > 80) {
    throw new Error('Device name must be between 2 and 80 characters.');
  }

  const apiBaseUrl = assertApiConfigured();
  const response = await fetch(`${apiBaseUrl}/api/devices/enroll`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${firebaseIdToken}`,
    },
    body: JSON.stringify({ platform: 'ANDROID', displayName: displayName.trim() }),
  });

  if (!response.ok) {
    // Do not include response bodies: they may contain server or identity data.
    throw new Error(response.status === 401 || response.status === 403
      ? 'Owner authentication or MFA verification was not accepted.'
      : `Device enrollment failed (HTTP ${response.status}).`);
  }

  const enrollment = await response.json() as EnrollmentResponse;
  if (
    !enrollment.device?.id ||
    typeof enrollment.deviceToken !== 'string' ||
    enrollment.deviceToken.length < 32
  ) {
    throw new Error('The VIGIL service returned an invalid enrollment response.');
  }

  try {
    await VigilAgent.storeEnrolledDevice({
      deviceId: enrollment.device.id,
      deviceToken: enrollment.deviceToken,
      apiBaseUrl: API_BASE_URL,
    });
  } catch {
    // Best-effort server-side cleanup is not available yet. Never retain or
    // expose the one-time credential in JS state after secure-store failure.
    throw new Error('Enrollment was created, but secure credential storage failed. Contact support to revoke this device.');
  }

  return {
    deviceId: enrollment.device.id,
    displayName: enrollment.device.displayName,
    enrollmentAt: enrollment.device.enrollmentAt,
  };
}

export async function isAndroidDeviceEnrolled(): Promise<boolean> {
  return VigilAgent.hasEnrolledDevice();
}

export async function clearAndroidDeviceEnrollment(): Promise<void> {
  await VigilAgent.stopLocationSharing();
  await VigilAgent.clearEnrolledDevice();
}
