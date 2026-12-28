import { config } from '../../config.js';
import { ModelCapabilities, VideoModelInfo } from '../../types/index.js';
import {
  callWorkerGenerateEndpoint,
  GenerateClipInput,
  GenerateClipResult,
  ModelNotConfiguredError,
  VideoModelAdapter,
} from './base.js';

export class ExternalHttpAdapter implements VideoModelAdapter {
  readonly id = 'external-provider';
  readonly name = 'External Inference API';
  readonly provider = 'Configurable Cloud / Remote Endpoint';
  readonly license = 'Depends on configured provider';
  readonly vramRequirement = 'Cloud / Remote GPU';
  readonly description =
    'Connect any compatible external video-generation HTTP endpoint (e.g., remote GPU cluster, fal.ai/Replicate proxy, or custom inference gateway).';
  readonly setupInstructions =
    'Set EXTERNAL_VIDEO_API_URL and EXTERNAL_VIDEO_API_KEY (and optional EXTERNAL_VIDEO_MODEL_ID) in .env.';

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
    resolutions: ['480p', '720p', '1080p', '4k'],
    frameRates: [24, 30, 60],
    minClipSeconds: 4,
    maxClipSeconds: 10,
    defaultClipSeconds: 5,
  };

  async checkAvailability(): Promise<{ available: boolean; statusMessage: string }> {
    if (!config.models.externalApiUrl || !config.models.externalApiKey) {
      return {
        available: false,
        statusMessage: 'Not configured (EXTERNAL_VIDEO_API_URL / KEY missing)',
      };
    }
    return {
      available: true,
      statusMessage: `Configured (${config.models.externalModelId})`,
    };
  }

  async generateClip(input: GenerateClipInput): Promise<GenerateClipResult> {
    if (!config.models.externalApiUrl || !config.models.externalApiKey) {
      throw new ModelNotConfiguredError(
        this.id,
        'External video inference provider is not configured.',
        this.setupInstructions
      );
    }
    return callWorkerGenerateEndpoint(
      config.models.externalApiUrl,
      config.models.externalApiKey,
      config.models.externalModelId,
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
