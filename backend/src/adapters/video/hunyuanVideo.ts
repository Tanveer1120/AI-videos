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

export class HunyuanVideoAdapter implements VideoModelAdapter {
  readonly id = 'hunyuan-video';
  readonly name = 'HunyuanVideo';
  readonly provider = 'Tencent Open-Weight (Free ZeroGPU Space / HF Inference / Self-Hosted)';
  readonly license = 'Tencent Hunyuan Community License';
  readonly vramRequirement = 'ZeroGPU 48GB+ or 24GB+ Local CUDA';
  readonly description =
    'Cinema-grade open-weight foundation model excelling in photorealism, complex lighting, and natural human/environment motion.';
  readonly limitations =
    'Heavy 13B model: slower on free ZeroGPU (may hit 60s timeout at high resolutions; 480p/720p recommended).';
  readonly setupInstructions =
    'Set HUNYUAN_ZERO_GPU_SPACE_URL or HF_TOKEN (free tier), or HUNYUAN_API_URL for a self-hosted GPU worker.';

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
    if (config.models.hunyuanZeroGpuSpaceUrl) {
      return {
        available: true,
        statusMessage: `Free ZeroGPU Space (${config.models.hunyuanZeroGpuSpaceUrl})`,
      };
    }
    if (config.models.hfToken) {
      return {
        available: true,
        statusMessage: 'Free Hugging Face Inference Router Ready',
      };
    }
    if (config.models.hunyuanApiUrl) {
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
    if (
      config.allowPaidGpu &&
      config.models.hunyuanRunpodEndpointId &&
      config.models.runpodApiKey
    ) {
      const health = await checkRunPodEndpointHealth(
        config.models.hunyuanRunpodEndpointId,
        config.models.runpodApiKey
      );
      return {
        available: health.ok,
        statusMessage: `${health.statusMessage} (Paid RunPod Enabled)`,
      };
    }
    return {
      available: false,
      statusMessage: 'Not configured (set HUNYUAN_ZERO_GPU_SPACE_URL or HF_TOKEN for free GPU)',
    };
  }

  async generateClip(input: GenerateClipInput): Promise<GenerateClipResult> {
    if (config.models.hunyuanZeroGpuSpaceUrl) {
      return callGradioSpaceEndpoint(
        config.models.hunyuanZeroGpuSpaceUrl,
        config.models.hfToken,
        'tencent/HunyuanVideo',
        input
      );
    }
    if (config.models.hfToken) {
      return callHuggingFaceInference('tencent/HunyuanVideo', config.models.hfToken, input);
    }
    if (config.models.hunyuanApiUrl) {
      return callWorkerGenerateEndpoint(
        config.models.hunyuanApiUrl,
        config.models.hunyuanApiKey,
        this.id,
        input
      );
    }
    if (
      config.allowPaidGpu &&
      config.models.hunyuanRunpodEndpointId &&
      config.models.runpodApiKey
    ) {
      return callRunPodServerless(
        config.models.hunyuanRunpodEndpointId,
        config.models.runpodApiKey,
        this.id,
        input
      );
    }
    throw new ModelNotConfiguredError(
      this.id,
      'HunyuanVideo free inference provider is not configured.',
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
