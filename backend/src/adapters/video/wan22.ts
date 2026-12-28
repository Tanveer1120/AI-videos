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

export class Wan22Adapter implements VideoModelAdapter {
  readonly id = 'wan-2.2';
  readonly name = 'Wan 2.2';
  readonly provider = 'Alibaba Open-Weight (Self-Hosted / Worker)';
  readonly license = 'Apache 2.0';
  readonly vramRequirement = '16–24 GB VRAM (CUDA GPU)';
  readonly description =
    'High-fidelity open-weight diffusion transformer supporting both Text-to-Video and Image-to-Video with strong motion physics and camera control.';
  readonly setupInstructions =
    'Start the included Python GPU worker (worker/inference_server.py) on a CUDA machine and set WAN_API_URL=http://localhost:8001 in .env.';

  readonly capabilities: ModelCapabilities = {
    supportsTextToVideo: true,
    supportsImageToVideo: true,
    supportsNegativePrompt: true,
    supportsSeed: true,
    supportsCameraMovement: true,
    supportsCameraAngle: true,
    supportsLighting: true,
    supportsMotionIntensity: true,
    supportsVariations: true,
    supportsCustomAspectRatio: false,
    aspectRatios: ['16:9', '9:16', '1:1', '4:3'],
    resolutions: ['480p', '720p', '1080p'],
    frameRates: [16, 24, 30],
    minClipSeconds: 4,
    maxClipSeconds: 8,
    defaultClipSeconds: 5,
  };

  async checkAvailability(): Promise<{ available: boolean; statusMessage: string }> {
    if (!config.models.wanApiUrl) {
      return {
        available: false,
        statusMessage: 'Not configured (WAN_API_URL is empty)',
      };
    }
    const healthy = await pingHealthEndpoint(config.models.wanApiUrl, config.models.wanApiKey);
    return {
      available: healthy,
      statusMessage: healthy
        ? `Connected to ${config.models.wanApiUrl}`
        : `Worker unreachable at ${config.models.wanApiUrl}`,
    };
  }

  async generateClip(input: GenerateClipInput): Promise<GenerateClipResult> {
    if (!config.models.wanApiUrl) {
      throw new ModelNotConfiguredError(
        this.id,
        'Wan 2.2 inference worker is not configured.',
        this.setupInstructions
      );
    }
    return callWorkerGenerateEndpoint(
      config.models.wanApiUrl,
      config.models.wanApiKey,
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
