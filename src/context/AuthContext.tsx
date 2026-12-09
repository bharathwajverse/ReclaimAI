import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { getFirebaseAuth, initFirebaseAuth } from '../lib/firebase';
import { setAuthTokenProvider } from '../lib/api';

export interface SessionUser {
  uid: string;
  email: string;
  displayName: string;
  mode: 'firebase' | 'local-dev';
}

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  firebaseEnabled: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<void>;
  loginLocalDev: (uid: string, email: string, displayName: string) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const LOCAL_DEV_KEY = 'reclaimai_dev_session';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [firebaseEnabled, setFirebaseEnabled] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsub: (() => void) | undefined;
    let active = true;

    initFirebaseAuth().then((fbAuth) => {
      if (!active) return;
      if (fbAuth) {
        setFirebaseEnabled(true);
        unsub = onAuthStateChanged(fbAuth, (u) => {
          setFirebaseUser(u);
          if (u) {
            setUser({
              uid: u.uid,
              email: u.email || '',
              displayName: u.displayName || u.email?.split('@')[0] || 'Campus User',
              mode: 'firebase',
            });
          } else {
            setUser(null);
          }
          setLoading(false);
        });
      } else {
        setFirebaseEnabled(false);
        const saved = localStorage.getItem(LOCAL_DEV_KEY);
        if (saved) {
          try {
            setUser(JSON.parse(saved) as SessionUser);
          } catch {
            localStorage.removeItem(LOCAL_DEV_KEY);
          }
        }
        setLoading(false);
      }
    });

    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, []);

  useEffect(() => {
    setAuthTokenProvider(async () => {
      if (firebaseUser) {
        return firebaseUser.getIdToken();
      }
      if (user && user.mode === 'local-dev') {
        return `demo-user:${user.uid}:${user.email}:${user.displayName}`;
      }
      return null;
    });
  }, [firebaseUser, user]);

  async function login(email: string, password: string) {
    const fbAuth = getFirebaseAuth();
    if (!fbAuth) {
      throw new Error('Firebase Auth is not configured. Use Local Campus Session below.');
    }
    await signInWithEmailAndPassword(fbAuth, email, password);
  }

  async function register(email: string, password: string, displayName: string) {
    const fbAuth = getFirebaseAuth();
    if (!fbAuth) {
      throw new Error('Firebase Auth is not configured. Use Local Campus Session below.');
    }
    const cred = await createUserWithEmailAndPassword(fbAuth, email, password);
    if (displayName.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim() });
    }
  }

  function loginLocalDev(uid: string, email: string, displayName: string) {
    const devUser: SessionUser = { uid, email, displayName, mode: 'local-dev' };
    localStorage.setItem(LOCAL_DEV_KEY, JSON.stringify(devUser));
    setUser(devUser);
  }

  async function logout() {
    const fbAuth = getFirebaseAuth();
    if (fbAuth && firebaseUser) {
      await signOut(fbAuth);
    }
    localStorage.removeItem(LOCAL_DEV_KEY);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        firebaseEnabled,
        login,
        register,
        loginLocalDev,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
