import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  PermissionsAndroid,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { VigilAgent } from './src/native/VigilAgent';
import OwnerDevicesScreen from './src/OwnerDevicesScreen';

type DeviceState = 'checking' | 'managed' | 'not-managed' | 'error';

export default function App({ firebaseIdToken }: { firebaseIdToken: string }): React.JSX.Element {
  const [deviceState, setDeviceState] = useState<DeviceState>('checking');
  const [locationActive, setLocationActive] = useState(false);
  const [message, setMessage] = useState('Checking this device’s management status…');
  const [busy, setBusy] = useState(false);
  const [showOwnerDevices, setShowOwnerDevices] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const managed = await VigilAgent.isDeviceOwner();
      setDeviceState(managed ? 'managed' : 'not-managed');
      setMessage(managed
        ? 'This device is enrolled as a VIGIL managed device.'
        : 'This device is not enrolled as a fully managed VIGIL device.');
    } catch (error) {
      setDeviceState('error');
      setMessage(error instanceof Error ? error.message : 'Unable to check device status.');
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const requestForegroundPermissions = async (): Promise<boolean> => {
    if (Platform.OS !== 'android') return false;
    const result = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
      ...(Number(Platform.Version) >= 33
        ? [PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS]
        : []),
    ]);
    return result[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] === PermissionsAndroid.RESULTS.GRANTED
      || result[PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION] === PermissionsAndroid.RESULTS.GRANTED;
  };

  const enableLocation = async () => {
    setBusy(true);
    try {
      const result = await VigilAgent.enableSystemLocation();
      if (result === 'enabled') setMessage('Android Location Services are enabled.');
      else if (result === 'not_device_owner') setMessage('Device Owner enrollment is required for this system setting.');
      else setMessage('This Android version does not support this VIGIL control.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not enable location.');
    } finally { setBusy(false); }
  };

  const startSharing = async () => {
    setBusy(true);
    try {
      const granted = await requestForegroundPermissions();
      if (!granted) {
        setMessage('Location permission is required. You can change it in Android Settings.');
        return;
      }
      const started = await VigilAgent.startLocationSharing();
      setLocationActive(started);
      setMessage(started
        ? 'Location sharing started. Android displays an ongoing notification while it is active.'
        : 'Location sharing could not start. Complete secure device activation first.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not start location sharing.');
    } finally { setBusy(false); }
  };

  const stopSharing = async () => {
    setBusy(true);
    try {
      await VigilAgent.stopLocationSharing();
      setLocationActive(false);
      setMessage('Location sharing has been stopped.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not stop location sharing.');
    } finally { setBusy(false); }
  };

  if (showOwnerDevices) {
    return (
      <SafeAreaView style={styles.safe}>
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.secondaryButton}
          onPress={() => setShowOwnerDevices(false)}
        >
          <Text style={styles.secondaryText}>Back to device protection</Text>
        </TouchableOpacity>
        <OwnerDevicesScreen firebaseIdToken={firebaseIdToken} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.eyebrow}>DEVICE SECURITY PLATFORM</Text>
        <Text style={styles.logo}>VIGIL</Text>
        <Text style={styles.heading}>Device protection</Text>
        <Text style={styles.subheading}>Transparent, owner-authorised device management and location reporting.</Text>

        <View style={styles.statusCard}>
          <Text style={styles.cardLabel}>ENROLLMENT STATUS</Text>
          {deviceState === 'checking' ? <ActivityIndicator /> : (
            <Text style={styles.status}>{deviceState === 'managed' ? 'Managed device' : deviceState === 'not-managed' ? 'Not enrolled' : 'Unavailable'}</Text>
          )}
          <Text style={styles.body}>{message}</Text>
          <TouchableOpacity style={styles.secondaryButton} onPress={() => void refresh()} disabled={busy}>
            <Text style={styles.secondaryText}>Refresh status</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>Location transparency</Text>
          <Text style={styles.body}>When enabled, VIGIL collects this enrolled device’s location and sends it to the configured VIGIL service. Location sharing is visible through an ongoing Android notification. It may not work when the device is powered off, offline, or permissions are unavailable.</Text>
        </View>

        <TouchableOpacity style={styles.primaryButton} onPress={() => void enableLocation()} disabled={busy || deviceState !== 'managed'}>
          <Text style={styles.primaryText}>Enable Android location</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.primaryButton} onPress={() => void startSharing()} disabled={busy || deviceState !== 'managed' || locationActive}>
          <Text style={styles.primaryText}>Start location sharing</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryButton} onPress={() => void stopSharing()} disabled={busy || !locationActive}>
          <Text style={styles.secondaryText}>Stop location sharing</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.secondaryButton}
          onPress={() => setShowOwnerDevices(true)}
          disabled={busy}
        >
          <Text style={styles.secondaryText}>Manage owner devices</Text>
        </TouchableOpacity>

        <Text style={styles.footer}>VIGIL location is an investigative lead, not proof of a person’s identity or presence.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#07111f' },
  container: { flexGrow: 1, padding: 24, paddingTop: 48 },
  eyebrow: { color: '#78a6cf', fontSize: 11, letterSpacing: 2.2, fontWeight: '700' },
  logo: { color: '#f3f7fb', fontSize: 42, fontWeight: '900', letterSpacing: 5, marginTop: 8 },
  heading: { color: '#f3f7fb', fontSize: 25, fontWeight: '700', marginTop: 28 },
  subheading: { color: '#aab8c8', fontSize: 15, lineHeight: 22, marginTop: 8, marginBottom: 24 },
  statusCard: { backgroundColor: '#12243a', borderRadius: 16, padding: 18, marginBottom: 16 },
  cardLabel: { color: '#8ba7c2', fontSize: 10, fontWeight: '700', letterSpacing: 1.5 },
  status: { color: '#f3f7fb', fontSize: 20, fontWeight: '700', marginTop: 10 },
  body: { color: '#b9c7d6', fontSize: 13, lineHeight: 20, marginTop: 8 },
  notice: { borderWidth: 1, borderColor: '#28415b', borderRadius: 14, padding: 16, marginBottom: 18 },
  noticeTitle: { color: '#f3f7fb', fontWeight: '700', fontSize: 15 },
  primaryButton: { backgroundColor: '#1769aa', borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 10 },
  primaryText: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  secondaryButton: { borderWidth: 1, borderColor: '#49627b', borderRadius: 12, padding: 13, alignItems: 'center', marginTop: 12 },
  secondaryText: { color: '#dce8f4', fontSize: 13, fontWeight: '700' },
  footer: { color: '#7f93a8', fontSize: 11, lineHeight: 17, marginTop: 28, marginBottom: 24, textAlign: 'center' },
});
