import { Router } from 'express';
import { listModels } from '../adapters/video/registry.js';
import { STYLE_CATEGORIES, VIDEO_STYLES } from '../data/styles.js';

export const modelsRouter = Router();

modelsRouter.get('/models', async (_req, res, next) => {
  try {
    const models = await listModels();
    res.json({ models });
  } catch (err) {
    next(err);
  }
});

modelsRouter.get('/styles', (_req, res) => {
  res.json({
    categories: STYLE_CATEGORIES,
    styles: VIDEO_STYLES,
  });
});
