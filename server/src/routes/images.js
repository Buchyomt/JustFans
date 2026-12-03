import express from 'express';
import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import { AVATAR_DIR, UPLOAD_DIR } from '../middleware/upload.js';

const router = express.Router();

const getImagesBucket = () => {
  const db =
    mongoose.connection.db ||
    (mongoose.connection.client ? mongoose.connection.client.db(mongoose.connection.name || 'justfans') : null);
  if (!db) return { db: null, bucket: null };
  return { db, bucket: new mongoose.mongo.GridFSBucket(db, { bucketName: 'images' }) };
};

const guessMimeType = (filename = '') => {
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.gif') return 'image/gif';
  if (ext === '.svg') return 'image/svg+xml';
  return 'image/jpeg';
};

// GET /api/images/:filename - Stream uploaded avatar, banner, or thumbnail from disk or MongoDB GridFS
router.get('/:filename', async (req, res) => {
  const filename = path.basename(req.params.filename || '');
  if (!filename) {
    return res.status(400).json({ success: false, message: 'Invalid image filename.' });
  }

  // 1. Check local / tmp avatar & upload directories first
  const candidates = [
    path.join(AVATAR_DIR, filename),
    path.join(UPLOAD_DIR, filename)
  ];

  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('Content-Type', guessMimeType(filename));
      return res.sendFile(filePath);
    }
  }

  // 2. Stream permanently from MongoDB Atlas GridFS (images bucket)
  if (mongoose.connection.readyState >= 1) {
    try {
      const { db, bucket } = getImagesBucket();
      if (db && bucket) {
        const files = await db.collection('images.files').find({ filename }).limit(1).toArray();
        if (files && files.length > 0) {
          const fileDoc = files[0];
          res.writeHead(200, {
            'Content-Length': fileDoc.length,
            'Content-Type': fileDoc.contentType || guessMimeType(filename),
            'Cache-Control': 'public, max-age=31536000, immutable'
          });
          return bucket.openDownloadStreamByName(fileDoc.filename).pipe(res);
        }
      }
    } catch (err) {
      console.warn('[Images GridFS Stream Error]:', err.message);
    }
  }

  return res.status(404).json({ success: false, message: 'Image not found.' });
});

export default router;
