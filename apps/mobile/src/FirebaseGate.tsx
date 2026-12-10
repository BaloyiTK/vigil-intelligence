import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import App from '../App';
import AuthScreen from './AuthScreen';
import { auth } from './firebase';

export default function FirebaseGate(): React.JSX.Element {
  const [firebaseIdToken, setFirebaseIdToken] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let revision = 0;
    const unsubscribe = onAuthStateChanged(auth, user => {
      const current = ++revision;
      if (!user) {
        setFirebaseIdToken(null);
        setChecking(false);
        return;
      }
      void user.getIdTokenResult().then(result => (
        result.claims.vigil_mfa === true ? user.getIdToken() : null
      )).then(token => {
        if (revision === current) {
          setFirebaseIdToken(token);
          setChecking(false);
        }
      }).catch(() => {
        if (revision === current) {
          setFirebaseIdToken(null);
          setChecking(false);
        }
      });
    });
    return unsubscribe;
  }, []);

  if (checking) {
    return <View style={styles.loading}><ActivityIndicator color="#8fc8ff" size="large" /><Text style={styles.loadingText}>Checking owner session…</Text></View>;
  }

  if (!firebaseIdToken) return <AuthScreen />;

  return (
    <View style={styles.container}>
      <View style={styles.bar}>
        <Text style={styles.verified}>Owner verified</Text>
        <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={() => {
          setBusy(true);
          void signOut(auth).finally(() => setBusy(false));
        }}>
          <Text style={styles.signOut}>{busy ? 'Signing out…' : 'Sign out'}</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.app}><App firebaseIdToken={firebaseIdToken} /></View>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#07111f' },
  loadingText: { color: '#aab8c8', marginTop: 12, fontSize: 13 },
  container: { flex: 1, backgroundColor: '#07111f' },
  bar: { backgroundColor: '#10243a', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8 },
  verified: { color: '#76d6a1', fontSize: 12, fontWeight: '700' },
  signOut: { color: '#dce8f4', fontSize: 12, fontWeight: '700', padding: 6 },
  app: { flex: 1 },
});
