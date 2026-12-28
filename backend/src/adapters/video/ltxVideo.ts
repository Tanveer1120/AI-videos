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

export class LtxVideoAdapter implements VideoModelAdapter {
  readonly id = 'ltx-video';
  readonly name = 'LTX-Video';
  readonly provider = 'Lightricks Open-Weight (Self-Hosted / Worker)';
  readonly license = 'LTX-Video Open License';
  readonly vramRequirement = '12–16 GB VRAM (CUDA GPU)';
  readonly description =
    'Fast real-time capable open-weight DiT video model ideal for rapid iteration, stylized scenes, and custom aspect ratios.';
  readonly setupInstructions =
    'Start the included Python GPU worker (worker/inference_server.py) and set LTX_API_URL=http://localhost:8001 in .env.';

  readonly capabilities: ModelCapabilities = {
    supportsTextToVideo: true,
    supportsImageToVideo: true,
    supportsNegativePrompt: true,
    supportsSeed: true,
    supportsCameraMovement: true,
    supportsCameraAngle: false,
    supportsLighting: true,
    supportsMotionIntensity: true,
    supportsVariations: true,
    supportsCustomAspectRatio: true,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3', 'custom'],
    resolutions: ['480p', '720p'],
    frameRates: [24, 25, 30],
    minClipSeconds: 3,
    maxClipSeconds: 8,
    defaultClipSeconds: 5,
  };

  async checkAvailability(): Promise<{ available: boolean; statusMessage: string }> {
    if (!config.models.ltxApiUrl) {
      return {
        available: false,
        statusMessage: 'Not configured (LTX_API_URL is empty)',
      };
    }
    const healthy = await pingHealthEndpoint(config.models.ltxApiUrl, config.models.ltxApiKey);
    return {
      available: healthy,
      statusMessage: healthy
        ? `Connected to ${config.models.ltxApiUrl}`
        : `Worker unreachable at ${config.models.ltxApiUrl}`,
    };
  }

  async generateClip(input: GenerateClipInput): Promise<GenerateClipResult> {
    if (!config.models.ltxApiUrl) {
      throw new ModelNotConfiguredError(
        this.id,
        'LTX-Video inference worker is not configured.',
        this.setupInstructions
      );
    }
    return callWorkerGenerateEndpoint(
      config.models.ltxApiUrl,
      config.models.ltxApiKey,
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
