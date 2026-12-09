import { initializeApp, getApps, applicationDefault, cert, type App } from 'firebase-admin/app';
import { loadConfig } from '../config/env.js';

export function getFirebaseAdminApp(): App {
  if (getApps().length > 0) return getApps()[0];

  const config = loadConfig();
  const saJson = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();

  if (saJson) {
    const parsed = JSON.parse(saJson);
    return initializeApp({
      credential: cert(parsed),
      projectId: config.gcpProjectId || parsed.project_id || undefined,
    });
  }

  if (config.isCloudRun || process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return initializeApp({
      credential: applicationDefault(),
      projectId: config.gcpProjectId || undefined,
    });
  }

  return initializeApp({
    projectId: config.firebaseProjectId || config.gcpProjectId || undefined,
  });
}
