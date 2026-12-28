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

export class FreeQuotaExhaustedError extends Error {
  public readonly code = 'FREE_QUOTA_EXHAUSTED';

  constructor(message = 'Free GPU generation quota exhausted. Please try again later.') {
    super(message);
    this.name = 'FreeQuotaExhaustedError';
  }
}

function isQuotaExhaustedText(status: number, text: string): boolean {
  if (status === 429) return true;
  const lower = text.toLowerCase();
  return (
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('exceeded your gpu') ||
    lower.includes('zerogpu')
  );
}

export interface VideoModelAdapter {
  readonly id: string;
  readonly name: string;
  readonly provider: string;
  readonly license: string;
  readonly vramRequirement: string;
  readonly description: string;
  readonly limitations?: string;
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
  const timer = setTimeout(() => controller.abort(), 2500);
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

async function readRefImageBase64(imagePath?: string | null): Promise<{
  base64?: string;
  mime?: string;
}> {
  if (!imagePath) return {};
  const buf = await fs.readFile(imagePath);
  const ext = path.extname(imagePath).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  return { base64: buf.toString('base64'), mime };
}

export async function checkRunPodEndpointHealth(
  endpointIdOrUrl: string,
  apiKey: string
): Promise<{ ok: boolean; statusMessage: string }> {
  const baseUrl = endpointIdOrUrl.startsWith('http')
    ? endpointIdOrUrl.replace(/\/+$/, '')
    : `https://api.runpod.ai/v2/${endpointIdOrUrl}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${baseUrl}/health`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: controller.signal,
    });
    if (res.status === 401 || res.status === 403) {
      return { ok: false, statusMessage: 'Invalid RunPod API key (401/403)' };
    }
    if (res.status === 404) {
      return { ok: false, statusMessage: 'Invalid RunPod Endpoint ID (404)' };
    }
    if (!res.ok) {
      return { ok: false, statusMessage: `RunPod health error (${res.status})` };
    }
    const data = (await res.json()) as {
      workers?: { ready?: number; idle?: number; running?: number; initializing?: number };
    };
    const w = data.workers || {};
    const active = (w.ready || 0) + (w.idle || 0) + (w.running || 0) + (w.initializing || 0);
    return {
      ok: true,
      statusMessage:
        active > 0
          ? `RunPod Serverless Ready (${active} worker(s))`
          : 'RunPod Serverless Configured (auto-scales on job)',
    };
  } catch {
    return { ok: false, statusMessage: 'RunPod API unreachable' };
  } finally {
    clearTimeout(timer);
  }
}

