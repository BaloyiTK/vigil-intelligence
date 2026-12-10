import React, { useState } from 'react';
import {
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithCustomToken,
  signOut,
} from 'firebase/auth';
import { auth } from './firebase';
import { getApiBaseUrl } from './config';

type MfaMode = 'setup' | 'challenge';
type MfaState = { mode: MfaMode; baseToken: string; secret?: string };
type ApiReply = { firebaseCustomToken?: string; secret?: string; otpauthUrl?: string };

class MfaRequestError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

async function mfaRequest(path: string, token: string, code?: string): Promise<ApiReply> {
  const baseUrl = await getApiBaseUrl();
  const response = await fetch(`${baseUrl}/api/auth/mfa/${path}`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    ...(code ? { body: JSON.stringify({ code }) } : {}),
  });
  const payload = await response.json().catch(() => ({})) as ApiReply & { message?: string | string[] };
  if (!response.ok) {
    const message = Array.isArray(payload.message) ? payload.message.join(' ') : payload.message;
    throw new MfaRequestError(message || `Owner verification failed (HTTP ${response.status}).`, response.status);
  }
  return payload;
}

export default function AuthScreen(): React.JSX.Element {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [pending, setPending] = useState<MfaState | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const startSignIn = async () => {
    setBusy(true);
    setMessage('');
    try {
      const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword('');
      if (!credential.user.emailVerified) {
        await sendEmailVerification(credential.user);
        await signOut(auth);
        setMessage('Verify your email using the link we sent, then sign in again.');
        return;
      }
      const baseToken = await credential.user.getIdToken(true);
      try {
        await mfaRequest('challenge', baseToken);
        setPending({ mode: 'challenge', baseToken });
        setMessage('Enter the current six-digit code from your authenticator app.');
      } catch (error) {
        if (!(error instanceof MfaRequestError) || error.status !== 409) throw error;
        const setup = await mfaRequest('setup', baseToken);
        if (!setup.secret) throw new Error('The service did not return an authenticator setup secret.');
        setPending({ mode: 'setup', baseToken, secret: setup.secret });
        setMessage('Add this secret to your authenticator app, then enter its six-digit code.');
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async () => {
    if (!pending || !/^\d{6}$/.test(code)) {
      setMessage('Enter the six-digit code from your authenticator app.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const path = pending.mode === 'setup' ? 'setup/confirm' : 'challenge';
      const result = await mfaRequest(path, pending.baseToken, code);
      if (!result.firebaseCustomToken) throw new Error('The service did not return a verified owner session.');
      await signInWithCustomToken(auth, result.firebaseCustomToken);
      setPending(null);
      setCode('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Authenticator verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    setBusy(true);
    setPending(null);
    setCode('');
    setMessage('');
    try { await signOut(auth); } finally { setBusy(false); }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>VIGIL INTELLIGENCE</Text>
        <Text style={styles.title}>Owner sign in</Text>
        <Text style={styles.body}>Sign in with your verified Firebase owner account and confirm with an authenticator code.</Text>

        {!pending ? (
          <View style={styles.card}>
            <Text style={styles.label}>EMAIL</Text>
            <TextInput
              accessibilityLabel="Email"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              editable={!busy}
              placeholder="you@example.com"
              placeholderTextColor="#758aa0"
              style={styles.input}
            />
            <Text style={styles.label}>PASSWORD</Text>
            <TextInput
              accessibilityLabel="Password"
              autoComplete="current-password"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              editable={!busy}
              placeholder="Firebase password"
              placeholderTextColor="#758aa0"
              style={styles.input}
            />
            <TouchableOpacity accessibilityRole="button" style={styles.button} disabled={busy || !email.trim() || !password} onPress={() => void startSignIn()}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Continue</Text>}
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.card}>
            {pending.mode === 'setup' ? (
              <>
                <Text style={styles.label}>AUTHENTICATOR SETUP SECRET</Text>
                <Text selectable style={styles.secret}>{pending.secret}</Text>
                <Text style={styles.body}>Enter this secret in an authenticator app as a time-based code for VIGIL Intelligence. Keep it private.</Text>
              </>
            ) : null}
            <Text style={styles.label}>SIX-DIGIT CODE</Text>
            <TextInput
              accessibilityLabel="Authenticator code"
              keyboardType="number-pad"
              value={code}
              onChangeText={value => setCode(value.replace(/\D/g, '').slice(0, 6))}
              editable={!busy}
              maxLength={6}
              placeholder="000000"
              placeholderTextColor="#758aa0"
              style={[styles.input, styles.code]}
            />
            <TouchableOpacity accessibilityRole="button" style={styles.button} disabled={busy || code.length !== 6} onPress={() => void verifyCode()}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{pending.mode === 'setup' ? 'Enable MFA' : 'Verify code'}</Text>}
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" style={styles.secondary} disabled={busy} onPress={() => void cancel()}>
              <Text style={styles.secondaryText}>Cancel and sign out</Text>
            </TouchableOpacity>
          </View>
        )}

        {message ? <Text accessibilityRole="alert" style={styles.message}>{message}</Text> : null}
        <Text style={styles.footer}>Owner access requires email verification and an authenticator code. If you lose access to the authenticator, contact an administrator for identity verification and reset.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#07111f' },
  container: { flexGrow: 1, justifyContent: 'center', padding: 24, paddingTop: 42 },
  eyebrow: { color: '#78a6cf', fontSize: 11, letterSpacing: 2, fontWeight: '700' },
  title: { color: '#f3f7fb', fontSize: 30, fontWeight: '800', marginTop: 12 },
  body: { color: '#aab8c8', fontSize: 14, lineHeight: 21, marginTop: 9 },
  card: { backgroundColor: '#12243a', borderRadius: 16, padding: 18, marginTop: 22, borderWidth: 1, borderColor: '#28415b' },
  label: { color: '#8ba7c2', fontSize: 10, fontWeight: '700', letterSpacing: 1.3, marginTop: 13, marginBottom: 7 },
  input: { backgroundColor: '#0b1929', borderColor: '#36506a', borderWidth: 1, borderRadius: 10, color: '#f3f7fb', fontSize: 15, padding: 13 },
  code: { fontSize: 23, fontWeight: '700', letterSpacing: 8, textAlign: 'center' },
  secret: { color: '#f3f7fb', backgroundColor: '#0b1929', padding: 13, borderRadius: 10, fontSize: 16, fontWeight: '700', letterSpacing: 1 },
  button: { backgroundColor: '#1769aa', borderRadius: 11, padding: 15, alignItems: 'center', marginTop: 16 },
  buttonText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  secondary: { borderWidth: 1, borderColor: '#49627b', borderRadius: 10, padding: 13, alignItems: 'center', marginTop: 10 },
  secondaryText: { color: '#dce8f4', fontSize: 13, fontWeight: '700' },
  message: { color: '#ffd18c', backgroundColor: '#3c2c1d', padding: 12, borderRadius: 10, marginTop: 16, fontSize: 12, lineHeight: 18 },
  footer: { color: '#8195aa', fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 24, marginBottom: 18 },
});
