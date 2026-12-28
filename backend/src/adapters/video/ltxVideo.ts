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

export class LtxVideoAdapter implements VideoModelAdapter {
  readonly id = 'ltx-video';
  readonly name = 'LTX-Video';
  readonly provider = 'Lightricks Open-Weight (Free ZeroGPU Space / HF Inference / Self-Hosted)';
  readonly license = 'LTX-Video Open License';
  readonly vramRequirement = 'ZeroGPU 48GB (Free Tier) or 12–16GB Local CUDA';
  readonly description =
    'Fast real-time capable open-weight DiT video model ideal for free ZeroGPU generation, rapid iteration, and custom aspect ratios.';
  readonly limitations =
    'Free ZeroGPU tier: ~2–5 min GPU quota/day, max 60s execution per clip (480p/720p).';
  readonly setupInstructions =
    'Free setup: Deploy hf_space/ to a Hugging Face ZeroGPU Space and set LTX_ZERO_GPU_SPACE_URL (plus optional free HF_TOKEN) in Environment Variables.';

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
    if (config.models.ltxZeroGpuSpaceUrl) {
      return {
        available: true,
        statusMessage: `Free ZeroGPU Space (${config.models.ltxZeroGpuSpaceUrl})`,
      };
    }
    if (config.models.hfToken) {
      return {
        available: true,
        statusMessage: 'Free Hugging Face Inference Router Ready',
      };
    }
    if (config.models.ltxApiUrl) {
      const healthy = await pingHealthEndpoint(config.models.ltxApiUrl, config.models.ltxApiKey);
      return {
        available: healthy,
        statusMessage: healthy
          ? `Connected to ${config.models.ltxApiUrl}`
          : `Worker unreachable at ${config.models.ltxApiUrl}`,
      };
    }
    if (config.allowPaidGpu && config.models.ltxRunpodEndpointId && config.models.runpodApiKey) {
      const health = await checkRunPodEndpointHealth(
        config.models.ltxRunpodEndpointId,
        config.models.runpodApiKey
      );
      return {
        available: health.ok,
        statusMessage: `${health.statusMessage} (Paid RunPod Enabled)`,
      };
    }
    return {
      available: false,
      statusMessage: 'Not configured (set LTX_ZERO_GPU_SPACE_URL or HF_TOKEN for free GPU)',
    };
  }

  async generateClip(input: GenerateClipInput): Promise<GenerateClipResult> {
    if (config.models.ltxZeroGpuSpaceUrl) {
      return callGradioSpaceEndpoint(
        config.models.ltxZeroGpuSpaceUrl,
        config.models.hfToken,
        'Lightricks/LTX-Video',
        input
      );
    }
    if (config.models.hfToken) {
      return callHuggingFaceInference('Lightricks/LTX-Video', config.models.hfToken, input);
    }
    if (config.models.ltxApiUrl) {
      return callWorkerGenerateEndpoint(
        config.models.ltxApiUrl,
        config.models.ltxApiKey,
        this.id,
        input
      );
    }
    if (config.allowPaidGpu && config.models.ltxRunpodEndpointId && config.models.runpodApiKey) {
      return callRunPodServerless(
        config.models.ltxRunpodEndpointId,
        config.models.runpodApiKey,
        this.id,
        input
      );
    }
    throw new ModelNotConfiguredError(
      this.id,
      'LTX-Video free inference provider is not configured.',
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
