import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import authRoutes from './routes/auth.js';
import creatorsRoutes from './routes/creators.js';
import postsRoutes from './routes/posts.js';
import subscriptionsRoutes from './routes/subscriptions.js';
import messagesRoutes from './routes/messages.js';
import analyticsRoutes from './routes/analytics.js';
import videosRoutes from './routes/videos.js';
import imagesRoutes from './routes/images.js';
import { connectDB } from './config/db.js';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from both server/.env and root/.env
dotenv.config({ path: path.join(__dirname, '../.env') });
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware - Increase payload limit to 100MB for 4K video thumbnails & multipart metadata
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: true, limit: '100mb' }));

// Database auto-reconnect middleware for Serverless (Vercel)
app.use(async (req, res, next) => {
  if (req.path === '/api/health' || req.path === '/health') {
    return next();
  }
  if (mongoose.connection.readyState < 1) {
    try {
      await connectDB();
    } catch (err) {
      console.error('[MongoDB Serverless Connect Error]:', err.message);
    }
  }
  next();
});

// Fallback streamer for /uploads/videos/:filename (and legacy image paths)
app.get(['/uploads/videos/:filename', '/api/uploads/videos/:filename'], async (req, res) => {
  const filename = path.basename(req.params.filename || '');
  const localFile = path.join(__dirname, '../uploads/videos', filename);
  if (fs.existsSync(localFile)) {
    return res.sendFile(localFile);
  }

  // If this is an image file (avatar, banner, thumb), check images GridFS bucket and NEVER redirect to oceans.mp4
  const isImageFile = /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(filename) || /^(avatar|banner|thumb)-/i.test(filename);
  if (isImageFile) {
    if (mongoose.connection.readyState >= 1) {
      try {
        const db = mongoose.connection.db || (mongoose.connection.client ? mongoose.connection.client.db(mongoose.connection.name || 'justfans') : null);
        if (db) {
          const bucket = new mongoose.mongo.GridFSBucket(db, { bucketName: 'images' });
          const files = await db.collection('images.files').find({ filename }).limit(1).toArray();
          if (files && files.length > 0) {
            const fileDoc = files[0];
            res.writeHead(200, {
              'Content-Length': fileDoc.length,
              'Content-Type': fileDoc.contentType || 'image/jpeg',
              'Cache-Control': 'public, max-age=31536000, immutable'
            });
            return bucket.openDownloadStreamByName(fileDoc.filename).pipe(res);
          }
        }
      } catch (e) {
        console.warn('[Uploads Image GridFS notice]:', e.message);
      }
    }
    return res.status(404).json({ success: false, message: 'Image not found.' });
  }

  // Stream from MongoDB Atlas GridFS if present
  if (mongoose.connection.readyState >= 1) {
    try {
      const db = mongoose.connection.db || (mongoose.connection.client ? mongoose.connection.client.db(mongoose.connection.name || 'justfans') : null);
      if (db) {
        const bucket = new mongoose.mongo.GridFSBucket(db, { bucketName: 'videos' });
        const cleanName = filename.replace(/\.(mp4|mov|webm|mkv|m4v)$/i, '');
        const files = await db.collection('videos.files').find({
          $or: [
            { filename },
            { filename: `${cleanName}.mp4` },
            { filename: new RegExp(`^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) }
          ]
        }).toArray();

        if (files && files.length > 0) {
          const fileDoc = files[0];
          const range = req.headers.range;
          if (range) {
            const parts = range.replace(/bytes=/, "").split("-");
            const start = parseInt(parts[0], 10);
            const end = parts[1] ? parseInt(parts[1], 10) : fileDoc.length - 1;
            const chunksize = (end - start) + 1;

            res.writeHead(206, {
              'Content-Range': `bytes ${start}-${end}/${fileDoc.length}`,
              'Accept-Ranges': 'bytes',
              'Content-Length': chunksize,
              'Content-Type': fileDoc.contentType || 'video/mp4',
            });

            return bucket.openDownloadStreamByName(fileDoc.filename, { start, end: end + 1 }).pipe(res);
          } else {
            res.writeHead(200, {
              'Content-Length': fileDoc.length,
              'Content-Type': fileDoc.contentType || 'video/mp4',
              'Accept-Ranges': 'bytes'
            });
            return bucket.openDownloadStreamByName(fileDoc.filename).pipe(res);
          }
        }
      }
    } catch (e) {
      console.warn('[Uploads GridFS stream notice]:', e.message);
    }
  }

  return res.redirect(302, 'https://vjs.zencdn.net/v/oceans.mp4');
});

// Serve static uploaded video & image files from /uploads directory
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
// Also serve public client assets (e.g. FhNtifmVQAEZDgwy.jpg) if fetched from server port
app.use(express.static(path.join(__dirname, '../../client/public')));

// Serve production built client if present
const clientDistPath = path.join(__dirname, '../../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
}

// API Health Check
app.get(['/api/health', '/health'], (req, res) => {
  const isMongoConnected = mongoose.connection.readyState === 1;
  res.json({
    status: 'ok',
    app: 'JustFans Server',
    database: isMongoConnected 
      ? `MongoDB Atlas Connected (${mongoose.connection.name})` 
      : 'In-Memory / File-Storage',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// Mount Routes (supporting both /api/* and /* for Vercel Serverless Function compatibility)
const mountRoutes = (prefix = '') => {
  app.use(`${prefix}/auth`, authRoutes);
  app.use(`${prefix}/creators`, creatorsRoutes);
  app.use(`${prefix}/posts`, postsRoutes);
  app.use(`${prefix}/subscriptions`, subscriptionsRoutes);
  app.use(`${prefix}/messages`, messagesRoutes);
  app.use(`${prefix}/analytics`, analyticsRoutes);
  app.use(`${prefix}/videos`, videosRoutes);
  app.use(`${prefix}/images`, imagesRoutes);
};

// Also stream legacy /uploads/avatars/:filename paths via images GridFS route
app.use('/uploads/avatars', imagesRoutes);
app.use('/api/uploads/avatars', imagesRoutes);

mountRoutes('/api');
mountRoutes('');

// SPA Client Routing fallback (serves index.html for browser routes if client is built)
if (fs.existsSync(clientDistPath)) {
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
      return next();
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

// 404 Route handler for API endpoints
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint ${req.originalUrl} not found.`
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('[JustFans Error]:', err);
  res.status(500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

// Start Server after connecting to Database
const startServer = async () => {
  await connectDB();

  app.listen(PORT, () => {
    console.log(`🚀 JustFans Server running smoothly on http://localhost:${PORT}`);
    console.log(`📡 Health Check: http://localhost:${PORT}/api/health`);
    console.log(`🎬 Video Uploads served at: http://localhost:${PORT}/uploads/videos/`);
    console.log(`=============================================================\n`);
  });
};

if (!process.env.VERCEL) {
  startServer();
}

export default app;
export { app, startServer };
