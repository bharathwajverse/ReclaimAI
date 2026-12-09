import type { Request, Response, NextFunction } from 'express';
import { initializeApp, getApps, applicationDefault } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { loadConfig } from '../config/env.js';
import { getStore } from '../services/store.js';

export interface AuthenticatedUser {
  uid: string;
  email: string;
  displayName: string;
  role: 'student' | 'staff' | 'admin';
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

function ensureAdminAuth() {
  const config = loadConfig();
  if (getApps().length === 0) {
    initializeApp({
      credential: applicationDefault(),
      projectId: config.gcpProjectId || undefined,
    });
  }
  return getAuth(getApps()[0]);
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const config = loadConfig();
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    return res.status(401).json({ success: false, error: 'Authentication token is required.' });
  }

  // In test mode or local-only dev without Firebase project configured, allow deterministic test tokens
  if (!config.useFirebaseAuth && (config.isTest || config.nodeEnv === 'development')) {
    if (token.startsWith('demo-user:')) {
      const [, uid, email = 'student@aurora.edu', name = 'Campus User'] = token.split(':');
      const user: AuthenticatedUser = {
        uid: uid || 'demo-student',
        email,
        displayName: name,
        role: uid?.includes('staff') ? 'staff' : 'student',
      };
      await getStore().upsertUser({ ...user, createdAt: new Date().toISOString() });
      req.user = user;
      return next();
    }
    return res.status(401).json({ success: false, error: 'Invalid development authentication token.' });
  }

  try {
    const auth = ensureAdminAuth();
    const decoded = await auth.verifyIdToken(token);
    const store = getStore();
    const existing = await store.getUser(decoded.uid);
    const user: AuthenticatedUser = {
      uid: decoded.uid,
      email: decoded.email || 'unknown@campus.edu',
      displayName: decoded.name || decoded.email?.split('@')[0] || 'Campus Member',
      role: existing?.role || 'student',
    };
    await store.upsertUser({
      ...user,
      createdAt: existing?.createdAt || new Date().toISOString(),
    });
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ success: false, error: 'Invalid or expired authentication token.' });
  }
}
