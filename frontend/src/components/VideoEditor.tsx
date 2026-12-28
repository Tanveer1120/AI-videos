import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Film,
  Loader2,
  Music,
  Plus,
  RefreshCw,
  Scissors,
  Subtitles,
  Trash2,
  Upload,
} from 'lucide-react';
import { api, resolveApiUrl, resolveMediaUrl } from '../api/client';
import { ProjectRecord, Resolution, SubtitleItem } from '../types';

interface VideoEditorProps {
  project: ProjectRecord;
  supportedResolutions: Resolution[];
  onProjectUpdated: (p: ProjectRecord) => void;
}

export const VideoEditor: React.FC<VideoEditorProps> = ({
  project,
  supportedResolutions,
  onProjectUpdated,
}) => {
  const scenes = [...(project.scenes || [])].sort((a, b) => a.sceneIndex - b.sceneIndex);
  const [selectedSceneId, setSelectedSceneId] = useState<string>(scenes[0]?.id || '');
  const [subtitles, setSubtitles] = useState<SubtitleItem[]>(project.subtitles || []);
  const [exportRes, setExportRes] = useState<Resolution>(project.settings.resolution);
  const [exporting, setExporting] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);

  const selectedScene = scenes.find((s) => s.id === selectedSceneId) || scenes[0];

  const handleMoveScene = async (index: number, dir: -1 | 1) => {
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= scenes.length) return;
    const reordered = [...scenes];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    try {
      const res = await api.exportProject(project.id, {
        sceneOrder: reordered.map((s) => s.id),
      });
      onProjectUpdated(res.project);
    } catch (e) {
      setEditorError(e instanceof Error ? e.message : 'Failed to reorder scenes');
    }
  };

  const handleUpdateTrim = async (sceneId: string, trimStart: number, trimEnd: number | null) => {
    try {
      const res = await api.updateScene(project.id, sceneId, { trimStart, trimEnd });
      onProjectUpdated(res.project);
    } catch (e) {
      setEditorError(e instanceof Error ? e.message : 'Failed to update trim');
    }
  };

  const handleRegenerateScene = async (sceneId: string) => {
    try {
      const res = await api.regenerateScene(project.id, sceneId);
      onProjectUpdated(res.project);
    } catch (e) {
      setEditorError(e instanceof Error ? e.message : 'Failed to regenerate scene');
    }
  };

  const handleDeleteScene = async (sceneId: string) => {
    if (scenes.length <= 1) {
      setEditorError('A project must keep at least one scene.');
      return;
    }
    try {
      const res = await api.deleteScene(project.id, sceneId);
      onProjectUpdated(res.project);
    } catch (e) {
      setEditorError(e instanceof Error ? e.message : 'Failed to delete scene');
    }
  };

  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAudio(true);
    setEditorError(null);
    try {
      await api.uploadAudio(file, project.id);
      const refreshed = await api.getProject(project.id);
      onProjectUpdated(refreshed.project);
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : 'Audio upload failed');
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleAddSubtitle = () => {
    const lastEnd = subtitles.length > 0 ? subtitles[subtitles.length - 1].endSeconds : 0;
    setSubtitles((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        startSeconds: lastEnd,
        endSeconds: lastEnd + 3,
        text: 'New subtitle line',
      },
    ]);
  };

  const handleExport = async () => {
    setExporting(true);
    setEditorError(null);
    try {
      const res = await api.exportProject(project.id, {
        resolution: exportRes,
        subtitles,
        sceneOrder: scenes.map((s) => s.id),
      });
      onProjectUpdated(res.project);
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6 rounded-2xl border border-white/10 bg-[#121216] p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-center gap-2.5">
          <Scissors className="h-5 w-5 text-indigo-400" />
          <div>
            <h3 className="text-base font-semibold text-white">Timeline & Video Editor</h3>
            <p className="text-xs text-zinc-400">
              Arrange scenes, trim clips, attach audio/subtitles, and export clean MP4 via FFmpeg.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={exportRes}
            onChange={(e) => setExportRes(e.target.value as Resolution)}
            className="rounded-xl border border-white/10 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 focus:border-indigo-500 focus:outline-none"
          >
            {supportedResolutions.map((r) => (
              <option key={r} value={r}>
                Export {r.toUpperCase()}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Film className="h-4 w-4" />}
            {exporting ? 'Compositing...' : 'Export Final Video'}
          </button>
          {project.outputVideoUrl && (
            <a
              href={resolveApiUrl(`/api/projects/${project.id}/download`)}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
            >
              <Download className="h-4 w-4" />
              Download MP4 (No Watermark)
            </a>
          )}
        </div>
      </div>

      {editorError && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-200">
          {editorError}
        </div>
      )}

      {/* Scene Timeline Strip */}
      <div>
        <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
          Scene Timeline ({scenes.length} {scenes.length === 1 ? 'scene' : 'scenes'})
        </div>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {scenes.map((scene, idx) => {
            const active = selectedScene?.id === scene.id;
            return (
              <div
                key={scene.id}
                onClick={() => setSelectedSceneId(scene.id)}
                className={`w-56 shrink-0 cursor-pointer rounded-xl border p-3 transition ${
                  active
                    ? 'border-indigo-500 bg-indigo-500/10'
                    : 'border-white/10 bg-zinc-900/70 hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">#{idx + 1}</span>
                  <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-zinc-300">
                    {scene.durationSeconds}s · {scene.status}
                  </span>
                </div>
                <div className="mt-2 aspect-video overflow-hidden rounded-lg bg-zinc-950">
                  {scene.clipUrl ? (
                    <video
                      src={resolveMediaUrl(scene.clipUrl)}
                      className="h-full w-full object-cover"
                      muted
                      playsInline
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[11px] text-zinc-600">
                      {scene.status}
                    </div>
                  )}
                </div>
                <div className="mt-2 truncate text-xs font-medium text-zinc-200">{scene.title}</div>
                <div className="mt-2 flex items-center justify-between gap-1">
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleMoveScene(idx, -1);
                      }}
                      disabled={idx === 0}
                      className="rounded bg-white/5 p-1 text-zinc-400 hover:text-white disabled:opacity-30"
                      title="Move earlier"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleMoveScene(idx, 1);
                      }}
                      disabled={idx === scenes.length - 1}
                      className="rounded bg-white/5 p-1 text-zinc-400 hover:text-white disabled:opacity-30"
                      title="Move later"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleRegenerateScene(scene.id);
                      }}
                      className="rounded bg-white/5 p-1 text-zinc-400 hover:text-indigo-300"
                      title="Regenerate scene"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDeleteScene(scene.id);
                      }}
                      className="rounded bg-white/5 p-1 text-zinc-400 hover:text-red-400"
                      title="Delete scene"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Scene Trim Controls + Audio & Subtitles */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {selectedScene && (
          <div className="rounded-xl border border-white/10 bg-zinc-900/50 p-4 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Selected Scene Trim: {selectedScene.title}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-zinc-400">Trim Start (sec)</label>
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={selectedScene.trimStart}
                  onChange={(e) =>
                    void handleUpdateTrim(
                      selectedScene.id,
                      Number(e.target.value),
                      selectedScene.trimEnd
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400">Trim End (sec, blank = full)</label>
                <input
                  type="number"
                  min={0.5}
                  step={0.5}
                  value={selectedScene.trimEnd ?? ''}
                  placeholder={String(selectedScene.durationSeconds)}
                  onChange={(e) =>
                    void handleUpdateTrim(
                      selectedScene.id,
                      selectedScene.trimStart,
                      e.target.value ? Number(e.target.value) : null
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-1.5 text-xs text-white"
                />
              </div>
            </div>
          </div>
        )}

        <div className="rounded-xl border border-white/10 bg-zinc-900/50 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
              <Music className="h-4 w-4 text-indigo-400" />
              Background Audio / Voiceover
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/10">
              {uploadingAudio ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              Upload Audio
              <input
                type="file"
                accept=".mp3,.wav,.m4a,.ogg,audio/*"
                onChange={handleAudioUpload}
                className="hidden"
              />
            </label>
          </div>
          {project.audioUrl ? (
            <audio controls src={resolveMediaUrl(project.audioUrl)} className="w-full h-9" />
          ) : (
            <p className="text-xs text-zinc-500">
              No audio attached. Upload MP3, WAV, M4A, or OGG to synchronize with your video on export.
            </p>
          )}
        </div>
      </div>

      {/* Subtitles Editor */}
      <div className="rounded-xl border border-white/10 bg-zinc-900/50 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-300">
            <Subtitles className="h-4 w-4 text-indigo-400" />
            Subtitles ({subtitles.length})
          </div>
          <button
            type="button"
            onClick={handleAddSubtitle}
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-200 hover:bg-white/10"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Subtitle
          </button>
        </div>

        {subtitles.length > 0 && (
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {subtitles.map((sub, idx) => (
              <div key={sub.id} className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={sub.startSeconds}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setSubtitles((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, startSeconds: val } : item))
                    );
                  }}
                  className="w-20 rounded-lg border border-white/10 bg-zinc-950 px-2 py-1 text-xs text-white"
                  title="Start seconds"
                />
                <span className="text-xs text-zinc-500">→</span>
                <input
                  type="number"
                  min={0.5}
                  step={0.5}
                  value={sub.endSeconds}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setSubtitles((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, endSeconds: val } : item))
                    );
                  }}
                  className="w-20 rounded-lg border border-white/10 bg-zinc-950 px-2 py-1 text-xs text-white"
                  title="End seconds"
                />
                <input
                  type="text"
                  value={sub.text}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSubtitles((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, text: val } : item))
                    );
                  }}
                  className="flex-1 min-w-[200px] rounded-lg border border-white/10 bg-zinc-950 px-3 py-1 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() => setSubtitles((prev) => prev.filter((_, i) => i !== idx))}
                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/5 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
