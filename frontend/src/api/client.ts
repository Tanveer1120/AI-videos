import {
  AudioCapabilities,
  GenerationMode,
  GenerationSettings,
  ProjectRecord,
  ScenePlanItem,
  StyleDefinition,
  SubtitleItem,
  VideoModelInfo,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function resolveApiUrl(path: string): string {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `${API_BASE}${url.startsWith('/') ? url : `/${url}`}`;
}

async function requestJson<T>(
  url: string,
  init?: RequestInit,
  timeoutMs = 30000
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(resolveApiUrl(url), {
      ...init,
      signal: init?.signal ?? controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(
        (data as { error?: string }).error || `Server error (${res.status})`
      ) as Error & {
        code?: string;
        setupInstructions?: string;
      };
      err.code = (data as { code?: string }).code;
      err.setupInstructions = (data as { setupInstructions?: string }).setupInstructions;
      throw err;
    }
    return data as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Request timed out. The server took too long to respond.');
    }
    if (err instanceof TypeError) {
      throw new Error(
        'Cannot connect to the backend server. Please verify the backend is running.'
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  health: () => requestJson<{ status: string; ffmpegAvailable: boolean }>('/api/health'),

  getModels: () => requestJson<{ models: VideoModelInfo[] }>('/api/models'),

  getStyles: () =>
    requestJson<{ categories: string[]; styles: StyleDefinition[] }>('/api/styles'),

  enhancePrompt: (payload: {
    prompt: string;
    styleIds?: string[];
    customStyle?: string;
    settings?: Partial<GenerationSettings>;
  }) =>
    requestJson<{ enhancedPrompt: string; provider: string }>('/api/prompts/enhance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  planStory: (payload: {
    prompt: string;
    targetDurationSeconds: number;
    modelId: string;
    styleIds?: string[];
    customStyle?: string;
  }) =>
    requestJson<{ scenes: ScenePlanItem[]; provider: string }>('/api/stories/plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  uploadImage: async (file: File) => {
    const fd = new FormData();
    fd.append('image', file);
    const res = await fetch(resolveApiUrl('/api/uploads/image'), { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Image upload failed');
    return data as { filename: string; url: string; size: number };
  },

  uploadAudio: async (file: File, projectId?: string) => {
    const fd = new FormData();
    fd.append('audio', file);
    if (projectId) fd.append('projectId', projectId);
    const res = await fetch(resolveApiUrl('/api/uploads/audio'), { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Audio upload failed');
    return data as { filename: string; url: string; size: number };
  },

  getAudioCapabilities: () => requestJson<AudioCapabilities>('/api/audio/capabilities'),

  generateAudio: (payload: {
    type: 'music' | 'tts';
    prompt: string;
    durationSeconds?: number;
    voiceId?: string;
    projectId?: string;
  }) =>
    requestJson<{ filename: string; url: string }>('/api/audio/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  listProjects: () => requestJson<{ projects: ProjectRecord[] }>('/api/projects'),

  getProject: (id: string) => requestJson<{ project: ProjectRecord }>(`/api/projects/${id}`),

  generateProject: (payload: {
    title?: string;
    mode: GenerationMode;
    modelId: string;
    prompt: string;
    enhancedPrompt?: string;
    negativePrompt?: string;
    styleIds: string[];
    customStyle: string;
    targetDurationSeconds: number;
    referenceImageFilename?: string;
    audioFilename?: string;
    settings: GenerationSettings;
    customScenes?: Array<{ title: string; prompt: string; durationSeconds: number }>;
  }) =>
    requestJson<{ project: ProjectRecord }>('/api/projects/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  cancelProject: (id: string) =>
    requestJson<{ cancelled: boolean; project: ProjectRecord }>(`/api/projects/${id}/cancel`, {
      method: 'POST',
    }),

  retryProject: (id: string) =>
    requestJson<{ project: ProjectRecord }>(`/api/projects/${id}/retry`, {
      method: 'POST',
    }),

  updateScene: (
    projectId: string,
    sceneId: string,
    payload: {
      title?: string;
      prompt?: string;
      trimStart?: number;
      trimEnd?: number | null;
      sceneIndex?: number;
    }
  ) =>
    requestJson<{ project: ProjectRecord }>(`/api/projects/${projectId}/scenes/${sceneId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  regenerateScene: (projectId: string, sceneId: string) =>
    requestJson<{ project: ProjectRecord }>(
      `/api/projects/${projectId}/scenes/${sceneId}/regenerate`,
      { method: 'POST' }
    ),

  deleteScene: (projectId: string, sceneId: string) =>
    requestJson<{ project: ProjectRecord }>(`/api/projects/${projectId}/scenes/${sceneId}`, {
      method: 'DELETE',
    }),

  exportProject: (
    projectId: string,
    payload: {
      resolution?: string;
      subtitles?: SubtitleItem[];
      sceneOrder?: string[];
    }
  ) =>
    requestJson<{ project: ProjectRecord }>(`/api/projects/${projectId}/export`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  deleteProject: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/projects/${id}`, { method: 'DELETE' }),
};
