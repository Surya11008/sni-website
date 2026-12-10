import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// getAuth throws synchronously (auth/invalid-api-key) when the env config is
// missing, which would blank the whole app at import time. Fall back to a
// shaped dummy app so the UI still loads in local-only mode.
let auth: Auth;
try {
  auth = getAuth(app);
} catch (error) {
  console.error(
    'Firebase auth unavailable (missing VITE_FIREBASE_* env); continuing in local-only mode.',
    error
  );
  auth = getAuth(
    initializeApp(
      {
        apiKey: `AIzaSy${'A'.repeat(33)}`,
        authDomain: firebaseConfig.authDomain || 'localhost.firebaseapp.com',
        projectId: firebaseConfig.projectId || 'demo-project',
        appId: firebaseConfig.appId || '1:000000000000:web:0000000000000000000000',
      },
      'fallback-auth-app'
    )
  );
}
const db = getFirestore(app);

export { app, auth, db };
