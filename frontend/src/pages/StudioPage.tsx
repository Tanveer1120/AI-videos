import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Film,
  Image as ImageIcon,
  Layers,
  Loader2,
  Palette,
  RefreshCw,
  Sliders,
  Sparkles,
  Square,
  Upload,
  Wand2,
} from 'lucide-react';
import { api, resolveApiUrl, resolveMediaUrl } from '../api/client';
import {
  AspectRatio,
  AudioCapabilities,
  GenerationMode,
  GenerationSettings,
  ProjectRecord,
  Resolution,
  ScenePlanItem,
  StyleDefinition,
  VideoModelInfo,
} from '../types';
import { StyleLibraryModal } from '../components/StyleLibraryModal';
import { ModelSetupBanner } from '../components/ModelSetupBanner';
import { VideoEditor } from '../components/VideoEditor';

interface StudioPageProps {
  models: VideoModelInfo[];
  categories: string[];
  styles: StyleDefinition[];
  initialPrompt?: string;
  initialMode?: GenerationMode;
  initialStyleIds?: string[];
  initialImageFile?: File | null;
  loadedProject?: ProjectRecord | null;
}

const DURATION_OPTIONS = [
  { label: '8 sec', seconds: 8 },
  { label: '15 sec', seconds: 15 },
  { label: '30 sec', seconds: 30 },
  { label: '1 min', seconds: 60 },
  { label: '2 min', seconds: 120 },
  { label: '3 min', seconds: 180 },
  { label: '4 min', seconds: 240 },
  { label: '5 min', seconds: 300 },
];

const CAMERA_MOVEMENTS = [
  'Static tripod',
  'Slow dolly push-in',
  'Smooth tracking shot',
  'Sweeping aerial drone',
  'Orbital arc pan',
  'Handheld cinema',
];

const CAMERA_ANGLES = [
  'Eye-level',
  'Low-angle heroic',
  'High-angle overview',
  'Wide establishing',
  'Macro close-up',
];

const LIGHTING_OPTIONS = [
  'Natural golden hour',
  'Dramatic chiaroscuro',
  'Neon night reflections',
  'Soft overcast diffused',
  'Studio rim lighting',
  'Volumetric god rays',
];

