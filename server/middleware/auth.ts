import type { Request, Response, NextFunction } from 'express';
import { getAuth } from 'firebase-admin/auth';
import { loadConfig } from '../config/env.js';
import { getFirebaseAdminApp } from '../services/firebaseAdmin.js';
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

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const config = loadConfig();
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) {
    return res.status(401).json({ success: false, error: 'Authentication token is required.' });
  }

  // Only accept evaluation persona tokens when Firebase Auth is not yet configured on the deployment
  if (!config.useFirebaseAuth) {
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
    const auth = getAuth(getFirebaseAdminApp());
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
