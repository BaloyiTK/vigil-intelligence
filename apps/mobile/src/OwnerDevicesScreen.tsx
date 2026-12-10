import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  listOwnerDevices,
  OwnerDevice,
  revokeOwnerDevice,
  rotateOwnerDeviceToken,
} from './ownerDevices';

type Props = {
  /** Firebase ID token from the currently authenticated owner after MFA. */
  firebaseIdToken: string;
  /** Called after a successful revoke so the parent can update navigation/state. */
  onDeviceRevoked?: (deviceId: string) => void;
};

function formatDate(value: string | null): string {
  if (!value) return 'Never';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Unknown' : date.toLocaleString();
}

export default function OwnerDevicesScreen({ firebaseIdToken, onDeviceRevoked }: Props): React.JSX.Element {
  const [devices, setDevices] = useState<OwnerDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyDeviceId, setBusyDeviceId] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const refresh = useCallback(async (pullToRefresh = false) => {
    if (pullToRefresh) setRefreshing(true);
    else setLoading(true);
    setMessage('');
    try {
      setDevices(await listOwnerDevices(firebaseIdToken));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to load your devices.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [firebaseIdToken]);

  useEffect(() => { void refresh(); }, [refresh]);

  const revoke = (device: OwnerDevice) => {
    Alert.alert(
      'Revoke this device?',
      `VIGIL will invalidate ${device.displayName}'s credential. This cannot be undone on that device.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Revoke device',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setBusyDeviceId(device.id);
              setMessage('');
              try {
                await revokeOwnerDevice(firebaseIdToken, device.id);
                setDevices(current => current.map(item => item.id === device.id
                  ? { ...item, status: 'REVOKED' }
                  : item));
                onDeviceRevoked?.(device.id);
              } catch (error) {
                setMessage(error instanceof Error ? error.message : 'Device revocation failed.');
              } finally {
                setBusyDeviceId(null);
              }
            })();
          },
        },
      ],
    );
  };

  const rotate = (device: OwnerDevice) => {
    Alert.alert(
      'Replace device credential?',
      'Only do this while you have physical access to this Android device and it can receive the new credential. The old credential is invalidated immediately.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Rotate credential',
          onPress: () => {
            void (async () => {
              setBusyDeviceId(device.id);
              setMessage('');
              try {
                await rotateOwnerDeviceToken(firebaseIdToken, device);
                setMessage(`A new credential was securely installed for ${device.displayName}.`);
              } catch (error) {
                setMessage(error instanceof Error
                  ? `${error.message} If the credential was rotated but could not be installed, revoke this device.`
                  : 'Credential rotation failed. Check the device and its enrollment status.');
              } finally {
                setBusyDeviceId(null);
                await refresh(true);
              }
            })();
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh(true)} tintColor="#8fc8ff" />}
      >
        <Text style={styles.eyebrow}>VIGIL INTELLIGENCE</Text>
        <Text style={styles.title}>Your devices</Text>
        <Text style={styles.subtitle}>Review devices enrolled to your owner account. You can revoke access at any time.</Text>

        {loading ? <ActivityIndicator color="#8fc8ff" size="large" /> : null}
        {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}
        {!loading && devices.length === 0 && !message ? (
          <View style={styles.empty}><Text style={styles.cardTitle}>No enrolled devices</Text><Text style={styles.detail}>Devices enrolled to your account will appear here.</Text></View>
        ) : null}

        {devices.map(device => {
          const active = device.status === 'ACTIVE';
          const busy = busyDeviceId === device.id;
          return (
            <View key={device.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <View style={styles.flex}>
                  <Text style={styles.cardTitle}>{device.displayName}</Text>
                  <Text style={styles.detail}>{device.platform} · {device.id.slice(0, 8)}</Text>
                </View>
                <Text style={[styles.status, active ? styles.active : styles.inactive]}>{device.status.replace(/_/g, ' ')}</Text>
              </View>
              <Text style={styles.detail}>Enrolled: {formatDate(device.enrollmentAt)}</Text>
              <Text style={styles.detail}>Last seen: {formatDate(device.lastSeenAt)}</Text>
              {busy ? <ActivityIndicator color="#8fc8ff" style={styles.spinner} /> : null}
              {active ? (
                <View style={styles.actions}>
                  {device.platform === 'ANDROID' ? (
                    <TouchableOpacity accessibilityRole="button" style={styles.secondary} disabled={busy || !!busyDeviceId} onPress={() => rotate(device)}>
                      <Text style={styles.secondaryText}>Rotate credential</Text>
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity accessibilityRole="button" style={styles.danger} disabled={busy || !!busyDeviceId} onPress={() => revoke(device)}>
                    <Text style={styles.dangerText}>Revoke device</Text>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>
          );
        })}
        <Text style={styles.footer}>For a lost or stolen device, revoke access. Do not rotate its credential: rotation is intended for a device you can physically access.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#07111f' },
  container: { flexGrow: 1, padding: 22, paddingTop: 36 },
  eyebrow: { color: '#78a6cf', fontSize: 11, letterSpacing: 2, fontWeight: '700' },
  title: { color: '#f3f7fb', fontSize: 30, fontWeight: '800', marginTop: 10 },
  subtitle: { color: '#aab8c8', fontSize: 14, lineHeight: 21, marginTop: 8, marginBottom: 20 },
  card: { backgroundColor: '#12243a', borderRadius: 15, padding: 16, marginBottom: 13, borderWidth: 1, borderColor: '#28415b' },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
  flex: { flex: 1 },
  cardTitle: { color: '#f3f7fb', fontSize: 17, fontWeight: '700' },
  detail: { color: '#aab8c8', fontSize: 12, lineHeight: 19, marginTop: 5 },
  status: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5, marginLeft: 8 },
  active: { color: '#76d6a1' },
  inactive: { color: '#e2b36f' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginTop: 14 },
  secondary: { borderWidth: 1, borderColor: '#55718d', borderRadius: 9, paddingVertical: 10, paddingHorizontal: 12 },
  secondaryText: { color: '#dce8f4', fontSize: 12, fontWeight: '700' },
  danger: { backgroundColor: '#7b2935', borderRadius: 9, paddingVertical: 10, paddingHorizontal: 12 },
  dangerText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  message: { color: '#ffd18c', backgroundColor: '#3c2c1d', padding: 12, borderRadius: 10, marginBottom: 14, fontSize: 12, lineHeight: 18 },
  empty: { borderWidth: 1, borderColor: '#28415b', borderRadius: 14, padding: 18 },
  spinner: { marginTop: 12 },
  footer: { color: '#8195aa', fontSize: 11, lineHeight: 17, marginTop: 18, marginBottom: 28 },
});