export const StudioPage: React.FC<StudioPageProps> = ({
  models,
  categories,
  styles,
  initialPrompt = '',
  initialMode = 'text-to-video',
  initialStyleIds = [],
  initialImageFile = null,
  loadedProject = null,
}) => {
  const [studioTab, setStudioTab] = useState<'text-to-video' | 'image-to-video' | 'multi-scene'>(
    initialMode === 'image-to-video' ? 'image-to-video' : 'text-to-video'
  );
  const [modelId, setModelId] = useState<string>(
    () => models.find((m) => m.available)?.id || models[0]?.id || 'wan-2.2'
  );
  const [prompt, setPrompt] = useState(initialPrompt);
  const [enhancedPrompt, setEnhancedPrompt] = useState('');
  const [enhanceProvider, setEnhanceProvider] = useState<string | null>(null);
  const [negativePrompt, setNegativePrompt] = useState('');
  const [selectedStyleIds, setSelectedStyleIds] = useState<string[]>(initialStyleIds);
  const [customStyle, setCustomStyle] = useState('');
  const [styleModalOpen, setStyleModalOpen] = useState(false);

  const [durationSeconds, setDurationSeconds] = useState<number>(8);
  const [plannedScenes, setPlannedScenes] = useState<ScenePlanItem[]>([]);
  const [planningStory, setPlanningStory] = useState(false);

  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [uploadedImageFilename, setUploadedImageFilename] = useState<string | undefined>(undefined);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [uploadedAudioFilename, setUploadedAudioFilename] = useState<string | undefined>(undefined);
  const [audioCaps, setAudioCaps] = useState<AudioCapabilities | null>(null);

  const [settings, setSettings] = useState<GenerationSettings>({
    aspectRatio: '16:9',
    resolution: '720p',
    fps: 24,
    cameraMovement: 'Smooth tracking shot',
    cameraAngle: 'Eye-level',
    lighting: 'Natural golden hour',
    motionIntensity: 6,
    visualQuality: 'standard',
  });

  const [enhancing, setEnhancing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeProject, setActiveProject] = useState<ProjectRecord | null>(loadedProject);
  const [liveStatusMsg, setLiveStatusMsg] = useState<string>('');

  const selectedModel = useMemo(
    () => models.find((m) => m.id === modelId) || models[0],
    [models, modelId]
  );

  // Sync guest preferences in localStorage
  useEffect(() => {
    const savedModel = localStorage.getItem('aether_preferred_model');
    if (savedModel && models.some((m) => m.id === savedModel)) {
      setModelId(savedModel);
    }
    void api.getAudioCapabilities().then(setAudioCaps).catch(() => {});
  }, [models]);

  useEffect(() => {
    localStorage.setItem('aether_preferred_model', modelId);
  }, [modelId]);

  useEffect(() => {
    if (loadedProject) {
      setActiveProject(loadedProject);
      setPrompt(loadedProject.prompt);
      setEnhancedPrompt(loadedProject.enhancedPrompt);
      setNegativePrompt(loadedProject.negativePrompt);
      setSelectedStyleIds(loadedProject.styleIds);
      setCustomStyle(loadedProject.customStyle);
      setDurationSeconds(loadedProject.targetDurationSeconds);
      setSettings(loadedProject.settings);
      setModelId(loadedProject.modelId);
    }
  }, [loadedProject]);

  // Handle initial image passed from HomePage
  useEffect(() => {
    if (initialImageFile) {
      void handleImageUpload(initialImageFile);
    }
  }, [initialImageFile]);

  // Clamp settings to selected model capabilities
  useEffect(() => {
    if (!selectedModel) return;
    const caps = selectedModel.capabilities;
    setSettings((prev) => ({
      ...prev,
      aspectRatio: caps.aspectRatios.includes(prev.aspectRatio)
        ? prev.aspectRatio
        : caps.aspectRatios[0],
      resolution: caps.resolutions.includes(prev.resolution)
        ? prev.resolution
        : caps.resolutions[0],
      fps: caps.frameRates.includes(prev.fps) ? prev.fps : caps.frameRates[0],
    }));
  }, [selectedModel]);

  // Real-time SSE subscription + polling fallback for active project
  useEffect(() => {
    if (!activeProject) return;
    if (
      activeProject.status === 'completed' ||
      activeProject.status === 'failed' ||
      activeProject.status === 'cancelled'
    ) {
      return;
    }

    let closed = false;
    const es = new EventSource(resolveApiUrl(`/api/projects/${activeProject.id}/stream`));
    es.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data) as {
          message?: string;
          project?: ProjectRecord;
        };
        if (data.message) setLiveStatusMsg(data.message);
        if (data.project) setActiveProject(data.project);
      } catch {
        // ignore parse error
      }
    };
    es.onerror = () => {
      es.close();
    };

    const pollTimer = setInterval(async () => {
      if (closed) return;
      try {
        const res = await api.getProject(activeProject.id);
        setActiveProject(res.project);
        if (
          res.project.status === 'failed' &&
          res.project.errorMessage
        ) {
          setErrorMsg(res.project.errorMessage);
        }
      } catch {
        // ignore transient poll errors
      }
    }, 2500);

    return () => {
      closed = true;
      es.close();
      clearInterval(pollTimer);
    };
  }, [activeProject?.id, activeProject?.status]);

  const handleImageUpload = async (file: File) => {
    setUploadingImage(true);
    setErrorMsg(null);
    try {
      const res = await api.uploadImage(file);
      setUploadedImageFilename(res.filename);
      setImagePreviewUrl(resolveMediaUrl(res.url));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Image upload failed');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleAudioUpload = async (file: File) => {
    setErrorMsg(null);
    try {
      const res = await api.uploadAudio(file);
      setUploadedAudioFilename(res.filename);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Audio upload failed');
    }
  };

  const handleEnhance = async () => {
    if (!prompt.trim()) {
      setErrorMsg('Enter a prompt first to enhance it.');
      return;
    }
    setEnhancing(true);
    setErrorMsg(null);
    try {
      const res = await api.enhancePrompt({
        prompt,
        styleIds: selectedStyleIds,
        customStyle,
        settings,
      });
      setEnhancedPrompt(res.enhancedPrompt);
      setEnhanceProvider(res.provider);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Prompt enhancement failed');
    } finally {
      setEnhancing(false);
    }
  };

  const handlePlanStory = async () => {
    const base = (enhancedPrompt || prompt).trim();
    if (!base) {
      setErrorMsg('Enter a story prompt first.');
      return;
    }
    setPlanningStory(true);
    setErrorMsg(null);
    try {
      const res = await api.planStory({
        prompt: base,
        targetDurationSeconds: durationSeconds,
        modelId,
        styleIds: selectedStyleIds,
        customStyle,
      });
      setPlannedScenes(res.scenes);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Story planning failed');
    } finally {
      setPlanningStory(false);
    }
  };

  const handleGenerate = async () => {
    if (submitting) return;
    const base = prompt.trim();
    if (!base) {
      setErrorMsg('Please enter a video prompt.');
      return;
    }
    if (studioTab === 'image-to-video' && !uploadedImageFilename) {
      setErrorMsg('Please upload a reference image for Image-to-Video.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    setLiveStatusMsg('Submitting Request...');
    try {
      const res = await api.generateProject({
        mode: studioTab === 'image-to-video' ? 'image-to-video' : 'text-to-video',
        modelId,
        prompt: base,
        enhancedPrompt: enhancedPrompt.trim() || undefined,
        negativePrompt: negativePrompt.trim() || undefined,
        styleIds: selectedStyleIds,
        customStyle,
        targetDurationSeconds: durationSeconds,
        referenceImageFilename: uploadedImageFilename,
        audioFilename: uploadedAudioFilename,
        settings,
        customScenes:
          plannedScenes.length > 0
            ? plannedScenes.map((s) => ({
                title: s.title,
                prompt: s.prompt,
                durationSeconds: s.durationSeconds,
              }))
            : undefined,
      });
      setActiveProject(res.project);
      setLiveStatusMsg('Request Accepted — queued for generation');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to start generation';
      setErrorMsg(msg);
      setLiveStatusMsg('Generation Failed');
    } finally {
      setSubmitting(false);
    }
  };

  const generationStateLabel = useMemo(() => {
    if (submitting) return 'Submitting Request';
    if (errorMsg && (!activeProject || activeProject.status === 'failed')) {
      return 'Generation Failed';
    }
    if (!activeProject) return 'Ready to Generate';
    switch (activeProject.status) {
      case 'queued':
        return 'Request Accepted';
      case 'planning':
      case 'generating':
        return `Generating Video (${activeProject.progress}%)`;
      case 'compositing':
        return `Processing Video (${activeProject.progress}%)`;
      case 'completed':
        return 'Generation Completed';
      case 'failed':
      case 'cancelled':
        return 'Generation Failed';
      default:
        return 'Ready to Generate';
    }
  }, [submitting, errorMsg, activeProject]);

  const caps = selectedModel?.capabilities;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Studio Header & Mode Switcher */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">AI Video Creation Studio</h1>
          <p className="text-xs text-zinc-400">
            Configure your model, craft your prompt or multi-scene storyboard, and render clean MP4s.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-white/10 bg-[#121216] p-1">
          {[
            { id: 'text-to-video', label: 'Text to Video', icon: Wand2 },
            { id: 'image-to-video', label: 'Image to Video', icon: ImageIcon },
            { id: 'multi-scene', label: 'Multi-Scene Story', icon: Layers },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = studioTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStudioTab(tab.id as typeof studioTab)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
                  active ? 'bg-indigo-600 text-white' : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {selectedModel && <ModelSetupBanner model={selectedModel} errorMessage={errorMsg} />}

      {errorMsg && selectedModel?.available && (
        <div className="flex items-center gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Prompt, Image, Styles, Storyboard */}
        <div className="lg:col-span-7 space-y-5">
          {/* Image-to-Video Upload Box */}
          {studioTab === 'image-to-video' && (
            <div className="rounded-2xl border border-white/10 bg-[#121216] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  Reference Image (JPG, PNG, WebP)
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/10">
                  {uploadingImage ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  Upload Image
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleImageUpload(f);
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              {imagePreviewUrl ? (
                <div className="relative overflow-hidden rounded-xl border border-white/10 bg-black">
                  <img
                    src={imagePreviewUrl}
                    alt="Uploaded reference"
                    className="max-h-64 w-full object-contain"
                  />
                </div>
              ) : (
                <div className="flex h-36 items-center justify-center rounded-xl border border-dashed border-white/15 bg-zinc-950/60 text-xs text-zinc-500">
                  Upload a starting frame to animate with AI
                </div>
              )}
            </div>
          )}

          {/* Prompt Editor */}
          <div className="rounded-2xl border border-white/10 bg-[#121216] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                {studioTab === 'image-to-video' ? 'Animation Description' : 'Video Prompt'}
              </label>
              <button
                type="button"
                onClick={() => void handleEnhance()}
                disabled={enhancing}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-300 hover:bg-indigo-500/20 disabled:opacity-50"
              >
                {enhancing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                Enhance Prompt with AI
              </button>
            </div>

            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the subject, action, environment, camera movement, and mood..."
              className="w-full rounded-xl border border-white/10 bg-zinc-950 p-3.5 text-sm text-white placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none"
            />

            {enhancedPrompt && (
              <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/20 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-indigo-300">
                    Enhanced Prompt (Editable · Provider: {enhanceProvider})
                  </span>
                  <button
                    type="button"
                    onClick={() => setEnhancedPrompt('')}
                    className="text-zinc-400 hover:text-white"
                  >
                    Clear
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={enhancedPrompt}
                  onChange={(e) => setEnhancedPrompt(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-zinc-950 p-2.5 text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}

            {caps?.supportsNegativePrompt && (
              <div>
                <label className="block text-[11px] font-medium text-zinc-400">
                  Negative Prompt (Optional)
                </label>
                <input
                  type="text"
                  value={negativePrompt}
                  onChange={(e) => setNegativePrompt(e.target.value)}
                  placeholder="blurry, distorted hands, low quality, text overlay..."
                  className="mt-1 w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Style Library & Custom Style */}
          <div className="rounded-2xl border border-white/10 bg-[#121216] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-indigo-400" />
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  Visual Style & Mixing
                </span>
              </div>
              <button
                type="button"
                onClick={() => setStyleModalOpen(true)}
                className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-white/10"
              >
                Open Style Library ({styles.length})
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {selectedStyleIds.length === 0 && !customStyle && (
                <span className="text-xs text-zinc-500">
                  No style preset selected — using natural prompt direction.
                </span>
              )}
              {selectedStyleIds.map((id) => {
                const st = styles.find((s) => s.id === id);
                if (!st) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() =>
                      setSelectedStyleIds((prev) => prev.filter((item) => item !== id))
                    }
                    className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/15 px-3 py-1 text-xs text-indigo-200 hover:bg-indigo-500/25"
                  >
                    {st.name} ×
                  </button>
                );
              })}
              {customStyle && (
                <span className="rounded-full border border-violet-500/30 bg-violet-500/15 px-3 py-1 text-xs text-violet-200">
                  Custom: {customStyle.slice(0, 40)}
                </span>
              )}
            </div>
          </div>

          {/* Multi-Scene Storyboard Preview */}
          {(studioTab === 'multi-scene' || durationSeconds > (caps?.maxClipSeconds || 8)) && (
            <div className="rounded-2xl border border-white/10 bg-[#121216] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Multi-Scene Story Breakdown ({durationSeconds}s total)
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Long videos are split into consecutive clips (max {caps?.maxClipSeconds || 8}s
                    each) with last-frame continuity and FFmpeg stitching.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handlePlanStory()}
                  disabled={planningStory}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/10"
                >
                  {planningStory ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Layers className="h-3.5 w-3.5 text-indigo-400" />
                  )}
                  Plan Scenes
                </button>
              </div>

              {plannedScenes.length > 0 && (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {plannedScenes.map((scene, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-white/10 bg-zinc-950 p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-indigo-300">
                          Scene {idx + 1}: {scene.title}
                        </span>
                        <span className="text-zinc-500">{scene.durationSeconds}s</span>
                      </div>
                      <textarea
                        rows={2}
                        value={scene.prompt}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPlannedScenes((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, prompt: val } : s))
                          );
                        }}
                        className="w-full rounded-lg border border-white/10 bg-zinc-900 p-2 text-xs text-zinc-200 focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Model Selector, Capability-Driven Settings, Audio, Generate */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl border border-white/10 bg-[#121216] p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
              <Sliders className="h-4 w-4 text-indigo-400" />
              Model & Video Settings
            </div>

            {/* Model Picker */}
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">AI Generation Model</label>
              <select
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
                disabled={models.length === 0}
                className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none disabled:opacity-50"
              >
                {models.length === 0 ? (
                  <option value="">Loading models or backend unreachable...</option>
                ) : (
                  models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} — {m.available ? 'Ready' : 'Setup Required'} ({m.vramRequirement})
                    </option>
                  ))
                )}
              </select>
              {selectedModel && (
                <div className="mt-1.5 space-y-0.5 text-[11px] text-zinc-500">
                  <div>
                    {selectedModel.provider} · {selectedModel.license}
                  </div>
                  <div>
                    Modes:{' '}
                    {[
                      selectedModel.capabilities.supportsTextToVideo ? 'Text-to-Video' : '',
                      selectedModel.capabilities.supportsImageToVideo ? 'Image-to-Video' : '',
                    ]
                      .filter(Boolean)
                      .join(', ')}{' '}
                    · Resolutions: {selectedModel.capabilities.resolutions.join(', ').toUpperCase()}
                  </div>
                  <div className={selectedModel.available ? 'text-emerald-400' : 'text-amber-400'}>
                    Status: {selectedModel.statusMessage}
                  </div>
                  {selectedModel.limitations && (
                    <div className="text-zinc-500">Limits: {selectedModel.limitations}</div>
                  )}
                </div>
              )}
            </div>

            {/* Duration */}
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Target Duration</label>
              <div className="grid grid-cols-4 gap-1.5">
                {DURATION_OPTIONS.map((d) => (
                  <button
                    key={d.seconds}
                    type="button"
                    onClick={() => setDurationSeconds(d.seconds)}
                    className={`rounded-lg py-2 text-xs font-medium transition ${
                      durationSeconds === d.seconds
                        ? 'bg-indigo-600 text-white'
                        : 'border border-white/10 bg-zinc-950 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Aspect Ratio & Resolution (filtered by selected model capabilities) */}
            {caps && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Aspect Ratio</label>
                  <select
                    value={settings.aspectRatio}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        aspectRatio: e.target.value as AspectRatio,
                      }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white"
                  >
                    {caps.aspectRatios.map((ar) => (
                      <option key={ar} value={ar}>
                        {ar}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Resolution</label>
                  <select
                    value={settings.resolution}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        resolution: e.target.value as Resolution,
                      }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white"
                  >
                    {caps.resolutions.map((r) => (
                      <option key={r} value={r}>
                        {r.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {caps?.supportsCustomAspectRatio && settings.aspectRatio === 'custom' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-zinc-400">Custom Width</label>
                  <input
                    type="number"
                    min={256}
                    max={1920}
                    step={16}
                    value={settings.customWidth || 1024}
                    onChange={(e) =>
                      setSettings((p) => ({ ...p, customWidth: Number(e.target.value) }))
                    }
                    className="mt-1 w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-zinc-400">Custom Height</label>
                  <input
                    type="number"
                    min={256}
                    max={1080}
                    step={16}
                    value={settings.customHeight || 576}
                    onChange={(e) =>
                      setSettings((p) => ({ ...p, customHeight: Number(e.target.value) }))
                    }
                    className="mt-1 w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-1.5 text-xs text-white"
                  />
                </div>
              </div>
            )}

            {/* FPS & Quality */}
            {caps && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Frame Rate</label>
                  <select
                    value={settings.fps}
                    onChange={(e) =>
                      setSettings((p) => ({ ...p, fps: Number(e.target.value) }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white"
                  >
                    {caps.frameRates.map((f) => (
                      <option key={f} value={f}>
                        {f} FPS
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Visual Quality</label>
                  <select
                    value={settings.visualQuality || 'standard'}
                    onChange={(e) =>
                      setSettings((p) => ({
                        ...p,
                        visualQuality: e.target.value as 'draft' | 'standard' | 'high',
                      }))
                    }
                    className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white"
                  >
                    <option value="draft">Draft (Fast)</option>
                    <option value="standard">Standard</option>
                    <option value="high">High Fidelity</option>
                  </select>
                </div>
              </div>
            )}

            {/* Capability-gated Camera & Lighting Controls */}
            {caps?.supportsCameraMovement && (
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Camera Movement</label>
                <select
                  value={settings.cameraMovement || ''}
                  onChange={(e) => setSettings((p) => ({ ...p, cameraMovement: e.target.value }))}
                  className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white"
                >
                  {CAMERA_MOVEMENTS.map((cm) => (
                    <option key={cm} value={cm}>
                      {cm}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {caps?.supportsCameraAngle && (
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Camera Angle</label>
                <select
                  value={settings.cameraAngle || ''}
                  onChange={(e) => setSettings((p) => ({ ...p, cameraAngle: e.target.value }))}
                  className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white"
                >
                  {CAMERA_ANGLES.map((ca) => (
                    <option key={ca} value={ca}>
                      {ca}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {caps?.supportsLighting && (
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Lighting</label>
                <select
                  value={settings.lighting || ''}
                  onChange={(e) => setSettings((p) => ({ ...p, lighting: e.target.value }))}
                  className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white"
                >
                  {LIGHTING_OPTIONS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {caps?.supportsMotionIntensity && (
              <div>
                <div className="flex justify-between text-xs text-zinc-400 mb-1">
                  <span>Motion Intensity</span>
                  <span>{settings.motionIntensity ?? 6}/10</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={settings.motionIntensity ?? 6}
                  onChange={(e) =>
                    setSettings((p) => ({ ...p, motionIntensity: Number(e.target.value) }))
                  }
                  className="w-full accent-indigo-500"
                />
              </div>
            )}

            {caps?.supportsSeed && (
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Seed (Optional)</label>
                <input
                  type="number"
                  value={settings.seed ?? ''}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      seed: e.target.value ? Number(e.target.value) : undefined,
                    }))
                  }
                  placeholder="Random"
                  className="w-full rounded-xl border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white"
                />
              </div>
            )}

            {/* Audio Attachment */}
            <div className="border-t border-white/10 pt-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">Optional Audio Track</span>
                <label className="cursor-pointer text-indigo-400 hover:text-indigo-300">
                  {uploadedAudioFilename ? 'Replace Audio' : 'Upload MP3/WAV'}
                  <input
                    type="file"
                    accept=".mp3,.wav,.m4a,.ogg,audio/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleAudioUpload(f);
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              {uploadedAudioFilename && (
                <div className="text-[11px] text-emerald-400">
                  Attached: {uploadedAudioFilename}
                </div>
              )}
              {audioCaps && !audioCaps.musicGenerationAvailable && (
                <div className="text-[11px] text-zinc-500">
                  AI music/TTS backends not configured; custom audio upload is ready.
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Film className="h-4 w-4" />
              )}
              {submitting ? 'Submitting Request...' : 'Generate Video'}
            </button>

            <div className="flex items-center justify-between text-[11px] text-zinc-400">
              <span>Status:</span>
              <span
                className={`font-medium ${
                  generationStateLabel === 'Generation Failed'
                    ? 'text-red-400'
                    : generationStateLabel === 'Generation Completed'
                      ? 'text-emerald-400'
                      : 'text-indigo-300'
                }`}
              >
                {generationStateLabel}
              </span>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  <span>{errorMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleGenerate()}
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-red-500/20 px-3 py-1 text-[11px] font-medium text-red-200 hover:bg-red-500/30"
                >
                  <RefreshCw className="h-3 w-3" /> Retry
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Active Job Progress & Video Preview & Editor */}
      {activeProject && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-white/10 bg-[#121216] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-white">{activeProject.title}</h2>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium uppercase text-zinc-200">
                    {activeProject.status}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {liveStatusMsg || activeProject.errorMessage || 'Project loaded'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {(activeProject.status === 'queued' ||
                  activeProject.status === 'generating' ||
                  activeProject.status === 'compositing') && (
                  <button
                    type="button"
                    onClick={() => void api.cancelProject(activeProject.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-medium text-red-300 hover:bg-red-500/20"
                  >
                    <Square className="h-3.5 w-3.5" /> Cancel
                  </button>
                )}
                {(activeProject.status === 'failed' || activeProject.status === 'cancelled') && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await api.retryProject(activeProject.id);
                      setActiveProject(res.project);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Retry Failed
                  </button>
                )}
                {activeProject.outputVideoUrl && (
                  <a
                    href={resolveApiUrl(`/api/projects/${activeProject.id}/download`)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <Download className="h-4 w-4" /> Download MP4
                  </a>
                )}
              </div>
            </div>

            <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full bg-indigo-500 transition-all duration-300"
                style={{ width: `${activeProject.progress}%` }}
              />
            </div>

            {activeProject.outputVideoUrl && (
              <div className="overflow-hidden rounded-xl border border-white/10 bg-black">
                <video
                  src={resolveMediaUrl(activeProject.outputVideoUrl)}
                  controls
                  className="max-h-[540px] w-full"
                />
              </div>
            )}

            {activeProject.status === 'completed' && (
              <div className="flex items-center gap-2 text-xs text-emerald-400">
                <CheckCircle2 className="h-4 w-4" />
                Rendered cleanly with FFmpeg — zero platform watermarks.
              </div>
            )}
          </div>

          <VideoEditor
            project={activeProject}
            supportedResolutions={caps?.resolutions || ['480p', '720p', '1080p']}
            onProjectUpdated={setActiveProject}
          />
        </div>
      )}

      <StyleLibraryModal
        isOpen={styleModalOpen}
        onClose={() => setStyleModalOpen(false)}
        categories={categories}
        styles={styles}
        selectedStyleIds={selectedStyleIds}
        onToggleStyle={(id) =>
          setSelectedStyleIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
          )
        }
        customStyle={customStyle}
        onCustomStyleChange={setCustomStyle}
      />
    </div>
  );
};
