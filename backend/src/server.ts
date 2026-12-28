import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config, ensureStorageDirs } from './config.js';
import { getDb } from './db/database.js';
import { apiRateLimiter, errorHandler } from './middleware/security.js';
import { modelsRouter } from './routes/models.js';
import { promptsRouter } from './routes/prompts.js';
import { uploadsRouter } from './routes/uploads.js';
import { projectsRouter } from './routes/projects.js';
import { checkFfmpegAvailable } from './services/mediaProcessor.js';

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
    ffmpegAvailable,
    timestamp: new Date().toISOString(),
  });
});

app.use('/api', modelsRouter);
app.use('/api', promptsRouter);
app.use('/api', uploadsRouter);
app.use('/api', projectsRouter);

app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`Aether Studio backend listening on http://localhost:${config.port}`);
});
