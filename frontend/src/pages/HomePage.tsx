import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Clapperboard,
  Film,
  Image as ImageIcon,
  Layers,
  ShieldCheck,
  Sparkles,
  Upload,
  Wand2,
} from 'lucide-react';
import { GenerationMode, PageRoute, StyleDefinition } from '../types';

interface HomePageProps {
  styles: StyleDefinition[];
  onStartCreate: (opts: {
    prompt?: string;
    mode?: GenerationMode;
    styleIds?: string[];
    imageFile?: File;
  }) => void;
  onNavigate: (route: PageRoute) => void;
}

const EXAMPLE_PROMPTS = [
  'A sleek obsidian sports car drifting through a rain-slicked Tokyo intersection at midnight, neon reflections on wet asphalt, tracking drone shot.',
  'An astronaut floating beside a luminous coral-like space station orbiting a ringed gas giant, crisp golden rim lighting, IMAX 70mm.',
  'A misty medieval stone bridge over a roaring emerald waterfall at sunrise, birds taking flight, sweeping cinematic aerial.',
  'Macro studio shot of a luxury mechanical watch assembling itself in mid-air, dramatic rim light, motorized slider motion.',
];

const FEATURED_SHOWCASE = [
  {
    title: 'Neon Metropolis Chase',
    styleId: 'cyberpunk',
    duration: '15s · 2 Scenes',
    resolution: '1080p · 16:9',
    prompt:
      'Cyberpunk courier sprinting across rain-soaked rooftop walkways above neon billboards, volumetric fog, anamorphic lens flare.',
  },
  {
    title: 'Alpine Dawn Expedition',
    styleId: 'nature-documentary',
    duration: '30s · 4 Scenes',
    resolution: '1080p · 16:9',
    prompt:
      'Golden hour sunlight cresting snow-capped Himalayan ridges as mist drifts through pine valleys, BBC Earth telephoto cinematography.',
  },
  {
    title: 'Clockwork Sanctuary',
    styleId: 'magical-worlds',
    duration: '8s · 1 Scene',
    resolution: '720p · 16:9',
    prompt:
      'Ancient library filled with floating brass astrolabes and bioluminescent dust motes, slow orbital camera push-in.',
  },
];

const FAQS = [
  {
    q: 'Are generated videos watermarked or locked behind a subscription?',
    a: 'No. Aether Studio adds zero platform watermarks, requires no mandatory account, and exports clean, standard MP4 files encoded with FFmpeg.',
  },
  {
    q: 'How does the platform generate videos from 8 seconds up to 5 minutes?',
    a: 'Open-weight video models natively generate 4–8 second clips. For longer durations (15s to 5m), our Story Planner breaks your prompt into consecutive scenes, maintains continuity using last-frame referencing, and stitches them with FFmpeg.',
  },
  {
    q: 'Which AI video models are supported?',
    a: 'Aether Studio ships with modular adapters for Wan 2.2, LTX-Video, HunyuanVideo (via our self-hosted Python GPU worker), and any compatible external inference endpoint.',
  },
  {
    q: 'What happens if I do not have a GPU connected yet?',
    a: 'The platform honestly reports model availability and provides exact setup instructions for running the included CUDA worker or configuring an external API—never faking video generation.',
  },
];

