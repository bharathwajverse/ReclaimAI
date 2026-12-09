import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';

export interface FirebasePublicConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

const buildTimeConfig: FirebasePublicConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

let resolvedConfig: FirebasePublicConfig = { ...buildTimeConfig };
let app: FirebaseApp | null = null;
let auth: Auth | null = null;

export function hasFirebaseConfig(cfg = resolvedConfig): boolean {
  return Boolean(cfg.apiKey && cfg.authDomain && cfg.projectId);
}

export async function initFirebaseAuth(): Promise<Auth | null> {
  if (!hasFirebaseConfig(resolvedConfig)) {
    try {
      const res = await fetch('/api/config');
      if (res.ok) {
        const json = await res.json();
        const remote = json?.data?.firebase as FirebasePublicConfig | undefined;
        if (remote && hasFirebaseConfig(remote)) {
          resolvedConfig = remote;
        }
      }
    } catch {
      // Fallback to local-dev mode if runtime config is unavailable
    }
  }

  if (!hasFirebaseConfig(resolvedConfig)) return null;
  if (!app) {
    app = getApps().length ? getApps()[0] : initializeApp(resolvedConfig);
  }
  if (!auth) {
    auth = getAuth(app);
  }
  return auth;
}

export function getFirebaseAuth(): Auth | null {
  if (!hasFirebaseConfig(resolvedConfig)) return null;
  if (!app) {
    app = getApps().length ? getApps()[0] : initializeApp(resolvedConfig);
  }
  if (!auth) {
    auth = getAuth(app);
  }
  return auth;
}
