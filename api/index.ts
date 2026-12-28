import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config, ensureStorageDirs } from '../backend/src/config.js';
import { getDb } from '../backend/src/db/database.js';
import { apiRateLimiter, errorHandler } from '../backend/src/middleware/security.js';
import { modelsRouter } from '../backend/src/routes/models.js';
import { promptsRouter } from '../backend/src/routes/prompts.js';
import { uploadsRouter } from '../backend/src/routes/uploads.js';
import { projectsRouter } from '../backend/src/routes/projects.js';
import { checkFfmpegAvailable } from '../backend/src/services/mediaProcessor.js';

ensureStorageDirs();
getDb();

const app = express();

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(cors({ origin: config.corsOrigin }));
app.use(express.json({ limit: '4mb' }));
app.use('/api', apiRateLimiter);

app.use('/media/uploads', express.static(config.storage.uploads));
app.use('/media/audio', express.static(config.storage.audio));
app.use('/media/clips', express.static(config.storage.clips));
app.use('/media/exports', express.static(config.storage.exports));
app.use('/media/thumbnails', express.static(config.storage.thumbnails));

app.get('/api/health', async (_req, res) => {
  const ffmpegAvailable = await checkFfmpegAvailable();
  res.json({
    status: 'ok',
    runtime: config.isVercel ? 'vercel-serverless' : 'node-server',
    ffmpegAvailable,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api', modelsRouter);
app.use('/api', promptsRouter);
app.use('/api', uploadsRouter);
app.use('/api', projectsRouter);

app.use(errorHandler);

export default app;
