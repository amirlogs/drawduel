import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AppError } from '../utils/errors.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
export const UPLOAD_REFERENCES_DIR = path.resolve(currentDir, '../../uploads/references');
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

function detectImageExtension(buffer: Buffer, declaredMime: string): 'png' | 'jpg' | 'webp' {
  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;

  const isJpeg =
    buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;

  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (declaredMime === 'png' && isPng) return 'png';
  if (declaredMime === 'jpeg' && isJpeg) return 'jpg';
  if (declaredMime === 'webp' && isWebp) return 'webp';

  throw new AppError(
    400,
    'INVALID_IMAGE_FILE',
    'Uploaded file content does not match a valid PNG, JPEG, or WebP image',
  );
}

export async function saveReferenceImage(dataUrl: string): Promise<string> {
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match || !match[1] || !match[2]) {
    throw new AppError(400, 'INVALID_IMAGE_FORMAT', 'Invalid base64 image data URL');
  }

  const declaredMime = match[1];
  const base64Body = match[2];
  const buffer = Buffer.from(base64Body, 'base64');

  if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
    throw new AppError(400, 'IMAGE_TOO_LARGE', 'Reference image must be between 1 byte and 2 MB');
  }

  const ext = detectImageExtension(buffer, declaredMime);
  await fs.mkdir(UPLOAD_REFERENCES_DIR, { recursive: true });

  const filename = `${randomUUID()}.${ext}`;
  const filePath = path.join(UPLOAD_REFERENCES_DIR, filename);
  await fs.writeFile(filePath, buffer);

  return `/api/uploads/references/${filename}`;
}
