import rateLimit from 'express-rate-limit';
import multer from 'multer';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import { Request, Response, NextFunction } from 'express';
import { config } from '../config.js';

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again shortly.' },
});

export const generationRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Generation rate limit reached. Please wait a moment.' },
});

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

export const imageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, config.storage.uploads),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ALLOWED_IMAGE_EXTS.has(ext) ? ext : '.png';
      cb(null, `img_${uuidv4()}${safeExt}`);
    },
  }),
  limits: { fileSize: config.uploadLimits.maxImageBytes },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_IMAGE_MIMES.has(file.mimetype) || !ALLOWED_IMAGE_EXTS.has(ext)) {
      cb(new Error('Only JPG, PNG, and WebP images are allowed.'));
      return;
    }
    cb(null, true);
  },
});

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/mp4',
  'audio/x-m4a',
  'audio/ogg',
]);
const ALLOWED_AUDIO_EXTS = new Set(['.mp3', '.wav', '.m4a', '.ogg']);

export const audioUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, config.storage.audio),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = ALLOWED_AUDIO_EXTS.has(ext) ? ext : '.mp3';
      cb(null, `aud_${uuidv4()}${safeExt}`);
    },
  }),
  limits: { fileSize: config.uploadLimits.maxAudioBytes },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_AUDIO_MIMES.has(file.mimetype) || !ALLOWED_AUDIO_EXTS.has(ext)) {
      cb(new Error('Only MP3, WAV, M4A, and OGG audio files are allowed.'));
      return;
    }
    cb(null, true);
  },
});

export function resolveSafeStoragePath(relativeSubdir: string, filename: string): string | null {
  const cleanName = path.basename(filename);
  if (!cleanName || cleanName !== filename) return null;
  const baseDir = path.resolve(config.storage.root, relativeSubdir);
  const full = path.resolve(baseDir, cleanName);
  if (!full.startsWith(baseDir + path.sep)) return null;
  return full;
}

export function errorHandler(err: Error, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof multer.MulterError) {
    res.status(400).json({ error: `Upload error: ${err.message}` });
    return;
  }
  res.status(400).json({ error: err.message || 'Unexpected server error' });
}