export async function callRunPodServerless(
  endpointIdOrUrl: string,
  apiKey: string,
  modelId: string,
  input: GenerateClipInput
): Promise<GenerateClipResult> {
  const baseUrl = endpointIdOrUrl.startsWith('http')
    ? endpointIdOrUrl.replace(/\/+$/, '')
    : `https://api.runpod.ai/v2/${endpointIdOrUrl}`;

  const { width, height } = resolveDimensions(input.settings);
  const ref = await readRefImageBase64(input.referenceImagePath);

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };

  input.onProgress?.(10);

  const runRes = await fetch(`${baseUrl}/run`, {
    method: 'POST',
    headers,
    signal: input.signal,
    body: JSON.stringify({
      input: {
        model_id: modelId,
        mode: input.mode,
        prompt: input.prompt,
        negative_prompt: input.negativePrompt || '',
        duration_seconds: input.durationSeconds,
        width,
        height,
        fps: input.settings.fps,
        seed: input.settings.seed,
        image_base64: ref.base64,
      },
    }),
  });

  if (!runRes.ok) {
    if (runRes.status === 401 || runRes.status === 403) {
      throw new Error('Invalid RunPod API key (401/403). Verify RUNPOD_API_KEY.');
    }
    if (runRes.status === 404) {
      throw new Error(
        'Invalid RunPod Endpoint ID (404). Verify RUNPOD_ENDPOINT_ID / WAN_RUNPOD_ENDPOINT_ID.'
      );
    }
    throw new Error(`RunPod submit error (${runRes.status}): ${await runRes.text()}`);
  }

  const runData = (await runRes.json()) as { id: string; status: string };
  const jobId = runData.id;
  if (!jobId) throw new Error('RunPod did not return a job ID.');

  const deadline = Date.now() + 10 * 60 * 1000;
  let pct = 15;

  while (Date.now() < deadline) {
    if (input.signal?.aborted) throw new Error('Cancelled');
    await new Promise((r) => setTimeout(r, 3000));

    const statusRes = await fetch(`${baseUrl}/status/${jobId}`, {
      headers,
      signal: input.signal,
    });
    if (!statusRes.ok) continue;

    const statusData = (await statusRes.json()) as {
      status: string;
      error?: string;
      output?: { video_url?: string; video_base64?: string; seed?: number };
    };

    if (statusData.status === 'IN_PROGRESS') {
      pct = Math.min(90, pct + 10);
      input.onProgress?.(pct);
    } else if (statusData.status === 'COMPLETED') {
      const out = statusData.output;
      if (out?.video_base64) {
        await fs.writeFile(input.outputPath, Buffer.from(out.video_base64, 'base64'));
        input.onProgress?.(100);
        return { outputPath: input.outputPath, seedUsed: out.seed };
      }
      if (out?.video_url) {
        const dl = await fetch(out.video_url, { signal: input.signal });
        if (!dl.ok) throw new Error(`Failed to download RunPod video: ${dl.status}`);
        await fs.writeFile(input.outputPath, Buffer.from(await dl.arrayBuffer()));
        input.onProgress?.(100);
        return { outputPath: input.outputPath, seedUsed: out.seed };
      }
      throw new Error('RunPod job completed without video_url or video_base64.');
    } else if (statusData.status === 'FAILED' || statusData.status === 'CANCELLED') {
      throw new Error(statusData.error || `RunPod job ${statusData.status}`);
    }
  }

  throw new Error('RunPod generation timed out after 10 minutes.');
}

