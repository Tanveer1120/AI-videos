import { VideoModelInfo } from '../../types/index.js';
import { VideoModelAdapter } from './base.js';
import { Wan22Adapter } from './wan22.js';
import { LtxVideoAdapter } from './ltxVideo.js';
import { HunyuanVideoAdapter } from './hunyuanVideo.js';
import { ExternalHttpAdapter } from './externalHttp.js';

const adapters: VideoModelAdapter[] = [
  new Wan22Adapter(),
  new LtxVideoAdapter(),
  new HunyuanVideoAdapter(),
  new ExternalHttpAdapter(),
];

export function getModelAdapter(modelId: string): VideoModelAdapter | undefined {
  return adapters.find((a) => a.id === modelId);
}

export async function listModels(): Promise<VideoModelInfo[]> {
  return Promise.all(adapters.map((a) => a.toInfo()));
}
