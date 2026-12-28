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

export class HunyuanVideoAdapter implements VideoModelAdapter {
  readonly id = 'hunyuan-video';
  readonly name = 'HunyuanVideo';
  readonly provider = 'Tencent Open-Weight (Worker / RunPod / HuggingFace)';
  readonly license = 'Tencent Hunyuan Community License';
  readonly vramRequirement = '24 GB+ VRAM (CUDA GPU)';
  readonly description =
    'Cinema-grade open-weight foundation model excelling in photorealism, complex lighting, and natural human/environment motion.';
  readonly setupInstructions =
    'Set HUNYUAN_API_URL (self-hosted worker), or HUNYUAN_RUNPOD_ENDPOINT_ID + RUNPOD_API_KEY (RunPod Serverless), or HF_TOKEN (Hugging Face Inference) in Environment Variables.';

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
    if (config.models.hunyuanRunpodEndpointId && config.models.runpodApiKey) {
      return {
        available: true,
        statusMessage: `RunPod Serverless (${config.models.hunyuanRunpodEndpointId})`,
      };
    }
    if (config.models.hunyuanApiUrl) {
      if (config.models.hunyuanApiUrl.includes('api.runpod.ai/v2/')) {
        return {
          available: Boolean(config.models.hunyuanApiKey || config.models.runpodApiKey),
          statusMessage:
            config.models.hunyuanApiKey || config.models.runpodApiKey
              ? 'RunPod Serverless Endpoint Configured'
              : 'HUNYUAN_API_KEY / RUNPOD_API_KEY missing',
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
    if (config.models.hfToken) {
      return {
        available: true,
        statusMessage: 'Hugging Face Inference Router Ready',
      };
    }
    return {
      available: false,
      statusMessage: 'Not configured (HUNYUAN_API_URL / RUNPOD_API_KEY / HF_TOKEN empty)',
    };
  }

  async generateClip(input: GenerateClipInput): Promise<GenerateClipResult> {
    if (config.models.hunyuanRunpodEndpointId && config.models.runpodApiKey) {
      return callRunPodServerless(
        config.models.hunyuanRunpodEndpointId,
        config.models.runpodApiKey,
        this.id,
        input
      );
    }
    if (config.models.hunyuanApiUrl) {
      return callWorkerGenerateEndpoint(
        config.models.hunyuanApiUrl,
        config.models.hunyuanApiKey || config.models.runpodApiKey,
        this.id,
        input
      );
    }
    if (config.models.hfToken) {
      return callHuggingFaceInference('tencent/HunyuanVideo', config.models.hfToken, input);
    }
    throw new ModelNotConfiguredError(
      this.id,
      'HunyuanVideo inference provider is not configured.',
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
