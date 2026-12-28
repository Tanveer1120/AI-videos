import { config } from '../../config.js';
import { ModelCapabilities, VideoModelInfo } from '../../types/index.js';
import {
  callHuggingFaceInference,
  callRunPodServerless,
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
  readonly provider = 'Lightricks Open-Weight (Worker / RunPod / HuggingFace)';
  readonly license = 'LTX-Video Open License';
  readonly vramRequirement = '12–16 GB VRAM (CUDA GPU)';
  readonly description =
    'Fast real-time capable open-weight DiT video model ideal for rapid iteration, stylized scenes, and custom aspect ratios.';
  readonly setupInstructions =
    'Set LTX_API_URL (self-hosted worker), or LTX_RUNPOD_ENDPOINT_ID + RUNPOD_API_KEY (RunPod Serverless), or HF_TOKEN (Hugging Face Inference) in Environment Variables.';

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
    if (config.models.ltxRunpodEndpointId && config.models.runpodApiKey) {
      return {
        available: true,
        statusMessage: `RunPod Serverless (${config.models.ltxRunpodEndpointId})`,
      };
    }
    if (config.models.ltxApiUrl) {
      if (config.models.ltxApiUrl.includes('api.runpod.ai/v2/')) {
        return {
          available: Boolean(config.models.ltxApiKey || config.models.runpodApiKey),
          statusMessage:
            config.models.ltxApiKey || config.models.runpodApiKey
              ? 'RunPod Serverless Endpoint Configured'
              : 'LTX_API_KEY / RUNPOD_API_KEY missing',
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
    if (config.models.hfToken) {
      return {
        available: true,
        statusMessage: 'Hugging Face Inference Router Ready',
      };
    }
    return {
      available: false,
      statusMessage: 'Not configured (LTX_API_URL / RUNPOD_API_KEY / HF_TOKEN empty)',
    };
  }

  async generateClip(input: GenerateClipInput): Promise<GenerateClipResult> {
    if (config.models.ltxRunpodEndpointId && config.models.runpodApiKey) {
      return callRunPodServerless(
        config.models.ltxRunpodEndpointId,
        config.models.runpodApiKey,
        this.id,
        input
      );
    }
    if (config.models.ltxApiUrl) {
      return callWorkerGenerateEndpoint(
        config.models.ltxApiUrl,
        config.models.ltxApiKey || config.models.runpodApiKey,
        this.id,
        input
      );
    }
    if (config.models.hfToken) {
      return callHuggingFaceInference('Lightricks/LTX-Video', config.models.hfToken, input);
    }
    throw new ModelNotConfiguredError(
      this.id,
      'LTX-Video inference provider is not configured.',
      this.setupInstructions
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
