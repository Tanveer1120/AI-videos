import { Router } from 'express';
import path from 'node:path';
import fs from 'node:fs/promises';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import {
  createProject,
  deleteProjectById,
  deleteSceneById,
  getProjectById,
  listProjects,
  updateProjectFields,
  updateSceneFields,
} from '../db/database.js';
import { getModelAdapter } from '../adapters/video/registry.js';
import { buildStylePromptParts } from '../data/styles.js';
import { planStory } from '../services/storyPlanner.js';
import { jobQueue, JobEvent } from '../services/jobQueue.js';
import { composeProjectVideo, generateThumbnail } from '../services/mediaProcessor.js';
import { generationRateLimiter, resolveSafeStoragePath } from '../middleware/security.js';
import { config } from '../config.js';
import { ProjectRecord, SceneRecord } from '../types/index.js';

export const projectsRouter = Router();

const createProjectSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  mode: z.enum(['text-to-video', 'image-to-video']).default('text-to-video'),
  modelId: z.string().default('wan-2.2'),
  prompt: z.string().min(2).max(4000),
  enhancedPrompt: z.string().max(5000).optional(),
  negativePrompt: z.string().max(2000).optional(),
  styleIds: z.array(z.string()).default([]),
  customStyle: z.string().max(500).default(''),
  targetDurationSeconds: z.number().int().min(4).max(300).default(8),
  referenceImageFilename: z.string().optional(),
  audioFilename: z.string().optional(),
  settings: z.object({
    aspectRatio: z.enum(['16:9', '9:16', '1:1', '4:3', 'custom']).default('16:9'),
    customWidth: z.number().int().min(256).max(3840).optional(),
    customHeight: z.number().int().min(256).max(2160).optional(),
    resolution: z.enum(['480p', '720p', '1080p', '4k']).default('720p'),
    fps: z.number().int().min(12).max(60).default(24),
    cameraMovement: z.string().optional(),
    cameraAngle: z.string().optional(),
    lighting: z.string().optional(),
    motionIntensity: z.number().int().min(1).max(10).optional(),
    visualQuality: z.enum(['draft', 'standard', 'high']).optional(),
    seed: z.number().int().optional(),
    variations: z.number().int().min(1).max(4).optional(),
  }),
  customScenes: z
    .array(
      z.object({
        title: z.string().min(1).max(120),
        prompt: z.string().min(2).max(4000),
        durationSeconds: z.number().int().min(3).max(15),
      })
    )
    .optional(),
});

projectsRouter.get('/projects', (_req, res) => {
  res.json({ projects: listProjects() });
});

projectsRouter.get('/projects/:id', (req, res) => {
  const project = getProjectById(req.params.id);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  res.json({ project });
});