export const HomePage: React.FC<HomePageProps> = ({ styles, onStartCreate, onNavigate }) => {
  const [heroPrompt, setHeroPrompt] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const popularStyles = styles.slice(0, 8);

  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onStartCreate({ prompt: heroPrompt, mode: 'image-to-video', imageFile: file });
    }
  };

  return (
    <div className="space-y-24 pb-24">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-white/10 pt-16 pb-20 sm:pt-24 sm:pb-28">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.16),_transparent_60%)]" />
        <div className="relative mx-auto max-w-5xl px-4 text-center sm:px-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-medium text-indigo-300">
            <Sparkles className="h-3.5 w-3.5" />
            Open-Weight AI Video Creation Platform · Up to 5 Minutes
          </div>

          <h1 className="mt-6 text-4xl font-bold tracking-tight text-white sm:text-6xl">
            Turn Your Imagination Into Reality
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-zinc-400 sm:text-lg">
            Direct cinema-grade videos from text prompts or reference images. Powered by modular
            open-weight models (Wan 2.2, LTX-Video, HunyuanVideo), intelligent multi-scene
            storyboarding, and FFmpeg timeline composition—with zero watermarks.
          </p>

          {/* Hero Prompt Bar */}
          <div className="mx-auto mt-10 max-w-3xl rounded-2xl border border-white/15 bg-[#121216]/90 p-3 shadow-2xl shadow-black/60 backdrop-blur-xl">
            <textarea
              rows={3}
              value={heroPrompt}
              onChange={(e) => setHeroPrompt(e.target.value)}
              placeholder="Describe your scene, camera movement, lighting, and atmosphere..."
              className="w-full resize-none rounded-xl bg-transparent p-3 text-sm text-white placeholder:text-zinc-500 focus:outline-none sm:text-base"
            />
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3 px-1">
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  onChange={handleImagePick}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
                >
                  <Upload className="h-4 w-4 text-indigo-400" />
                  Upload Image
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  onStartCreate({
                    prompt: heroPrompt || EXAMPLE_PROMPTS[0],
                    mode: 'text-to-video',
                  })
                }
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition hover:bg-indigo-500"
              >
                <Wand2 className="h-4 w-4" />
                Generate Video
              </button>
            </div>
          </div>

          {/* Example Prompt Suggestions */}
          <div className="mx-auto mt-6 flex max-w-4xl flex-wrap items-center justify-center gap-2">
            <span className="text-xs font-medium text-zinc-500">Try:</span>
            {EXAMPLE_PROMPTS.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setHeroPrompt(p)}
                className="max-w-xs truncate rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-zinc-300 transition hover:border-indigo-500/40 hover:bg-white/10"
                title={p}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Popular Video Styles */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-white">
              Popular Video Styles
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              11 specialized categories—mix styles or write your own custom visual direction.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="inline-flex items-center gap-1 text-sm font-medium text-indigo-400 hover:text-indigo-300"
          >
            Explore all {styles.length} styles <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {popularStyles.map((style) => (
            <button
              key={style.id}
              type="button"
              onClick={() => onStartCreate({ styleIds: [style.id], mode: 'text-to-video' })}
              className="group rounded-2xl border border-white/10 bg-[#121216] p-5 text-left transition hover:border-indigo-500/40 hover:bg-zinc-900"
            >
              <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-400">
                {style.category}
              </span>
              <h3 className="mt-1.5 text-base font-semibold text-white group-hover:text-indigo-200">
                {style.name}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{style.description}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Featured Prompt Templates */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white">
            Featured Director Blueprints
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            Load a curated multi-scene or single-shot blueprint directly into the Creation Studio.
          </p>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
          {FEATURED_SHOWCASE.map((item) => (
            <div
              key={item.title}
              className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#121216] p-6"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-indigo-300">
                    {item.duration}
                  </span>
                  <span>{item.resolution}</span>
                </div>
                <h3 className="mt-4 text-lg font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-zinc-400">{item.prompt}</p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onStartCreate({
                    prompt: item.prompt,
                    styleIds: [item.styleId],
                    mode: 'text-to-video',
                  })
                }
                className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600 hover:border-indigo-500"
              >
                Load in Studio <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Text-to-Video & Image-to-Video Explanation */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#121216] p-8">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
              <Clapperboard className="h-5 w-5" />
            </div>
            <h3 className="mt-5 text-xl font-semibold text-white">Text-to-Video Generation</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Write natural-language descriptions and let our AI Prompt Enhancer enrich them with
              lens optics, camera trajectories, lighting, and atmosphere. Choose durations from 8
              seconds to 5 minutes with automatic multi-scene storyboarding.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#121216] p-8">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
              <ImageIcon className="h-5 w-5" />
            </div>
            <h3 className="mt-5 text-xl font-semibold text-white">Image-to-Video Animation</h3>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Upload JPG, PNG, or WebP keyframes and direct how the camera and subjects move. Our
              pipeline also extracts the final frame of each generated scene to maintain visual
              continuity across multi-scene sequences.
            </p>
          </div>
        </div>
      </section>

      {/* Main Features & How It Works */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-zinc-900/40 p-6">
            <Layers className="h-5 w-5 text-indigo-400" />
            <h3 className="mt-4 text-base font-semibold text-white">1. Plan & Configure</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              Select an open-weight model (Wan 2.2, LTX-Video, HunyuanVideo), pick styles, and
              preview your multi-scene breakdown.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-zinc-900/40 p-6">
            <Film className="h-5 w-5 text-indigo-400" />
            <h3 className="mt-4 text-base font-semibold text-white">2. Real Background Inference</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              Jobs run asynchronously on your GPU worker or configured provider with live SSE
              progress, cancel, and per-scene retry.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-zinc-900/40 p-6">
            <ShieldCheck className="h-5 w-5 text-indigo-400" />
            <h3 className="mt-4 text-base font-semibold text-white">3. Edit & Export Clean MP4</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              Trim scenes, reorder the timeline, attach audio and subtitles, and export via FFmpeg
              with zero platform watermarks.
            </p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-4 sm:px-6">
        <h2 className="text-center text-2xl font-semibold tracking-tight text-white">
          Frequently Asked Questions
        </h2>
        <div className="mt-8 space-y-3">
          {FAQS.map((faq, idx) => {
            const open = openFaq === idx;
            return (
              <div
                key={idx}
                className="rounded-2xl border border-white/10 bg-[#121216] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? null : idx)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-medium text-white"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-zinc-400 transition-transform ${
                      open ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {open && (
                  <div className="border-t border-white/5 px-5 py-3.5 text-xs leading-relaxed text-zinc-400">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
