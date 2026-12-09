import { Storage } from '@google-cloud/storage';
import { getFirestore } from 'firebase-admin/firestore';
import sharp from 'sharp';
import crypto from 'node:crypto';
import { loadConfig } from '../config/env.js';
import { getFirebaseAdminApp } from './firebaseAdmin.js';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB (safe under Vercel 4.5 MB limit)

export interface ProcessedImage {
  buffer: Buffer;
  mimeType: string;
  storageKey: string;
}

export class ImageValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageValidationError';
  }
}

export interface StorageService {
  processAndUpload(fileBuffer: Buffer, declaredMime: string, reportId: string): Promise<ProcessedImage>;
  getImageBuffer(storageKey: string): Promise<{ buffer: Buffer; mimeType: string } | null>;
}

class HybridStorageService implements StorageService {
  private gcs: Storage | null = null;
  private memoryImages = new Map<string, { buffer: Buffer; mimeType: string }>();

  private getBucket() {
    const config = loadConfig();
    if (!config.useGcs) return null;
    if (!this.gcs) {
      const saJson = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
      this.gcs = saJson
        ? new Storage({ projectId: config.gcpProjectId || undefined, credentials: JSON.parse(saJson) })
        : new Storage({ projectId: config.gcpProjectId || undefined });
    }
    return this.gcs.bucket(config.gcsBucketName);
  }

  async processAndUpload(
    fileBuffer: Buffer,
    declaredMime: string,
    reportId: string
  ): Promise<ProcessedImage> {
    if (!fileBuffer || fileBuffer.length === 0) {
      throw new ImageValidationError('Uploaded image is empty.');
    }
    if (fileBuffer.length > MAX_UPLOAD_BYTES) {
      throw new ImageValidationError('Image exceeds the 4 MB upload limit.');
    }
    if (!ALLOWED_MIME_TYPES.has(declaredMime)) {
      throw new ImageValidationError('Only JPEG, PNG, and WebP images are supported.');
    }

    let metadata: sharp.Metadata;
    try {
      metadata = await sharp(fileBuffer).metadata();
    } catch {
      throw new ImageValidationError('Invalid or corrupted image file.');
    }

    if (!metadata.format || !['jpeg', 'png', 'webp'].includes(metadata.format)) {
      throw new ImageValidationError('Actual file format does not match supported image types.');
    }

    // Resize large images & strip EXIF/GPS metadata for privacy
    const processedBuffer = await sharp(fileBuffer)
      .rotate()
      .resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 78 })
      .toBuffer();

    const hash = crypto.randomBytes(8).toString('hex');
    const storageKey = `reports/${reportId}/${hash}.webp`;
    const mimeType = 'image/webp';

    const config = loadConfig();
    const bucket = this.getBucket();
    if (bucket) {
      const file = bucket.file(storageKey);
      await file.save(processedBuffer, {
        contentType: mimeType,
        resumable: false,
        metadata: {
          cacheControl: 'private, max-age=3600',
        },
      });
    } else if (config.useFirestore && processedBuffer.length < 700 * 1024) {
      const docId = storageKey.replace(/\//g, '_');
      await getFirestore(getFirebaseAdminApp())
        .collection('reportImages')
        .doc(docId)
        .set({
          mimeType,
          base64: processedBuffer.toString('base64'),
          createdAt: new Date().toISOString(),
        });
    } else {
      this.memoryImages.set(storageKey, { buffer: processedBuffer, mimeType });
    }

    return { buffer: processedBuffer, mimeType, storageKey };
  }

  async getImageBuffer(storageKey: string): Promise<{ buffer: Buffer; mimeType: string } | null> {
    const config = loadConfig();
    const bucket = this.getBucket();
    if (bucket) {
      const file = bucket.file(storageKey);
      const [exists] = await file.exists();
      if (!exists) return null;
      const [buffer] = await file.download();
      return { buffer, mimeType: 'image/webp' };
    }
    if (config.useFirestore) {
      const docId = storageKey.replace(/\//g, '_');
      const snap = await getFirestore(getFirebaseAdminApp()).collection('reportImages').doc(docId).get();
      if (snap.exists) {
        const data = snap.data() as { base64: string; mimeType: string };
        return { buffer: Buffer.from(data.base64, 'base64'), mimeType: data.mimeType || 'image/webp' };
      }
    }
    return this.memoryImages.get(storageKey) || null;
  }
}

export const storageService: StorageService = new HybridStorageService();
