import dotenv from 'dotenv';

dotenv.config();

export interface AppConfig {
  port: number;
  nodeEnv: string;
  appOrigin: string;
  geminiApiKey: string;
  geminiModel: string;
  gcpProjectId: string;
  firebaseProjectId: string;
  gcsBucketName: string;
  isTest: boolean;
  isCloudRun: boolean;
  isVercel: boolean;
  useFirestore: boolean;
  useGcs: boolean;
  useFirebaseAuth: boolean;
}

export function loadConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const isTest = nodeEnv === 'test';
  const isCloudRun = Boolean(process.env.K_SERVICE);
  const isVercel = process.env.VERCEL === '1';
  const gcpProjectId = (process.env.GCP_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || '').trim();
  const gcsBucketName = (process.env.GCS_BUCKET_NAME || '').trim();
  const firebaseProjectId = (
    process.env.VITE_FIREBASE_PROJECT_ID ||
    process.env.FIREBASE_PROJECT_ID ||
    gcpProjectId
  ).trim();
  const hasExplicitCreds = Boolean(
    (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim() ||
      (process.env.GOOGLE_APPLICATION_CREDENTIALS || '').trim() ||
      isCloudRun
  );

  const hasFirebaseClient = Boolean((process.env.VITE_FIREBASE_API_KEY || '').trim());

  return {
    port: Number(process.env.PORT || 8080),
    nodeEnv,
    appOrigin: process.env.APP_ORIGIN || 'http://localhost:5173',
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModel: (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
    gcpProjectId,
    firebaseProjectId,
    gcsBucketName,
    isTest,
    isCloudRun,
    isVercel,
    useFirestore: !isTest && Boolean(gcpProjectId) && hasExplicitCreds,
    useGcs: !isTest && Boolean(gcsBucketName) && hasExplicitCreds,
    useFirebaseAuth: !isTest && Boolean(firebaseProjectId) && hasFirebaseClient,
  };
}
