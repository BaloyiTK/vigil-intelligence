import { NativeModules, Platform } from 'react-native';

type VigilAgentNative = {
  getApiBaseUrl(): Promise<string>;
  isDeviceOwner(): Promise<boolean>;
  enableSystemLocation(): Promise<'enabled' | 'not_device_owner' | 'unsupported_android'>;
  storeEnrolledDevice(credentials: {
    deviceId: string;
    deviceToken: string;
    apiBaseUrl: string;
  }): Promise<boolean>;
  hasEnrolledDevice(): Promise<boolean>;
  clearEnrolledDevice(): Promise<boolean>;
  startLocationSharing(): Promise<boolean>;
  stopLocationSharing(): Promise<boolean>;
};

const native = NativeModules.VigilAgent as VigilAgentNative | undefined;

function requireAndroidModule(): VigilAgentNative {
  if (Platform.OS !== 'android' || !native) {
    throw new Error('VIGIL Android native agent is not linked into this build.');
  }
  return native;
}

export const VigilAgent = {
  getApiBaseUrl: () => requireAndroidModule().getApiBaseUrl(),
  isDeviceOwner: () => requireAndroidModule().isDeviceOwner(),
  enableSystemLocation: () => requireAndroidModule().enableSystemLocation(),
  storeEnrolledDevice: (credentials: { deviceId: string; deviceToken: string; apiBaseUrl: string }) =>
    requireAndroidModule().storeEnrolledDevice(credentials),
  hasEnrolledDevice: () => requireAndroidModule().hasEnrolledDevice(),
  clearEnrolledDevice: () => requireAndroidModule().clearEnrolledDevice(),
  startLocationSharing: () => requireAndroidModule().startLocationSharing(),
  stopLocationSharing: () => requireAndroidModule().stopLocationSharing(),
};
