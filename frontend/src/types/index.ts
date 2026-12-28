export type AspectRatio = '16:9' | '9:16' | '1:1' | '4:3' | 'custom';
export type Resolution = '480p' | '720p' | '1080p' | '4k';
export type GenerationMode = 'text-to-video' | 'image-to-video';
export type JobStatus = 'queued' | 'planning' | 'generating' | 'compositing' | 'completed' | 'failed' | 'cancelled';

export interface ModelCapabilities {
  supportsTextToVideo: boolean;
  supportsImageToVideo: boolean;
  supportsNegativePrompt: boolean;
  supportsSeed: boolean;
  supportsCameraMovement: boolean;
  supportsCameraAngle: boolean;
  supportsLighting: boolean;
  supportsMotionIntensity: boolean;
  supportsVariations: boolean;
  supportsCustomAspectRatio: boolean;
  aspectRatios: AspectRatio[];
  resolutions: Resolution[];
  frameRates: number[];
  minClipSeconds: number;
  maxClipSeconds: number;
  defaultClipSeconds: number;
}

export interface VideoModelInfo {
  id: string;
  name: string;
  provider: string;
  license: string;
  vramRequirement: string;
  description: string;
  limitations?: string;
  available: boolean;
  statusMessage: string;
  setupInstructions: string;
  capabilities: ModelCapabilities;
}

export interface StyleDefinition {
  id: string;
  name: string;
  category: string;
  description: string;
  promptModifiers: string;
  negativeModifiers?: string;
}

export interface GenerationSettings {
  aspectRatio: AspectRatio;
  customWidth?: number;
  customHeight?: number;
  resolution: Resolution;
  fps: number;
  cameraMovement?: string;
  cameraAngle?: string;
  lighting?: string;
  motionIntensity?: number;
  visualQuality?: 'draft' | 'standard' | 'high';
  seed?: number;
  variations?: number;
}

export interface ScenePlanItem {
  index: number;
  title: string;
  prompt: string;
  negativePrompt?: string;
  durationSeconds: number;
  cameraDirection: string;
  continuityNotes: string;
}

export interface SceneRecord {
  id: string;
  projectId: string;
  sceneIndex: number;
  title: string;
  prompt: string;
  negativePrompt: string;
  durationSeconds: number;
  trimStart: number;
  trimEnd: number | null;
  status: JobStatus;
  progress: number;
  clipUrl: string | null;
  thumbnailUrl: string | null;
  errorMessage: string | null;
  seed: number | null;
}

export interface SubtitleItem {
  id: string;
  startSeconds: number;
  endSeconds: number;
  text: string;
}

export interface ProjectRecord {
  id: string;
  title: string;
  mode: GenerationMode;
  modelId: string;
  prompt: string;
  enhancedPrompt: string;
  negativePrompt: string;
  styleIds: string[];
  customStyle: string;
  targetDurationSeconds: number;
  settings: GenerationSettings;
  status: JobStatus;
  progress: number;
  outputVideoUrl: string | null;
  thumbnailUrl: string | null;
  audioUrl: string | null;
  subtitles: SubtitleItem[];
  errorMessage: string | null;
  scenes?: SceneRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface AudioCapabilities {
  musicGenerationAvailable: boolean;
  ttsGenerationAvailable: boolean;
  uploadSupported: boolean;
  voices: Array<{ id: string; name: string; style: string }>;
}

export type PageRoute = 'home' | 'create' | 'creations' | 'explore' | 'about';
