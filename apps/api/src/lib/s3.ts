import crypto from 'node:crypto';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env.js';
import { AppError } from './errors.js';

export const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

let _s3: S3Client | null = null;

function getS3Client(): S3Client {
  if (!env.s3Enabled) {
    throw new AppError(501, 'Object storage (S3/R2/MinIO) is not configured for this deployment', 'STORAGE_NOT_CONFIGURED');
  }
  if (!_s3) {
    _s3 = new S3Client({
      region: env.S3_REGION || 'us-east-1',
      ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT } : {}),
      forcePathStyle: env.s3ForcePathStyle,
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      },
    });
  }
  return _s3;
}

export function buildSchoolObjectKey(schoolId: string, category: string, fileName: string): string {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'file';
  const safeCat = category.toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const id = crypto.randomUUID();
  return `schools/${schoolId}/${safeCat}/${id}-${safeName}`;
}

export async function createPresignedUpload(params: {
  objectKey: string;
  mimeType: string;
  sizeBytes: number;
  expiresIn?: number;
}): Promise<{ uploadUrl: string; headers: Record<string, string> }> {
  if (!ALLOWED_MIME_TYPES.has(params.mimeType)) {
    throw new AppError(400, 'Only JPEG, PNG, WebP images and PDF documents are allowed', 'INVALID_FILE_TYPE');
  }
  if (params.sizeBytes <= 0 || params.sizeBytes > MAX_FILE_BYTES) {
    throw new AppError(400, `File size must be between 1 byte and ${MAX_FILE_BYTES} bytes (5 MB)`, 'FILE_TOO_LARGE');
  }

  const client = getS3Client();
  const cmd = new PutObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: params.objectKey,
    ContentType: params.mimeType,
    ContentLength: params.sizeBytes,
  });
  const uploadUrl = await getSignedUrl(client, cmd, { expiresIn: params.expiresIn ?? 300 });
  return {
    uploadUrl,
    headers: { 'Content-Type': params.mimeType },
  };
}

export async function createPresignedDownload(objectKey: string, fileName: string, expiresIn = 300): Promise<string> {
  const client = getS3Client();
  const cmd = new GetObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: objectKey,
    ResponseContentDisposition: `inline; filename="${fileName.replace(/"/g, '')}"`,
  });
  return getSignedUrl(client, cmd, { expiresIn });
}
