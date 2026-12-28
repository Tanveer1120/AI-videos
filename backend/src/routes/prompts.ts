import { Router } from 'express';
import { z } from 'zod';
import { enhancePrompt } from '../services/promptEnhancer.js';
import { planStory } from '../services/storyPlanner.js';
import { getModelAdapter } from '../adapters/video/registry.js';

export const promptsRouter = Router();

const enhanceSchema = z.object({
  prompt: z.string().min(2).max(2000),
  styleIds: z.array(z.string()).optional(),
  customStyle: z.string().max(500).optional(),
  settings: z
    .object({
      cameraMovement: z.string().optional(),
      cameraAngle: z.string().optional(),
      lighting: z.string().optional(),
    })
    .optional(),
});

promptsRouter.post('/prompts/enhance', async (req, res, next) => {
  try {
    const parsed = enhanceSchema.parse(req.body);
    const result = await enhancePrompt(parsed);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

const planStorySchema = z.object({
  prompt: z.string().min(2).max(4000),
  targetDurationSeconds: z.number().int().min(4).max(300),
  modelId: z.string().default('wan-2.2'),
  styleIds: z.array(z.string()).optional(),
  customStyle: z.string().max(500).optional(),
});

promptsRouter.post('/stories/plan', async (req, res, next) => {
  try {
    const parsed = planStorySchema.parse(req.body);
    const adapter = getModelAdapter(parsed.modelId);
    const maxClipSeconds = adapter?.capabilities.maxClipSeconds ?? 8;
    const plan = await planStory({
      prompt: parsed.prompt,
      targetDurationSeconds: parsed.targetDurationSeconds,
      maxClipSeconds,
      styleIds: parsed.styleIds,
      customStyle: parsed.customStyle,
    });
    res.json(plan);
  } catch (err) {
    next(err);
  }
});
