import React, { useMemo, useState } from 'react';
import { ArrowRight, Palette, Search } from 'lucide-react';
import { StyleDefinition } from '../types';

interface ExplorePageProps {
  categories: string[];
  styles: StyleDefinition[];
  onSelectStyleForStudio: (styleId: string) => void;
}

export const ExplorePage: React.FC<ExplorePageProps> = ({
  categories,
  styles,
  onSelectStyleForStudio,
}) => {
  const [category, setCategory] = useState('ALL');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return styles.filter((s) => {
      const catOk = category === 'ALL' || s.category === category;
      const qOk =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [styles, category, search]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-400">
            <Palette className="h-4 w-4" /> Style & Aesthetic Explorer
          </div>
          <h1 className="mt-1 text-2xl font-bold text-white">Explore Visual Styles</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Browse all {styles.length} curated styles across {categories.length} categories and
            launch any style in the Studio.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search styles..."
            className="w-full rounded-xl border border-white/10 bg-[#121216] py-2 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setCategory('ALL')}
          className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
            category === 'ALL'
              ? 'bg-indigo-600 text-white'
              : 'border border-white/10 bg-[#121216] text-zinc-400 hover:text-white'
          }`}
        >
          All ({styles.length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
              category === cat
                ? 'bg-indigo-600 text-white'
                : 'border border-white/10 bg-[#121216] text-zinc-400 hover:text-white'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((style) => (
          <div
            key={style.id}
            className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#121216] p-5"
          >
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-400">
                {style.category}
              </span>
              <h3 className="mt-1 text-base font-semibold text-white">{style.name}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{style.description}</p>
              <div className="mt-3 rounded-lg bg-zinc-950/80 p-2.5 font-mono text-[11px] text-zinc-500">
                {style.promptModifiers}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectStyleForStudio(style.id)}
              className="mt-4 inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600 hover:border-indigo-500"
            >
              Use This Style <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
