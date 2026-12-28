import { config } from '../../config.js';
import { ModelCapabilities, VideoModelInfo } from '../../types/index.js';
import {
  callHuggingFaceInference,
  callRunPodServerless,
  callWorkerGenerateEndpoint,
  checkRunPodEndpointHealth,
  GenerateClipInput,
  GenerateClipResult,
  ModelNotConfiguredError,
  pingHealthEndpoint,
  VideoModelAdapter,
} from './base.js';

export class Wan22Adapter implements VideoModelAdapter {
  readonly id = 'wan-2.2';
  readonly name = 'Wan 2.2';
  readonly provider = 'Alibaba Open-Weight (Worker / RunPod / HuggingFace)';
  readonly license = 'Apache 2.0';
  readonly vramRequirement = '16–24 GB VRAM (CUDA GPU)';
  readonly description =
    'High-fidelity open-weight diffusion transformer supporting both Text-to-Video and Image-to-Video with strong motion physics and camera control.';
  readonly setupInstructions =
    'Set RUNPOD_API_KEY and RUNPOD_ENDPOINT_ID (or WAN_RUNPOD_ENDPOINT_ID) + WAN_MODEL_ID in Vercel/backend Environment Variables, or set WAN_API_URL for a self-hosted worker.';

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
    if (config.models.wanRunpodEndpointId && config.models.runpodApiKey) {
      const health = await checkRunPodEndpointHealth(
        config.models.wanRunpodEndpointId,
        config.models.runpodApiKey
      );
      return {
        available: health.ok,
        statusMessage: `${health.statusMessage} · ${config.models.wanModelId}`,
      };
    }
    if (config.models.wanRunpodEndpointId && !config.models.runpodApiKey) {
      return {
        available: false,
        statusMessage: 'RUNPOD_API_KEY is missing',
      };
    }
    if (!config.models.wanRunpodEndpointId && config.models.runpodApiKey) {
      return {
        available: false,
        statusMessage: 'RUNPOD_ENDPOINT_ID is missing',
      };
    }
    if (config.models.wanApiUrl) {
      if (config.models.wanApiUrl.includes('api.runpod.ai/v2/')) {
        return {
          available: Boolean(config.models.wanApiKey || config.models.runpodApiKey),
          statusMessage:
            config.models.wanApiKey || config.models.runpodApiKey
              ? 'RunPod Serverless Endpoint Configured'
              : 'WAN_API_KEY / RUNPOD_API_KEY missing',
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
    if (config.models.hfToken) {
      return {
        available: true,
        statusMessage: 'Hugging Face Inference Router Ready',
      };
    }
    return {
      available: false,
      statusMessage: 'Not configured (WAN_API_URL / RUNPOD_API_KEY / HF_TOKEN empty)',
    };
  }

  async generateClip(input: GenerateClipInput): Promise<GenerateClipResult> {
    if (config.models.wanRunpodEndpointId && config.models.runpodApiKey) {
      return callRunPodServerless(
        config.models.wanRunpodEndpointId,
        config.models.runpodApiKey,
        config.models.wanModelId,
        input
      );
    }
    if (config.models.wanApiUrl) {
      return callWorkerGenerateEndpoint(
        config.models.wanApiUrl,
        config.models.wanApiKey || config.models.runpodApiKey,
        this.id,
        input
      );
    }
    if (config.models.hfToken) {
      return callHuggingFaceInference('Wan-AI/Wan2.1-T2V-14B', config.models.hfToken, input);
    }
    throw new ModelNotConfiguredError(
      this.id,
      'Wan 2.2 inference provider is not configured.',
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
