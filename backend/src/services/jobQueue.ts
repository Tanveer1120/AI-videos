import { EventEmitter } from 'node:events';
import path from 'node:path';
import { config } from '../config.js';
import { getModelAdapter } from '../adapters/video/registry.js';
import { ModelNotConfiguredError } from '../adapters/video/base.js';
import {
  getProjectById,
  updateProjectFields,
  updateSceneFields,
} from '../db/database.js';
import {
  composeProjectVideo,
  extractLastFrame,
  generateThumbnail,
} from './mediaProcessor.js';
import { JobStatus, ProjectRecord } from '../types/index.js';

export interface JobEvent {
  projectId: string;
  status: JobStatus;
  progress: number;
  message: string;
  project?: ProjectRecord;
}

class VideoJobQueue extends EventEmitter {
  private queue: string[] = [];
  private activeCount = 0;
  private abortControllers = new Map<string, AbortController>();

  enqueue(projectId: string): void {
    if (!this.queue.includes(projectId) && !this.abortControllers.has(projectId)) {
      this.queue.push(projectId);
      this.emitUpdate(projectId, 'queued', 0, 'Queued for generation...');
      void this.processNext();
    }
  }

  cancel(projectId: string): boolean {
    const idx = this.queue.indexOf(projectId);
    if (idx !== -1) {
      this.queue.splice(idx, 1);
      updateProjectFields(projectId, { status: 'cancelled', errorMessage: 'Cancelled by user.' });
      this.emitUpdate(projectId, 'cancelled', 0, 'Generation cancelled.');
      return true;
    }

    const controller = this.abortControllers.get(projectId);
    if (controller) {
      controller.abort();
      updateProjectFields(projectId, { status: 'cancelled', errorMessage: 'Cancelled by user.' });
      this.emitUpdate(projectId, 'cancelled', 0, 'Generation cancelled.');
      return true;
    }
    return false;
  }

  private emitUpdate(projectId: string, status: JobStatus, progress: number, message: string): void {
    const project = getProjectById(projectId) || undefined;
    const event: JobEvent = { projectId, status, progress, message, project };
    this.emit(`project:${projectId}`, event);
  }

  private async processNext(): Promise<void> {
    if (this.activeCount >= config.maxConcurrentGpuJobs) return;
    const projectId = this.queue.shift();
    if (!projectId) return;

    this.activeCount++;
    const controller = new AbortController();
    this.abortControllers.set(projectId, controller);

    try {
      await this.runProject(projectId, controller.signal);
    } catch (err) {
      if (controller.signal.aborted) {
        updateProjectFields(projectId, { status: 'cancelled', errorMessage: 'Cancelled by user.' });
        this.emitUpdate(projectId, 'cancelled', 0, 'Generation cancelled.');
      } else {
        const msg = err instanceof Error ? err.message : 'Unknown generation error';
        updateProjectFields(projectId, { status: 'failed', errorMessage: msg });
        this.emitUpdate(projectId, 'failed', 0, msg);
      }
    } finally {
      this.abortControllers.delete(projectId);
      this.activeCount--;
      void this.processNext();
    }
  }

