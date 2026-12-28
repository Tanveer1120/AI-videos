import React from 'react';
import { AlertTriangle, Terminal } from 'lucide-react';
import { VideoModelInfo } from '../types';

interface ModelSetupBannerProps {
  model: VideoModelInfo;
  errorMessage?: string | null;
}

export const ModelSetupBanner: React.FC<ModelSetupBannerProps> = ({ model, errorMessage }) => {
  if (model.available && !errorMessage) return null;

  return (
    <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
        <div className="space-y-2">
          <div className="font-semibold text-amber-200">
            {errorMessage || `${model.name} inference backend is not configured`}
          </div>
          <p className="text-xs leading-relaxed text-amber-100/80">
            This platform never simulates AI generation with fake timers or placeholder clips. To run
            real video inference on <span className="font-medium">{model.name}</span> ({model.vramRequirement}):
          </p>
          <div className="rounded-xl border border-amber-500/20 bg-black/40 p-3 font-mono text-xs text-zinc-200">
            <div className="flex items-center gap-1.5 text-amber-300 mb-1">
              <Terminal className="h-3.5 w-3.5" />
              <span>Setup Instructions</span>
            </div>
            {model.setupInstructions}
          </div>
        </div>
      </div>
    </div>
  );
};