export async function callHuggingFaceInference(
  hfRepoId: string,
  hfToken: string,
  input: GenerateClipInput
): Promise<GenerateClipResult> {
  const endpoint = `https://router.huggingface.co/hf-inference/models/${hfRepoId}`;
  const { width, height } = resolveDimensions(input.settings);

  input.onProgress?.(15);
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${hfToken}`,
      'Content-Type': 'application/json',
    },
    signal: input.signal,
    body: JSON.stringify({
      inputs: input.prompt,
      parameters: {
        negative_prompt: input.negativePrompt || undefined,
        width,
        height,
        num_frames: Math.max(17, Math.min(121, input.durationSeconds * input.settings.fps)),
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    if (isQuotaExhaustedText(res.status, errText)) {
      throw new FreeQuotaExhaustedError();
    }
    throw new Error(`Hugging Face Inference error (${res.status}): ${errText}`);
  }

  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(input.outputPath, buf);
  input.onProgress?.(100);
  return { outputPath: input.outputPath, seedUsed: input.settings.seed };
}

/**
 * Calls a free Hugging Face ZeroGPU Gradio Space via the Gradio v5 HTTP API:
 *   POST {spaceUrl}/gradio_api/call/{apiName}
 *   GET  {spaceUrl}/gradio_api/call/{apiName}/{eventId}
 */
export async function callGradioSpaceEndpoint(
  spaceUrl: string,
  hfToken: string,
  modelId: string,
  input: GenerateClipInput,
  apiName = 'generate'
): Promise<GenerateClipResult> {
  const base = spaceUrl.replace(/\/+$/, '');
  const { width, height } = resolveDimensions(input.settings);
  const ref = await readRefImageBase64(input.referenceImagePath);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (hfToken) {
    headers.Authorization = `Bearer ${hfToken}`;
  }

  input.onProgress?.(10);

  const refPayload = ref.base64
    ? { url: `data:${ref.mime || 'image/png'};base64,${ref.base64}` }
    : null;

  const submitRes = await fetch(`${base}/gradio_api/call/${apiName}`, {
    method: 'POST',
    headers,
    signal: input.signal,
    body: JSON.stringify({
      data: [
        modelId,
        input.prompt,
        input.negativePrompt || '',
        input.durationSeconds,
        width,
        height,
        input.settings.fps,
        input.settings.seed ?? -1,
        refPayload,
      ],
    }),
  });

  if (!submitRes.ok) {
    const errText = await submitRes.text().catch(() => submitRes.statusText);
    if (isQuotaExhaustedText(submitRes.status, errText)) {
      throw new FreeQuotaExhaustedError();
    }
    throw new Error(`ZeroGPU Space error (${submitRes.status}): ${errText}`);
  }

  const submitData = (await submitRes.json()) as { event_id?: string };
  const eventId = submitData.event_id;
  if (!eventId) {
    throw new Error('ZeroGPU Space did not return an event_id.');
  }

  input.onProgress?.(25);

  const streamRes = await fetch(`${base}/gradio_api/call/${apiName}/${eventId}`, {
    headers: hfToken ? { Authorization: `Bearer ${hfToken}` } : {},
    signal: input.signal,
  });

  if (!streamRes.ok) {
    const errText = await streamRes.text().catch(() => streamRes.statusText);
    if (isQuotaExhaustedText(streamRes.status, errText)) {
      throw new FreeQuotaExhaustedError();
    }
    throw new Error(`ZeroGPU stream error (${streamRes.status}): ${errText}`);
  }

  const sseText = await streamRes.text();
  if (sseText.includes('event: error')) {
    if (isQuotaExhaustedText(429, sseText)) {
      throw new FreeQuotaExhaustedError();
    }
    throw new Error(`ZeroGPU Space failed: ${sseText}`);
  }

  const dataMatch = sseText.match(/event:\s*complete[\s\S]*?data:\s*(\[[\s\S]*?\])\s*(?:\n|$)/);
  if (!dataMatch) {
    throw new Error('ZeroGPU Space finished without returning a video output.');
  }

  const parsed = JSON.parse(dataMatch[1]) as Array<
    string | { url?: string; video?: { url?: string } }
  >;
  const first = parsed[0];
  const videoUrl =
    typeof first === 'string' ? first : first?.url || first?.video?.url || '';

  if (!videoUrl) {
    throw new Error('ZeroGPU Space returned an empty video URL.');
  }

  const resolvedUrl = videoUrl.startsWith('http')
    ? videoUrl
    : `${base}${videoUrl.startsWith('/') ? '' : '/'}${videoUrl}`;

  const dl = await fetch(resolvedUrl, {
    headers: hfToken ? { Authorization: `Bearer ${hfToken}` } : {},
    signal: input.signal,
  });
  if (!dl.ok) {
    throw new Error(`Failed to download video from ZeroGPU Space (${dl.status})`);
  }

  await fs.writeFile(input.outputPath, Buffer.from(await dl.arrayBuffer()));
  input.onProgress?.(100);
  return { outputPath: input.outputPath, seedUsed: input.settings.seed };
}

export async function callWorkerGenerateEndpoint(
  baseUrl: string,
  apiKey: string,
  modelId: string,
  input: GenerateClipInput
): Promise<GenerateClipResult> {
  if (baseUrl.includes('api.runpod.ai/v2/')) {
    return callRunPodServerless(baseUrl, apiKey, modelId, input);
  }

  const endpoint = baseUrl.replace(/\/+$/, '') + '/generate';
  const { width, height } = resolveDimensions(input.settings);
  const ref = await readRefImageBase64(input.referenceImagePath);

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
      reference_image_base64: ref.base64,
      reference_image_mime: ref.mime,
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
