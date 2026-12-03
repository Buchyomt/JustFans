import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { UPLOAD_DIR, AVATAR_DIR, safeEnsureDir } from '../middleware/upload.js';

const getImagesBucket = () => {
  const db =
    mongoose.connection.db ||
    (mongoose.connection.client ? mongoose.connection.client.db(mongoose.connection.name || 'justfans') : null);
  if (!db) return null;
  return new mongoose.mongo.GridFSBucket(db, { bucketName: 'images' });
};

/**
 * Synchronous helper for base64 thumbnails (returns local path in non-serverless dev,
 * or keeps the data URL on serverless so it never creates a broken ephemeral /uploads path).
 */
export const saveBase64Image = (dataUrl, prefix = 'thumb') => {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    return dataUrl;
  }
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  if (isServerless) {
    // Keep data URL intact on serverless if caller cannot await GridFS upload
    return dataUrl;
  }
  try {
    const matches = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!matches) return dataUrl;
    const rawExt = matches[1].split('+')[0].toLowerCase();
    const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
    const buffer = Buffer.from(matches[2], 'base64');
    const filename = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}.${ext}`;
    safeEnsureDir(UPLOAD_DIR);
    const filePath = path.join(UPLOAD_DIR, filename);
    fs.writeFileSync(filePath, buffer);
    return `/uploads/videos/${filename}`;
  } catch (err) {
    console.error('[Base64 Image Save Error]:', err.message);
    return dataUrl;
  }
};

/**
 * Permanently saves a base64 image (avatar, banner, thumbnail) to MongoDB Atlas GridFS ('images' bucket).
 * Returns `/api/images/<filename>` when persisted to GridFS, or falls back safely to the data URL.
 */
export const saveBase64ImageToGridFS = async (dataUrl, prefix = 'avatar') => {
  if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    return dataUrl;
  }

  try {
    const matches = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!matches) return dataUrl;

    const rawExt = matches[1].split('+')[0].toLowerCase();
    const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
    const mimeType = `image/${rawExt === 'jpg' ? 'jpeg' : rawExt}`;
    const buffer = Buffer.from(matches[2], 'base64');
    const filename = `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}.${ext}`;

    // Also save locally to AVATAR_DIR for quick local/warm access
    try {
      safeEnsureDir(AVATAR_DIR);
      fs.writeFileSync(path.join(AVATAR_DIR, filename), buffer);
    } catch (_diskErr) {}

    if (mongoose.connection.readyState >= 1) {
      const bucket = getImagesBucket();
      if (bucket) {
        const saved = await new Promise((resolve) => {
          const uploadStream = bucket.openUploadStream(filename, { contentType: mimeType });
          uploadStream.on('finish', () => resolve(true));
          uploadStream.on('error', (err) => {
            console.warn('[GridFS Image Save Error]:', err.message);
            resolve(false);
          });
          uploadStream.end(buffer);
        });
        if (saved) {
          return `/api/images/${filename}`;
        }
      }
    }

    // If MongoDB isn't connected on serverless, return dataUrl directly rather than an ephemeral path
    const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
    return isServerless ? dataUrl : `/api/images/${filename}`;
  } catch (err) {
    console.error('[GridFS Base64 Image Error]:', err.message);
    return dataUrl;
  }
};

/**
 * Streams a Multer-uploaded image file on disk into MongoDB Atlas GridFS ('images' bucket).
 * Returns `/api/images/<filename>` when saved, or data URL fallback if GridFS is unavailable on serverless.
 */
export const saveFileToImagesGridFS = async (file) => {
  if (!file || !file.path) return null;
  const filename = file.filename || `avatar-${Date.now()}.jpg`;
  const mimeType = file.mimetype || 'image/jpeg';

  if (mongoose.connection.readyState >= 1) {
    try {
      const bucket = getImagesBucket();
      if (bucket) {
        const saved = await new Promise((resolve) => {
          const uploadStream = bucket.openUploadStream(filename, { contentType: mimeType });
          uploadStream.on('finish', () => resolve(true));
          uploadStream.on('error', (err) => {
            console.warn('[GridFS Avatar File Save Error]:', err.message);
            resolve(false);
          });
          fs.createReadStream(file.path).pipe(uploadStream);
        });
        if (saved) {
          return `/api/images/${filename}`;
        }
      }
    } catch (err) {
      console.warn('[GridFS Avatar Upload Error]:', err.message);
    }
  }

  // Fallback: inline base64 if serverless without DB, else local /api/images/
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  if (isServerless) {
    try {
      const buf = fs.readFileSync(file.path);
      return `data:${mimeType};base64,${buf.toString('base64')}`;
    } catch (_readErr) {}
  }
  return `/api/images/${filename}`;
};
