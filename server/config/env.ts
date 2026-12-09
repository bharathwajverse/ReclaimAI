import dotenv from 'dotenv';

dotenv.config();

export interface AppConfig {
  port: number;
  nodeEnv: string;
  appOrigin: string;
  geminiApiKey: string;
  geminiModel: string;
  gcpProjectId: string;
  gcsBucketName: string;
  isTest: boolean;
  useFirestore: boolean;
  useGcs: boolean;
  useFirebaseAuth: boolean;
}

export function loadConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const isTest = nodeEnv === 'test';
  const gcpProjectId = (process.env.GCP_PROJECT_ID || '').trim();
  const gcsBucketName = (process.env.GCS_BUCKET_NAME || '').trim();
  const firebaseProjectId = (process.env.VITE_FIREBASE_PROJECT_ID || gcpProjectId).trim();

  return {
    port: Number(process.env.PORT || 8080),
    nodeEnv,
    appOrigin: process.env.APP_ORIGIN || 'http://localhost:5173',
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModel: (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
    gcpProjectId,
    gcsBucketName,
    isTest,
    useFirestore: !isTest && Boolean(gcpProjectId),
    useGcs: !isTest && Boolean(gcsBucketName),
    useFirebaseAuth: !isTest && Boolean(firebaseProjectId),
  };
}