  private async runProject(projectId: string, signal: AbortSignal): Promise<void> {
    const project = getProjectById(projectId);
    if (!project) return;

    const adapter = getModelAdapter(project.modelId);
    if (!adapter) {
      throw new Error(`Unknown model adapter: ${project.modelId}`);
    }

    const availability = await adapter.checkAvailability();
    if (!availability.available) {
      throw new ModelNotConfiguredError(
        adapter.id,
        `${adapter.name} is not available: ${availability.statusMessage}`,
        adapter.setupInstructions
      );
    }

    const scenes = (project.scenes || []).sort((a, b) => a.sceneIndex - b.sceneIndex);
    if (scenes.length === 0) {
      throw new Error('Project has no scenes to generate.');
    }

    updateProjectFields(projectId, { status: 'generating', progress: 2, errorMessage: null });
    this.emitUpdate(projectId, 'generating', 2, `Starting ${scenes.length} scene(s) on ${adapter.name}...`);

    let prevLastFramePath: string | null = null;

    for (let i = 0; i < scenes.length; i++) {
      if (signal.aborted) throw new Error('Cancelled');
      const scene = scenes[i];

      if (scene.status === 'completed' && scene.clipPath) {
        prevLastFramePath = path.join(config.storage.temp, `${scene.id}_last.jpg`);
        await extractLastFrame(scene.clipPath, prevLastFramePath).catch(() => {
          prevLastFramePath = null;
        });
        continue;
      }

      updateSceneFields(scene.id, { status: 'generating', progress: 5, errorMessage: null });
      const basePct = Math.round((i / scenes.length) * 85);
      this.emitUpdate(
        projectId,
        'generating',
        basePct,
        `Generating scene ${i + 1} of ${scenes.length}: ${scene.title}`
      );

      const clipFilename = `${projectId}_scene_${scene.sceneIndex}_${scene.id.slice(0, 8)}.mp4`;
      const clipOutputPath = path.join(config.storage.clips, clipFilename);

      const refImage =
        scene.referenceImagePath ||
        (i > 0 && adapter.capabilities.supportsImageToVideo ? prevLastFramePath : null);

      try {
        const result = await adapter.generateClip({
          mode: refImage ? 'image-to-video' : project.mode,
          prompt: scene.prompt,
          negativePrompt: scene.negativePrompt || project.negativePrompt,
          durationSeconds: scene.durationSeconds,
          settings: {
            ...project.settings,
            seed: scene.seed ?? project.settings.seed,
          },
          referenceImagePath: refImage,
          outputPath: clipOutputPath,
          signal,
          onProgress: (scenePct) => {
            updateSceneFields(scene.id, { progress: scenePct });
            const overall = Math.min(85, Math.round(((i + scenePct / 100) / scenes.length) * 85));
            updateProjectFields(projectId, { progress: overall });
            this.emitUpdate(
              projectId,
              'generating',
              overall,
              `Scene ${i + 1}/${scenes.length}: ${scenePct}%`
            );
          },
        });

        const thumbName = `${scene.id}.jpg`;
        const thumbPath = path.join(config.storage.thumbnails, thumbName);
        await generateThumbnail(result.outputPath, thumbPath).catch(() => {});

        updateSceneFields(scene.id, {
          status: 'completed',
          progress: 100,
          clipPath: result.outputPath,
          clipUrl: `/media/clips/${clipFilename}`,
          thumbnailUrl: `/media/thumbnails/${thumbName}`,
        });

        prevLastFramePath = path.join(config.storage.temp, `${scene.id}_last.jpg`);
        await extractLastFrame(result.outputPath, prevLastFramePath).catch(() => {
          prevLastFramePath = null;
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Scene generation failed';
        updateSceneFields(scene.id, { status: 'failed', errorMessage: msg });
        throw err;
      }
    }

    if (signal.aborted) throw new Error('Cancelled');

    updateProjectFields(projectId, { status: 'compositing', progress: 90 });
    this.emitUpdate(projectId, 'compositing', 90, 'Compositing final video with FFmpeg...');

    const refreshed = getProjectById(projectId)!;
    const exportFilename = `${projectId}_final.mp4`;
    const exportPath = path.join(config.storage.exports, exportFilename);

    await composeProjectVideo({
      projectId,
      scenes: refreshed.scenes || [],
      outputPath: exportPath,
      settings: refreshed.settings,
      audioPath: refreshed.audioPath,
      subtitles: refreshed.subtitles,
    });

    const finalThumbName = `${projectId}_thumb.jpg`;
    const finalThumbPath = path.join(config.storage.thumbnails, finalThumbName);
    await generateThumbnail(exportPath, finalThumbPath).catch(() => {});

    updateProjectFields(projectId, {
      status: 'completed',
      progress: 100,
      outputVideoPath: exportPath,
      outputVideoUrl: `/media/exports/${exportFilename}`,
      thumbnailUrl: `/media/thumbnails/${finalThumbName}`,
      errorMessage: null,
    });

    this.emitUpdate(projectId, 'completed', 100, 'Video generation complete!');
  }
}

export const jobQueue = new VideoJobQueue();
