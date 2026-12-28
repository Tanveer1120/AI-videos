import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { GenerationSettings, SceneRecord, SubtitleItem } from '../types/index.js';
import { resolveDimensions } from '../adapters/video/base.js';
import { writeSrtFile } from './audioService.js';

const execFileAsync = promisify(execFile);

export interface VideoMetadata {
  durationSeconds: number;
  width: number;
  height: number;
  hasAudio: boolean;
}

export async function checkFfmpegAvailable(): Promise<boolean> {
  try {
    await execFileAsync('ffmpeg', ['-version'], { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

export async function probeVideo(filePath: string): Promise<VideoMetadata> {
  const { stdout } = await execFileAsync(
    'ffprobe',
    ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', filePath],
    { timeout: 15000 }
  );
  const info = JSON.parse(stdout) as {
    format?: { duration?: string };
    streams?: Array<{ codec_type?: string; width?: number; height?: number }>;
  };
  const videoStream = info.streams?.find((s) => s.codec_type === 'video');
  const audioStream = info.streams?.find((s) => s.codec_type === 'audio');
  return {
    durationSeconds: Number(info.format?.duration || 0),
    width: Number(videoStream?.width || 0),
    height: Number(videoStream?.height || 0),
    hasAudio: Boolean(audioStream),
  };
}

export async function generateThumbnail(videoPath: string, outputPath: string): Promise<string> {
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await execFileAsync(
    'ffmpeg',
    ['-y', '-ss', '0.5', '-i', videoPath, '-frames:v', '1', '-q:v', '2', outputPath],
    { timeout: 30000 }
  );
  return outputPath;
}

export async function extractLastFrame(videoPath: string, outputPath: string): Promise<string> {
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  const meta = await probeVideo(videoPath);
  const seekTime = Math.max(0, meta.durationSeconds - 0.15).toFixed(2);
  await execFileAsync(
    'ffmpeg',
    ['-y', '-ss', seekTime, '-i', videoPath, '-frames:v', '1', '-q:v', '2', outputPath],
    { timeout: 30000 }
  );
  return outputPath;
}

export interface ComposeOptions {
  projectId: string;
  scenes: SceneRecord[];
  outputPath: string;
  settings: GenerationSettings;
  audioPath?: string | null;
  subtitles?: SubtitleItem[];
}

/**
 * Normalizes, trims, concatenates, mixes optional audio/subtitles, and exports
 * a clean watermark-free MP4 using FFmpeg.
 */
export async function composeProjectVideo(options: ComposeOptions): Promise<string> {
  const readyScenes = options.scenes
    .filter((s) => s.status === 'completed' && s.clipPath)
    .sort((a, b) => a.sceneIndex - b.sceneIndex);

  if (readyScenes.length === 0) {
    throw new Error('No completed scene clips are available to compose.');
  }

  const { width, height } = resolveDimensions(options.settings);
  const fps = options.settings.fps || 24;
  const workDir = path.join(config.storage.temp, `compose-${options.projectId}-${Date.now()}`);
  await fs.mkdir(workDir, { recursive: true });

  try {
    const normalizedClips: string[] = [];
    const vfScale = `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${fps}`;

    for (let i = 0; i < readyScenes.length; i++) {
      const scene = readyScenes[i];
      const clipPath = scene.clipPath!;
      const normPath = path.join(workDir, `norm_${i}.mp4`);

      const args: string[] = ['-y'];
      if (scene.trimStart > 0) {
        args.push('-ss', String(scene.trimStart));
      }
      args.push('-i', clipPath);
      if (scene.trimEnd !== null && scene.trimEnd > scene.trimStart) {
        args.push('-t', String(scene.trimEnd - scene.trimStart));
      }
      args.push(
        '-vf',
        vfScale,
        '-c:v',
        'libx264',
        '-preset',
        'medium',
        '-crf',
        '18',
        '-pix_fmt',
        'yuv420p',
        '-an',
        normPath
      );

      await execFileAsync('ffmpeg', args, { timeout: 120000 });
      normalizedClips.push(normPath);
    }

    const concatListPath = path.join(workDir, 'concat.txt');
    const concatContent = normalizedClips
      .map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`)
      .join('\n');
    await fs.writeFile(concatListPath, concatContent, 'utf8');

    const joinedPath = path.join(workDir, 'joined.mp4');
    await execFileAsync(
      'ffmpeg',
      ['-y', '-f', 'concat', '-safe', '0', '-i', concatListPath, '-c', 'copy', joinedPath],
      { timeout: 120000 }
    );

    let currentVideo = joinedPath;

    // Optional subtitles (soft-muxed mov_text track so video remains clean & toggleable)
    let srtPath: string | null = null;
    if (options.subtitles && options.subtitles.length > 0) {
      srtPath = path.join(workDir, 'subtitles.srt');
      await writeSrtFile(options.subtitles, srtPath);
    }

    await fs.mkdir(path.dirname(options.outputPath), { recursive: true });

    const finalArgs: string[] = ['-y', '-i', currentVideo];
    let hasAudio = false;
    if (options.audioPath) {
      try {
        await fs.access(options.audioPath);
        finalArgs.push('-i', options.audioPath);
        hasAudio = true;
      } catch {
        // Ignore missing audio path
      }
    }
    if (srtPath) {
      finalArgs.push('-i', srtPath);
    }

    finalArgs.push('-map', '0:v:0');
    if (hasAudio) {
      finalArgs.push('-map', '1:a:0', '-shortest', '-c:a', 'aac', '-b:a', '192k');
    }
    if (srtPath) {
      const subIdx = hasAudio ? '2' : '1';
      finalArgs.push('-map', `${subIdx}:0`, '-c:s', 'mov_text');
    }

    finalArgs.push('-c:v', 'copy', '-movflags', '+faststart', options.outputPath);
    await execFileAsync('ffmpeg', finalArgs, { timeout: 120000 });

    return options.outputPath;
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}
