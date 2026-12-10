import { NativeModules, Platform } from 'react-native';

type VigilAgentNative = {
  isDeviceOwner(): Promise<boolean>;
  enableSystemLocation(): Promise<'enabled' | 'not_device_owner' | 'unsupported_android'>;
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
  isDeviceOwner: () => requireAndroidModule().isDeviceOwner(),
  enableSystemLocation: () => requireAndroidModule().enableSystemLocation(),
  startLocationSharing: () => requireAndroidModule().startLocationSharing(),
  stopLocationSharing: () => requireAndroidModule().stopLocationSharing(),
};