projectsRouter.post('/projects/generate', generationRateLimiter, async (req, res, next) => {
  try {
    const body = createProjectSchema.parse(req.body);
    const adapter = getModelAdapter(body.modelId);
    if (!adapter) {
      res.status(400).json({ error: `Unknown model: ${body.modelId}` });
      return;
    }

    const availability = await adapter.checkAvailability();
    if (!availability.available) {
      res.status(503).json({
        code: 'MODEL_NOT_CONFIGURED',
        error: `${adapter.name} is not configured or unreachable (${availability.statusMessage}).`,
        modelId: adapter.id,
        setupInstructions: adapter.setupInstructions,
      });
      return;
    }

    let refImagePath: string | null = null;
    if (body.referenceImageFilename) {
      refImagePath = resolveSafeStoragePath('uploads', body.referenceImageFilename);
      if (!refImagePath) {
        res.status(400).json({ error: 'Invalid reference image filename.' });
        return;
      }
    }

    let audioPath: string | null = null;
    let audioUrl: string | null = null;
    if (body.audioFilename) {
      audioPath = resolveSafeStoragePath('audio', body.audioFilename);
      if (audioPath) {
        audioUrl = `/media/audio/${path.basename(audioPath)}`;
      }
    }

    const projectId = uuidv4();
    const now = new Date().toISOString();
    const effectivePrompt = (body.enhancedPrompt || body.prompt).trim();
    const styleParts = buildStylePromptParts(body.styleIds, body.customStyle);
    const combinedNegative = [body.negativePrompt, styleParts.negative].filter(Boolean).join(', ');

    const plannedScenes = body.customScenes?.length
      ? body.customScenes.map((s, idx) => ({
          index: idx,
          title: s.title,
          prompt: s.prompt,
          negativePrompt: combinedNegative,
          durationSeconds: s.durationSeconds,
          cameraDirection: '',
          continuityNotes: '',
        }))
      : (
          await planStory({
            prompt: effectivePrompt,
            targetDurationSeconds: body.targetDurationSeconds,
            maxClipSeconds: adapter.capabilities.maxClipSeconds,
            styleIds: body.styleIds,
            customStyle: body.customStyle,
          })
        ).scenes;

    const project: ProjectRecord = {
      id: projectId,
      title: body.title || body.prompt.slice(0, 48).trim(),
      mode: body.mode,
      modelId: body.modelId,
      prompt: body.prompt,
      enhancedPrompt: effectivePrompt,
      negativePrompt: combinedNegative,
      styleIds: body.styleIds,
      customStyle: body.customStyle,
      targetDurationSeconds: body.targetDurationSeconds,
      settings: body.settings,
      status: 'queued',
      progress: 0,
      outputVideoPath: null,
      outputVideoUrl: null,
      thumbnailUrl: null,
      audioPath,
      audioUrl,
      subtitles: [],
      errorMessage: null,
      createdAt: now,
      updatedAt: now,
    };

    const sceneRecords: SceneRecord[] = plannedScenes.map((s, idx) => ({
      id: uuidv4(),
      projectId,
      sceneIndex: idx,
      title: s.title,
      prompt: s.prompt,
      negativePrompt: s.negativePrompt || combinedNegative,
      durationSeconds: s.durationSeconds,
      trimStart: 0,
      trimEnd: null,
      status: 'queued',
      progress: 0,
      clipPath: null,
      clipUrl: null,
      thumbnailUrl: null,
      referenceImagePath: idx === 0 ? refImagePath : null,
      errorMessage: null,
      seed: body.settings.seed ?? null,
      createdAt: now,
      updatedAt: now,
    }));

    createProject(project, sceneRecords);
    jobQueue.enqueue(projectId);

    res.status(202).json({
      project: getProjectById(projectId),
    });
  } catch (err) {
    next(err);
  }
});

projectsRouter.get('/projects/:id/stream', (req, res) => {
  const projectId = req.params.id;
  const project = getProjectById(projectId);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  res.write(`data: ${JSON.stringify({ projectId, status: project.status, progress: project.progress, project })}\n\n`);

  const onUpdate = (evt: JobEvent) => {
    res.write(`data: ${JSON.stringify(evt)}\n\n`);
    if (evt.status === 'completed' || evt.status === 'failed' || evt.status === 'cancelled') {
      cleanup();
      res.end();
    }
  };

  const cleanup = () => {
    jobQueue.off(`project:${projectId}`, onUpdate);
  };

  jobQueue.on(`project:${projectId}`, onUpdate);
  req.on('close', cleanup);
});

projectsRouter.post('/projects/:id/cancel', (req, res) => {
  const ok = jobQueue.cancel(req.params.id);
  res.json({ cancelled: ok, project: getProjectById(req.params.id) });
});

projectsRouter.post('/projects/:id/retry', (req, res) => {
  const project = getProjectById(req.params.id);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  updateProjectFields(project.id, { status: 'queued', errorMessage: null });
  for (const s of project.scenes || []) {
    if (s.status === 'failed' || s.status === 'cancelled') {
      updateSceneFields(s.id, { status: 'queued', progress: 0, errorMessage: null });
    }
  }
  jobQueue.enqueue(project.id);
  res.json({ project: getProjectById(project.id) });
});

const updateSceneSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  prompt: z.string().min(2).max(4000).optional(),
  trimStart: z.number().min(0).optional(),
  trimEnd: z.number().min(0).nullable().optional(),
  sceneIndex: z.number().int().min(0).optional(),
});

