import { useEffect, useState } from 'react';
import { api } from './api/client';
import { Navbar } from './components/Navbar';
import { HomePage } from './pages/HomePage';
import { StudioPage } from './pages/StudioPage';
import { CreationsPage } from './pages/CreationsPage';
import { ExplorePage } from './pages/ExplorePage';
import { AboutPage } from './pages/AboutPage';
import {
  GenerationMode,
  PageRoute,
  ProjectRecord,
  StyleDefinition,
  VideoModelInfo,
} from './types';

export function App() {
  const [route, setRoute] = useState<PageRoute>('home');
  const [models, setModels] = useState<VideoModelInfo[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [styles, setStyles] = useState<StyleDefinition[]>([]);

  const [studioSeed, setStudioSeed] = useState<{
    prompt?: string;
    mode?: GenerationMode;
    styleIds?: string[];
    imageFile?: File | null;
    project?: ProjectRecord | null;
  }>({});

  useEffect(() => {
    void api.getModels().then((res) => setModels(res.models)).catch(() => {});
    void api
      .getStyles()
      .then((res) => {
        setCategories(res.categories);
        setStyles(res.styles);
      })
      .catch(() => {});
  }, []);

  const availableModelCount = models.filter((m) => m.available).length;

  const handleStartCreate = (opts: {
    prompt?: string;
    mode?: GenerationMode;
    styleIds?: string[];
    imageFile?: File;
  }) => {
    setStudioSeed({
      prompt: opts.prompt,
      mode: opts.mode,
      styleIds: opts.styleIds,
      imageFile: opts.imageFile || null,
      project: null,
    });
    setRoute('create');
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col">
      <Navbar
        currentRoute={route}
        onNavigate={setRoute}
        availableModelCount={availableModelCount}
        totalModelCount={models.length}
      />

      <main className="flex-1">
        {route === 'home' && (
          <HomePage
            styles={styles}
            onStartCreate={handleStartCreate}
            onNavigate={setRoute}
          />
        )}
        {route === 'create' && (
          <StudioPage
            models={models}
            categories={categories}
            styles={styles}
            initialPrompt={studioSeed.prompt}
            initialMode={studioSeed.mode}
            initialStyleIds={studioSeed.styleIds}
            initialImageFile={studioSeed.imageFile}
            loadedProject={studioSeed.project}
          />
        )}
        {route === 'creations' && (
          <CreationsPage
            onOpenInStudio={(project) => {
              setStudioSeed({ project });
              setRoute('create');
            }}
          />
        )}
        {route === 'explore' && (
          <ExplorePage
            categories={categories}
            styles={styles}
            onSelectStyleForStudio={(styleId) => {
              setStudioSeed({ styleIds: [styleId], mode: 'text-to-video' });
              setRoute('create');
            }}
          />
        )}
        {route === 'about' && <AboutPage models={models} />}
      </main>

      <footer className="border-t border-white/10 py-6 text-center text-xs text-zinc-500">
        Aether Studio — Open-Weight AI Video Creation Platform · Clean FFmpeg MP4 Export · Zero Watermarks
      </footer>
    </div>
  );
}

export default App;
