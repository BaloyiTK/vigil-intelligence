import { API_BASE_URL, assertApiConfigured } from './config';
import { VigilAgent } from './native/VigilAgent';

export type OwnerDevice = {
  id: string;
  platform: 'ANDROID' | 'IOS';
  status: 'PENDING_ENROLLMENT' | 'ACTIVE' | 'LOST_OR_STOLEN' | 'REVOKED' | 'INACTIVE';
  displayName: string;
  enrollmentAt: string | null;
  lastSeenAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type DeviceListResponse = { devices: OwnerDevice[] };
type RotationResponse = { deviceId: string; deviceToken: string };

function authHeaders(firebaseIdToken: string): HeadersInit {
  if (!firebaseIdToken.trim()) throw new Error('Sign in is required to manage devices.');
  return {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    Authorization: `Bearer ${firebaseIdToken}`,
  };
}

async function ownerRequest<T>(path: string, firebaseIdToken: string, method = 'GET'): Promise<T> {
  const baseUrl = assertApiConfigured();
  const response = await fetch(`${baseUrl}/api/devices${path}`, {
    method,
    headers: authHeaders(firebaseIdToken),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error('Your owner session or MFA verification has expired. Sign in again.');
    }
    if (response.status === 404) throw new Error('This device is no longer available to manage.');
    throw new Error(`VIGIL could not complete this request (HTTP ${response.status}).`);
  }
  return response.json() as Promise<T>;
}

export async function listOwnerDevices(firebaseIdToken: string): Promise<OwnerDevice[]> {
  const result = await ownerRequest<DeviceListResponse>('', firebaseIdToken);
  return Array.isArray(result.devices) ? result.devices : [];
}

export async function revokeOwnerDevice(firebaseIdToken: string, deviceId: string): Promise<void> {
  await ownerRequest<{ deviceId: string; status: string }>(`/${encodeURIComponent(deviceId)}`, firebaseIdToken, 'DELETE');
}

export async function rotateOwnerDeviceToken(
  firebaseIdToken: string,
  device: Pick<OwnerDevice, 'id' | 'platform'>,
): Promise<void> {
  if (device.platform !== 'ANDROID') {
    throw new Error('Secure credential installation is currently supported on Android only.');
  }

  const result = await ownerRequest<RotationResponse>(
    `/${encodeURIComponent(device.id)}/rotate-token`,
    firebaseIdToken,
    'POST',
  );
  if (result.deviceId !== device.id || typeof result.deviceToken !== 'string' || result.deviceToken.length < 32) {
    throw new Error('The VIGIL service returned an invalid replacement credential.');
  }

  // Store directly in Android Keystore. Never put the raw credential in UI state,
  // local storage, logs, or analytics. If this fails, revoke the device from the
  // owner portal because the previous token has already been invalidated.
  await VigilAgent.storeEnrolledDevice({
    deviceId: device.id,
    deviceToken: result.deviceToken,
    apiBaseUrl: API_BASE_URL,
  });
}
