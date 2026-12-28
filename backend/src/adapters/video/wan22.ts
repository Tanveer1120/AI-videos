import { config } from '../../config.js';
import { ModelCapabilities, VideoModelInfo } from '../../types/index.js';
import {
  callGradioSpaceEndpoint,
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
  readonly name = 'Wan 2.2 (TI2V-5B)';
  readonly provider = 'Alibaba Open-Weight (Free ZeroGPU Space / HF Inference / Self-Hosted)';
  readonly license = 'Apache 2.0';
  readonly vramRequirement = 'ZeroGPU 48GB (Free Tier) or 24GB Local CUDA';
  readonly description =
    'Wan 2.2 TI2V-5B supports both Text-to-Video and Image-to-Video within Hugging Face ZeroGPU 48GB VRAM limits.';
  readonly limitations =
    'Free ZeroGPU tier: ~2–5 min GPU quota/day, max 60s execution per clip (480p/720p).';
  readonly setupInstructions =
    'Free setup: Deploy hf_space/ to a Hugging Face ZeroGPU Space and set WAN_ZERO_GPU_SPACE_URL (plus optional free HF_TOKEN) in Environment Variables.';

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
    if (config.models.wanZeroGpuSpaceUrl) {
      return {
        available: true,
        statusMessage: `Free ZeroGPU Space (${config.models.wanZeroGpuSpaceUrl})`,
      };
    }
    if (config.models.hfToken) {
      return {
        available: true,
        statusMessage: 'Free Hugging Face Inference Router Ready',
      };
    }
    if (config.models.wanApiUrl) {
      const healthy = await pingHealthEndpoint(config.models.wanApiUrl, config.models.wanApiKey);
      return {
        available: healthy,
        statusMessage: healthy
          ? `Connected to ${config.models.wanApiUrl}`
          : `Worker unreachable at ${config.models.wanApiUrl}`,
      };
    }
    if (config.allowPaidGpu && config.models.wanRunpodEndpointId && config.models.runpodApiKey) {
      const health = await checkRunPodEndpointHealth(
        config.models.wanRunpodEndpointId,
        config.models.runpodApiKey
      );
      return {
        available: health.ok,
        statusMessage: `${health.statusMessage} (Paid RunPod Enabled)`,
      };
    }
    if (!config.allowPaidGpu && config.models.wanRunpodEndpointId && config.models.runpodApiKey) {
      return {
        available: false,
        statusMessage: 'Paid RunPod blocked by cost protection (set ALLOW_PAID_GPU=true to enable)',
      };
    }
    return {
      available: false,
      statusMessage: 'Not configured (set WAN_ZERO_GPU_SPACE_URL or HF_TOKEN for free GPU)',
    };
  }

  async generateClip(input: GenerateClipInput): Promise<GenerateClipResult> {
    if (config.models.wanZeroGpuSpaceUrl) {
      return callGradioSpaceEndpoint(
        config.models.wanZeroGpuSpaceUrl,
        config.models.hfToken,
        config.models.wanModelId,
        input
      );
    }
    if (config.models.hfToken) {
      return callHuggingFaceInference('Wan-AI/Wan2.1-T2V-14B', config.models.hfToken, input);
    }
    if (config.models.wanApiUrl) {
      return callWorkerGenerateEndpoint(
        config.models.wanApiUrl,
        config.models.wanApiKey,
        this.id,
        input
      );
    }
    if (config.allowPaidGpu && config.models.wanRunpodEndpointId && config.models.runpodApiKey) {
      return callRunPodServerless(
        config.models.wanRunpodEndpointId,
        config.models.runpodApiKey,
        config.models.wanModelId,
        input
      );
    }
    throw new ModelNotConfiguredError(
      this.id,
      'Wan 2.2 free inference provider is not configured.',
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
      limitations: this.limitations,
      available: status.available,
      statusMessage: status.statusMessage,
      setupInstructions: this.setupInstructions,
      capabilities: this.capabilities,
    };
  }
}
