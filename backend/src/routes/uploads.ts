import { Router } from 'express';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { audioUpload, imageUpload } from '../middleware/security.js';
import {
  generateBackgroundMusic,
  generateVoiceover,
  getAudioCapabilities,
} from '../services/audioService.js';
import { config } from '../config.js';
import { getProjectById, updateProjectFields } from '../db/database.js';

export const uploadsRouter = Router();

uploadsRouter.post('/uploads/image', imageUpload.single('image'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No image file provided.' });
    return;
  }
  res.json({
    filename: req.file.filename,
    path: req.file.path,
    url: `/media/uploads/${req.file.filename}`,
    size: req.file.size,
    mimetype: req.file.mimetype,
  });
});

uploadsRouter.post('/uploads/audio', audioUpload.single('audio'), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'No audio file provided.' });
    return;
  }
  const projectId = typeof req.body?.projectId === 'string' ? req.body.projectId : '';
  if (projectId && getProjectById(projectId)) {
    updateProjectFields(projectId, {
      audioPath: req.file.path,
      audioUrl: `/media/audio/${req.file.filename}`,
    });
  }
  res.json({
    filename: req.file.filename,
    path: req.file.path,
    url: `/media/audio/${req.file.filename}`,
    size: req.file.size,
    mimetype: req.file.mimetype,
  });
});

uploadsRouter.get('/audio/capabilities', (_req, res) => {
  res.json(getAudioCapabilities());
});

const generateAudioSchema = z.object({
  type: z.enum(['music', 'tts']),
  prompt: z.string().min(2).max(1000),
  durationSeconds: z.number().int().min(3).max(300).optional(),
  voiceId: z.string().optional(),
  projectId: z.string().optional(),
});

uploadsRouter.post('/audio/generate', async (req, res) => {
  try {
    const parsed = generateAudioSchema.parse(req.body);
    const filename = `gen_aud_${uuidv4()}.mp3`;
    const outPath = path.join(config.storage.audio, filename);

    if (parsed.type === 'music') {
      await generateBackgroundMusic(parsed.prompt, parsed.durationSeconds || 15, outPath);
    } else {
      await generateVoiceover(parsed.prompt, parsed.voiceId || 'narrator-warm', outPath);
    }

    if (parsed.projectId && getProjectById(parsed.projectId)) {
      updateProjectFields(parsed.projectId, {
        audioPath: outPath,
        audioUrl: `/media/audio/${filename}`,
      });
    }

    res.json({
      filename,
      url: `/media/audio/${filename}`,
      path: outPath,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Audio generation failed';
    res.status(400).json({ error: message, code: 'AUDIO_NOT_CONFIGURED' });
  }
});
