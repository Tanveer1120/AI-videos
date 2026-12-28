import React from 'react';
import { Cpu, Film, LockOpen, Server } from 'lucide-react';
import { VideoModelInfo } from '../types';

interface AboutPageProps {
  models: VideoModelInfo[];
}

export const AboutPage: React.FC<AboutPageProps> = ({ models }) => {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 space-y-12">
      <div>
        <h1 className="text-3xl font-bold text-white">About Aether Studio</h1>
        <p className="mt-3 text-sm leading-relaxed text-zinc-400">
          Aether Studio is a modular, open-weight AI video creation platform engineered for
          transparent, watermark-free video production. Instead of locking creators into a single
          proprietary API, it uses pluggable model adapters, an asynchronous background job queue,
          and an FFmpeg composition pipeline.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-[#121216] p-5">
          <LockOpen className="h-5 w-5 text-indigo-400" />
          <h3 className="mt-3 text-sm font-semibold text-white">No Watermarks, No Lock-In</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
            No mandatory registration, no artificial subscriptions, and zero platform watermarks on
            exported MP4 files.
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#121216] p-5">
          <Cpu className="h-5 w-5 text-indigo-400" />
          <h3 className="mt-3 text-sm font-semibold text-white">Transparent GPU Costs</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
            Open-weight models eliminate per-second API markups, but still require CUDA GPU VRAM
            (12–24 GB+) or a configured remote inference worker.
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#121216] p-5">
          <Film className="h-5 w-5 text-indigo-400" />
          <h3 className="mt-3 text-sm font-semibold text-white">Multi-Scene FFmpeg Engine</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
            Videos from 8 seconds to 5 minutes are structured into scenes, stitched with uniform
            H.264/yuv420p encoding, and mixed with audio & subtitles.
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="flex items-center gap-2 text-xl font-semibold text-white">
          <Server className="h-5 w-5 text-indigo-400" />
          Supported Video Generation Models
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {models.map((m) => (
            <div key={m.id} className="rounded-2xl border border-white/10 bg-[#121216] p-5 space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-white">{m.name}</h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                    m.available
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {m.available ? 'Ready' : 'Not Configured'}
                </span>
              </div>
              <p className="text-xs text-zinc-400">{m.description}</p>
              <div className="pt-2 text-[11px] text-zinc-500 space-y-1">
                <div>
                  <span className="text-zinc-300">License:</span> {m.license}
                </div>
                <div>
                  <span className="text-zinc-300">Hardware:</span> {m.vramRequirement}
                </div>
                <div>
                  <span className="text-zinc-300">Status:</span> {m.statusMessage}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
