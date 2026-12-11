import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

// These client settings identify the public Android app registered in Firebase.
// Authorization is enforced by Firebase Auth and the VIGIL API, never by hiding this config.
const firebaseConfig = {
  apiKey: 'AIzaSyBO5kT8GPJ1nWeV7c8uWz7CPrYiKqKNzkM',
  authDomain: 'vigil-intelligence-a8778.firebaseapp.com',
  projectId: 'vigil-intelligence-a8778',
  storageBucket: 'vigil-intelligence-a8778.firebasestorage.app',
  messagingSenderId: '205888263287',
  appId: '1:205888263287:android:5908ae7b5dbbb08cf7a272',
};

const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

/** React Native Auth uses in-memory persistence; owner credentials aren't written to AsyncStorage. */
export const auth = getAuth(firebaseApp);
