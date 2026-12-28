import React, { useMemo, useState } from 'react';
import { Check, Palette, Search, X } from 'lucide-react';
import { StyleDefinition } from '../types';

interface StyleLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: string[];
  styles: StyleDefinition[];
  selectedStyleIds: string[];
  onToggleStyle: (id: string) => void;
  customStyle: string;
  onCustomStyleChange: (val: string) => void;
}

export const StyleLibraryModal: React.FC<StyleLibraryModalProps> = ({
  isOpen,
  onClose,
  categories,
  styles,
  selectedStyleIds,
  onToggleStyle,
  customStyle,
  onCustomStyleChange,
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    return styles.filter((s) => {
      const catOk = activeCategory === 'ALL' || s.category === activeCategory;
      const q = query.trim().toLowerCase();
      const qOk =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [styles, activeCategory, query]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#121216] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Palette className="h-5 w-5 text-indigo-400" />
            <div>
              <h2 className="text-lg font-semibold text-white">Video Style Library</h2>
              <p className="text-xs text-zinc-400">
                Select one or mix multiple styles, or describe your own custom visual direction.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-zinc-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col gap-3 border-b border-white/10 px-6 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search styles (e.g. Cyberpunk, Film noir, Anime)..."
              className="w-full rounded-xl border border-white/10 bg-zinc-900 py-2 pl-9 pr-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="text-xs text-zinc-400">
            Selected: <span className="font-medium text-indigo-300">{selectedStyleIds.length}</span>{' '}
            {selectedStyleIds.length > 1 ? '(Style Mixing Active)' : ''}
          </div>
        </div>

        <div className="flex gap-1.5 overflow-x-auto border-b border-white/10 px-6 py-2.5">
          <button
            type="button"
            onClick={() => setActiveCategory('ALL')}
            className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              activeCategory === 'ALL'
                ? 'bg-indigo-600 text-white'
                : 'bg-white/5 text-zinc-400 hover:text-white'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                activeCategory === cat
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white/5 text-zinc-400 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((style) => {
              const selected = selectedStyleIds.includes(style.id);
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => onToggleStyle(style.id)}
                  className={`flex flex-col justify-between rounded-xl border p-4 text-left transition ${
                    selected
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : 'border-white/10 bg-zinc-900/60 hover:border-white/20 hover:bg-zinc-900'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-400">
                        {style.category}
                      </span>
                      {selected && (
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-white">{style.name}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                      {style.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-6 rounded-xl border border-white/10 bg-zinc-900/70 p-4">
            <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Custom Style / Visual Description
            </label>
            <p className="mt-0.5 text-xs text-zinc-400">
              Add any custom aesthetic, lens, artist reference, or color palette (works alone or mixed with selected presets).
            </p>
            <textarea
              rows={2}
              value={customStyle}
              onChange={(e) => onCustomStyleChange(e.target.value)}
              placeholder="e.g. 1980s VHS camcorder grain, warm tungsten streetlamps, Wes Anderson symmetrical framing..."
              className="mt-2 w-full rounded-xl border border-white/10 bg-zinc-950 p-3 text-sm text-zinc-100 placeholder:text-zinc-600 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-white/10 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
