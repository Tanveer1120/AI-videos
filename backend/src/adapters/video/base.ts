import fs from 'node:fs/promises';
import path from 'node:path';
import {
  GenerationMode,
  GenerationSettings,
  ModelCapabilities,
  VideoModelInfo,
} from '../../types/index.js';

export class ModelNotConfiguredError extends Error {
  public readonly code = 'MODEL_NOT_CONFIGURED';
  public readonly modelId: string;
  public readonly setupInstructions: string;

  constructor(modelId: string, message: string, setupInstructions: string) {
    super(message);
    this.name = 'ModelNotConfiguredError';
    this.modelId = modelId;
    this.setupInstructions = setupInstructions;
  }
}

export interface GenerateClipInput {
  mode: GenerationMode;
  prompt: string;
  negativePrompt?: string;
  durationSeconds: number;
  settings: GenerationSettings;
  referenceImagePath?: string | null;
  outputPath: string;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

export interface GenerateClipResult {
  outputPath: string;
  seedUsed?: number;
}

export interface VideoModelAdapter {
  readonly id: string;
  readonly name: string;
  readonly provider: string;
  readonly license: string;
  readonly vramRequirement: string;
  readonly description: string;
  readonly setupInstructions: string;
  readonly capabilities: ModelCapabilities;

  checkAvailability(): Promise<{ available: boolean; statusMessage: string }>;
  generateClip(input: GenerateClipInput): Promise<GenerateClipResult>;
  toInfo(): Promise<VideoModelInfo>;
}

export function resolveDimensions(settings: GenerationSettings): { width: number; height: number } {
  if (settings.aspectRatio === 'custom' && settings.customWidth && settings.customHeight) {
    return {
      width: Math.max(256, Math.round(settings.customWidth / 16) * 16),
      height: Math.max(256, Math.round(settings.customHeight / 16) * 16),
    };
  }

  const baseHeightMap: Record<string, number> = {
    '480p': 480,
    '720p': 720,
    '1080p': 1080,
    '4k': 2160,
  };
  const h = baseHeightMap[settings.resolution] || 720;

  switch (settings.aspectRatio) {
    case '9:16':
      return { width: Math.round((h * 9) / 16 / 8) * 8, height: h };
    case '1:1':
      return { width: h, height: h };
    case '4:3':
      return { width: Math.round((h * 4) / 3 / 8) * 8, height: h };
    case '16:9':
    default:
      return { width: Math.round((h * 16) / 9 / 8) * 8, height: h };
  }
}

export async function pingHealthEndpoint(url: string, apiKey?: string): Promise<boolean> {
  if (!url) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2000);
  try {
    const healthUrl = url.replace(/\/+$/, '') + '/health';
    const headers: Record<string, string> = {};
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    const res = await fetch(healthUrl, { headers, signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function callWorkerGenerateEndpoint(
  baseUrl: string,
  apiKey: string,
  modelId: string,
  input: GenerateClipInput
): Promise<GenerateClipResult> {
  const endpoint = baseUrl.replace(/\/+$/, '') + '/generate';
  const { width, height } = resolveDimensions(input.settings);

  let referenceImageBase64: string | undefined;
  let referenceImageMime: string | undefined;
  if (input.referenceImagePath) {
    const buf = await fs.readFile(input.referenceImagePath);
    referenceImageBase64 = buf.toString('base64');
    const ext = path.extname(input.referenceImagePath).toLowerCase();
    referenceImageMime =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  input.onProgress?.(10);

  const timeoutSignal = AbortSignal.timeout(10 * 60 * 1000);
  const combinedSignal = input.signal
    ? AbortSignal.any([input.signal, timeoutSignal])
    : timeoutSignal;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers,
    signal: combinedSignal,
    body: JSON.stringify({
      model_id: modelId,
      mode: input.mode,
      prompt: input.prompt,
      negative_prompt: input.negativePrompt || '',
      duration_seconds: input.durationSeconds,
      width,
      height,
      fps: input.settings.fps,
      camera_movement: input.settings.cameraMovement,
      camera_angle: input.settings.cameraAngle,
      lighting: input.settings.lighting,
      motion_intensity: input.settings.motionIntensity,
      quality: input.settings.visualQuality || 'standard',
      seed: input.settings.seed,
      reference_image_base64: referenceImageBase64,
      reference_image_mime: referenceImageMime,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => response.statusText);
    throw new Error(`Inference worker error (${response.status}): ${errText}`);
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = (await response.json()) as {
      video_base64?: string;
      video_url?: string;
      seed?: number;
      error?: string;
    };
    if (data.error) throw new Error(data.error);

    if (data.video_base64) {
      await fs.writeFile(input.outputPath, Buffer.from(data.video_base64, 'base64'));
      input.onProgress?.(100);
      return { outputPath: input.outputPath, seedUsed: data.seed };
    }
    if (data.video_url) {
      const videoRes = await fetch(data.video_url, { signal: input.signal });
      if (!videoRes.ok) {
        throw new Error(`Failed to download generated video from ${data.video_url}`);
      }
      const arrBuf = await videoRes.arrayBuffer();
      await fs.writeFile(input.outputPath, Buffer.from(arrBuf));
      input.onProgress?.(100);
      return { outputPath: input.outputPath, seedUsed: data.seed };
    }
    throw new Error('Inference worker returned JSON without video_base64 or video_url.');
  }

  const arrBuf = await response.arrayBuffer();
  await fs.writeFile(input.outputPath, Buffer.from(arrBuf));
  input.onProgress?.(100);
  return { outputPath: input.outputPath, seedUsed: input.settings.seed };
}
