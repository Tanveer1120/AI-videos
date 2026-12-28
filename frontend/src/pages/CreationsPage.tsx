import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Clock,
  Download,
  ExternalLink,
  Film,
  Loader2,
  Play,
  Trash2,
  X,
} from 'lucide-react';
import { api, resolveApiUrl, resolveMediaUrl } from '../api/client';
import { ProjectRecord } from '../types';

interface CreationsPageProps {
  onOpenInStudio: (project: ProjectRecord) => void;
}

export const CreationsPage: React.FC<CreationsPageProps> = ({ onOpenInStudio }) => {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewProject, setPreviewProject] = useState<ProjectRecord | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.listProjects();
      setProjects(res.projects);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleDelete = async (id: string) => {
    await api.deleteProject(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
    if (previewProject?.id === id) setPreviewProject(null);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">My Creations</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Persistent library of your generated videos, multi-scene projects, and exports.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10"
        >
          Refresh Library
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24 text-zinc-400">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading creations...
        </div>
      ) : projects.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-dashed border-white/15 bg-[#121216] p-12 text-center">
          <Film className="mx-auto h-10 w-10 text-zinc-600" />
          <h3 className="mt-4 text-base font-semibold text-white">No generated videos yet</h3>
          <p className="mt-1 text-sm text-zinc-400">
            Head to the Create studio to generate your first text-to-video or image-to-video project.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => (
            <div
              key={p.id}
              className="flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#121216]"
            >
              <div>
                <div className="relative aspect-video bg-zinc-950">
                  {p.thumbnailUrl ? (
                    <img
                      src={resolveMediaUrl(p.thumbnailUrl)}
                      alt={p.title}
                      className="h-full w-full object-cover"
                    />
                  ) : p.outputVideoUrl ? (
                    <video src={resolveMediaUrl(p.outputVideoUrl)} className="h-full w-full object-cover" muted />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-zinc-500">
                      {p.status.toUpperCase()} ({p.progress}%)
                    </div>
                  )}
                  <span
                    className={`absolute top-2.5 right-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                      p.status === 'completed'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : p.status === 'failed'
                          ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                          : 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                    }`}
                  >
                    {p.status}
                  </span>
                </div>

                <div className="p-4">
                  <h3 className="truncate text-sm font-semibold text-white">{p.title}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-zinc-400">{p.prompt}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-zinc-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {p.targetDurationSeconds}s
                    </span>
                    <span>
                      {p.settings.resolution.toUpperCase()} · {p.settings.aspectRatio}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {new Date(p.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-white/10 px-4 py-3">
                <div className="flex items-center gap-1.5">
                  {p.outputVideoUrl && (
                    <button
                      type="button"
                      onClick={() => setPreviewProject(p)}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/10"
                    >
                      <Play className="h-3.5 w-3.5" /> Preview
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenInStudio(p)}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/10"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Edit
                  </button>
                </div>
                <div className="flex items-center gap-1.5">
                  {p.outputVideoUrl && (
                    <a
                      href={resolveApiUrl(`/api/projects/${p.id}/download`)}
                      className="rounded-lg bg-indigo-600/20 p-1.5 text-indigo-300 hover:bg-indigo-600/30"
                      title="Download MP4 (No Watermark)"
                    >
                      <Download className="h-4 w-4" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleDelete(p.id)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-red-500/10 hover:text-red-400"
                    title="Delete project"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {previewProject && previewProject.outputVideoUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-white/15 bg-[#121216]">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-white">{previewProject.title}</h3>
              <button
                type="button"
                onClick={() => setPreviewProject(null)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="bg-black">
              <video
                src={resolveMediaUrl(previewProject.outputVideoUrl)}
                controls
                autoPlay
                className="max-h-[70vh] w-full"
              />
            </div>
            <div className="flex items-center justify-between px-5 py-3 text-xs text-zinc-400">
              <span>
                {previewProject.settings.resolution.toUpperCase()} ·{' '}
                {previewProject.settings.aspectRatio} · {previewProject.targetDurationSeconds}s
              </span>
              <a
                href={resolveApiUrl(`/api/projects/${previewProject.id}/download`)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                <Download className="h-4 w-4" /> Download MP4
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