projectsRouter.patch('/projects/:id/scenes/:sceneId', (req, res, next) => {
  try {
    const body = updateSceneSchema.parse(req.body);
    updateSceneFields(req.params.sceneId, body);
    res.json({ project: getProjectById(req.params.id) });
  } catch (err) {
    next(err);
  }
});

projectsRouter.post('/projects/:id/scenes/:sceneId/regenerate', (req, res) => {
  const project = getProjectById(req.params.id);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  updateSceneFields(req.params.sceneId, {
    status: 'queued',
    progress: 0,
    clipPath: null,
    clipUrl: null,
    errorMessage: null,
  });
  updateProjectFields(project.id, { status: 'queued', errorMessage: null });
  jobQueue.enqueue(project.id);
  res.json({ project: getProjectById(project.id) });
});

projectsRouter.delete('/projects/:id/scenes/:sceneId', (req, res) => {
  deleteSceneById(req.params.sceneId);
  res.json({ project: getProjectById(req.params.id) });
});

const exportSchema = z.object({
  resolution: z.enum(['480p', '720p', '1080p', '4k']).optional(),
  subtitles: z
    .array(
      z.object({
        id: z.string(),
        startSeconds: z.number().min(0),
        endSeconds: z.number().min(0),
        text: z.string().min(1),
      })
    )
    .optional(),
  sceneOrder: z.array(z.string()).optional(),
});

projectsRouter.post('/projects/:id/export', async (req, res, next) => {
  try {
    const project = getProjectById(req.params.id);
    if (!project) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    const body = exportSchema.parse(req.body);

    if (body.sceneOrder) {
      body.sceneOrder.forEach((sceneId, idx) => {
        updateSceneFields(sceneId, { sceneIndex: idx });
      });
    }
    if (body.subtitles) {
      updateProjectFields(project.id, { subtitles: body.subtitles });
    }

    const updated = getProjectById(project.id)!;
    const exportSettings = {
      ...updated.settings,
      resolution: body.resolution || updated.settings.resolution,
    };

    const exportFilename = `${project.id}_export_${Date.now()}.mp4`;
    const exportPath = path.join(config.storage.exports, exportFilename);

    await composeProjectVideo({
      projectId: project.id,
      scenes: updated.scenes || [],
      outputPath: exportPath,
      settings: exportSettings,
      audioPath: updated.audioPath,
      subtitles: updated.subtitles,
    });

    const thumbName = `${project.id}_thumb.jpg`;
    await generateThumbnail(exportPath, path.join(config.storage.thumbnails, thumbName)).catch(() => {});

    updateProjectFields(project.id, {
      status: 'completed',
      progress: 100,
      outputVideoPath: exportPath,
      outputVideoUrl: `/media/exports/${exportFilename}`,
      thumbnailUrl: `/media/thumbnails/${thumbName}`,
    });

    res.json({ project: getProjectById(project.id) });
  } catch (err) {
    next(err);
  }
});

projectsRouter.get('/projects/:id/download', async (req, res) => {
  const project = getProjectById(req.params.id);
  if (!project || !project.outputVideoPath) {
    res.status(404).json({ error: 'Rendered video not found.' });
    return;
  }
  try {
    await fs.access(project.outputVideoPath);
    const safeTitle = project.title.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 48) || 'video';
    res.download(project.outputVideoPath, `${safeTitle}.mp4`);
  } catch {
    res.status(404).json({ error: 'Video file no longer exists on disk.' });
  }
});

projectsRouter.delete('/projects/:id', async (req, res) => {
  const project = getProjectById(req.params.id);
  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  jobQueue.cancel(project.id);
  if (project.outputVideoPath) {
    await fs.unlink(project.outputVideoPath).catch(() => {});
  }
  for (const s of project.scenes || []) {
    if (s.clipPath) await fs.unlink(s.clipPath).catch(() => {});
  }
  deleteProjectById(project.id);
  res.json({ deleted: true });
});
