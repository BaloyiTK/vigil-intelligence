import { getApiBaseUrl } from './config';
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

/** The caller supplies a Firebase ID token from an owner session after MFA. */
export async function enrollAndroidDevice(
  firebaseIdToken: string,
  displayName: string,
): Promise<EnrollmentResult> {
  if (!firebaseIdToken.trim()) throw new Error('A Firebase sign-in token is required.');
  if (displayName.trim().length < 2 || displayName.trim().length > 80) {
    throw new Error('Device name must be between 2 and 80 characters.');
  }

  const apiBaseUrl = await getApiBaseUrl();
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
    throw new Error(response.status === 401 || response.status === 403
      ? 'Owner authentication or MFA verification was not accepted.'
      : `Device enrollment failed (HTTP ${response.status}).`);
  }

  const enrollment = await response.json() as EnrollmentResponse;
  if (!enrollment.device?.id || typeof enrollment.deviceToken !== 'string' || enrollment.deviceToken.length < 32) {
    throw new Error('The VIGIL service returned an invalid enrollment response.');
  }

  try {
    await VigilAgent.storeEnrolledDevice({
      deviceId: enrollment.device.id,
      deviceToken: enrollment.deviceToken,
      apiBaseUrl,
    });
  } catch {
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
