import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, '../../.env');
const localEnvPath = path.resolve(__dirname, '../.env');

if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
} else if (fs.existsSync(localEnvPath)) {
  dotenv.config({ path: localEnvPath });
}

const isVercel = Boolean(process.env.VERCEL);
const storageRoot = process.env.STORAGE_DIR
  ? path.resolve(__dirname, '../..', process.env.STORAGE_DIR)
  : isVercel
    ? '/tmp/aether-storage'
    : path.resolve(__dirname, '../../storage');

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isVercel,
  allowPaidGpu: process.env.ALLOW_PAID_GPU === 'true',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  maxConcurrentGpuJobs: Math.max(1, Number(process.env.MAX_CONCURRENT_GPU_JOBS || 1)),
  storage: {
    root: storageRoot,
    uploads: path.join(storageRoot, 'uploads'),
    audio: path.join(storageRoot, 'audio'),
    clips: path.join(storageRoot, 'clips'),
    exports: path.join(storageRoot, 'exports'),
    thumbnails: path.join(storageRoot, 'thumbnails'),
    temp: path.join(storageRoot, 'temp'),
    dbPath: path.join(storageRoot, 'aether.sqlite'),
  },
  uploadLimits: {
    maxImageBytes: 15 * 1024 * 1024,
    maxAudioBytes: 50 * 1024 * 1024,
  },
  models: {
    wanZeroGpuSpaceUrl: (process.env.WAN_ZERO_GPU_SPACE_URL || '').trim(),
    ltxZeroGpuSpaceUrl: (process.env.LTX_ZERO_GPU_SPACE_URL || '').trim(),
    hunyuanZeroGpuSpaceUrl: (process.env.HUNYUAN_ZERO_GPU_SPACE_URL || '').trim(),

    wanApiUrl: (process.env.WAN_API_URL || '').trim(),
    wanApiKey: (process.env.WAN_API_KEY || '').trim(),
    wanRunpodEndpointId: (
      process.env.WAN_RUNPOD_ENDPOINT_ID ||
      process.env.RUNPOD_ENDPOINT_ID ||
      ''
    ).trim(),
    wanModelId: (
      process.env.WAN_MODEL_ID || 'Wan-AI/Wan2.2-TI2V-5B-Diffusers'
    ).trim(),

    ltxApiUrl: (process.env.LTX_API_URL || '').trim(),
    ltxApiKey: (process.env.LTX_API_KEY || '').trim(),
    ltxRunpodEndpointId: (process.env.LTX_RUNPOD_ENDPOINT_ID || '').trim(),

    hunyuanApiUrl: (process.env.HUNYUAN_API_URL || '').trim(),
    hunyuanApiKey: (process.env.HUNYUAN_API_KEY || '').trim(),
    hunyuanRunpodEndpointId: (process.env.HUNYUAN_RUNPOD_ENDPOINT_ID || '').trim(),

    runpodApiKey: (process.env.RUNPOD_API_KEY || '').trim(),
    hfToken: (process.env.HF_TOKEN || process.env.HUGGINGFACE_API_KEY || '').trim(),

    externalApiUrl: (process.env.EXTERNAL_VIDEO_API_URL || '').trim(),
    externalApiKey: (process.env.EXTERNAL_VIDEO_API_KEY || '').trim(),
    externalModelId: (process.env.EXTERNAL_VIDEO_MODEL_ID || 'custom-video-model').trim(),
  },
  videoStorage: {
    url: (process.env.VIDEO_STORAGE_URL || '').trim(),
    key: (process.env.VIDEO_STORAGE_KEY || '').trim(),
  },
  llm: {
    openaiApiKey: (process.env.OPENAI_API_KEY || '').trim(),
    openaiBaseUrl: (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').trim(),
    openaiModel: (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim(),
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModel: (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim(),
    ollamaUrl: (process.env.OLLAMA_URL || '').trim(),
    ollamaModel: (process.env.OLLAMA_MODEL || 'llama3.1').trim(),
  },
  audio: {
    musicApiUrl: (process.env.AUDIO_MUSIC_API_URL || '').trim(),
    ttsApiUrl: (process.env.AUDIO_TTS_API_URL || '').trim(),
  },
};

export function ensureStorageDirs(): void {
  Object.values(config.storage).forEach((p) => {
    if (!p.endsWith('.sqlite')) {
      fs.mkdirSync(p, { recursive: true });
    }
  });
}
