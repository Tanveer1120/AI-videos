import { config } from '../../config.js';
import { ModelCapabilities, VideoModelInfo } from '../../types/index.js';
import {
  callWorkerGenerateEndpoint,
  GenerateClipInput,
  GenerateClipResult,
  ModelNotConfiguredError,
  pingHealthEndpoint,
  VideoModelAdapter,
} from './base.js';

export class HunyuanVideoAdapter implements VideoModelAdapter {
  readonly id = 'hunyuan-video';
  readonly name = 'HunyuanVideo';
  readonly provider = 'Tencent Open-Weight (Self-Hosted / Worker)';
  readonly license = 'Tencent Hunyuan Community License';
  readonly vramRequirement = '24 GB+ VRAM (CUDA GPU)';
  readonly description =
    'Cinema-grade open-weight foundation model excelling in photorealism, complex lighting, and natural human/environment motion.';
  readonly setupInstructions =
    'Start the included Python GPU worker (worker/inference_server.py) on a 24GB+ VRAM GPU and set HUNYUAN_API_URL=http://localhost:8001 in .env.';

  readonly capabilities: ModelCapabilities = {
    supportsTextToVideo: true,
    supportsImageToVideo: true,
    supportsNegativePrompt: true,
    supportsSeed: true,
    supportsCameraMovement: true,
    supportsCameraAngle: true,
    supportsLighting: true,
    supportsMotionIntensity: false,
    supportsVariations: false,
    supportsCustomAspectRatio: false,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3'],
    resolutions: ['720p', '1080p'],
    frameRates: [24],
    minClipSeconds: 4,
    maxClipSeconds: 8,
    defaultClipSeconds: 5,
  };

  async checkAvailability(): Promise<{ available: boolean; statusMessage: string }> {
    if (!config.models.hunyuanApiUrl) {
      return {
        available: false,
        statusMessage: 'Not configured (HUNYUAN_API_URL is empty)',
      };
    }
    const healthy = await pingHealthEndpoint(
      config.models.hunyuanApiUrl,
      config.models.hunyuanApiKey
    );
    return {
      available: healthy,
      statusMessage: healthy
        ? `Connected to ${config.models.hunyuanApiUrl}`
        : `Worker unreachable at ${config.models.hunyuanApiUrl}`,
    };
  }

  async generateClip(input: GenerateClipInput): Promise<GenerateClipResult> {
    if (!config.models.hunyuanApiUrl) {
      throw new ModelNotConfiguredError(
        this.id,
        'HunyuanVideo inference worker is not configured.',
        this.setupInstructions
      );
    }
    return callWorkerGenerateEndpoint(
      config.models.hunyuanApiUrl,
      config.models.hunyuanApiKey,
      this.id,
      input
    );
  }

  async toInfo(): Promise<VideoModelInfo> {
    const status = await this.checkAvailability();
    return {
      id: this.id,
      name: this.name,
      provider: this.provider,
      license: this.license,
      vramRequirement: this.vramRequirement,
      description: this.description,
      available: status.available,
      statusMessage: status.statusMessage,
      setupInstructions: this.setupInstructions,
      capabilities: this.capabilities,
    };
  }
}
