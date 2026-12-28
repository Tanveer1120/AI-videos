import { StyleDefinition } from '../types/index.js';

export const STYLE_CATEGORIES = [
  'REALISTIC',
  'CINEMATIC',
  'ANIMATION',
  'ARTISTIC',
  'FANTASY',
  'SCI-FI',
  'GAMING',
  'DOCUMENTARY',
  'SOCIAL MEDIA',
  'COMMERCIAL',
  'HORROR AND THRILLER',
] as const;

export const VIDEO_STYLES: StyleDefinition[] = [
  // REALISTIC
  {
    id: 'photorealistic',
    name: 'Photorealistic',
    category: 'REALISTIC',
    description: 'True-to-life textures, physically accurate lighting, and natural camera optics.',
    promptModifiers: 'photorealistic, 8k raw photography aesthetic, physically accurate lighting, realistic skin and surface textures, natural depth of field',
    negativeModifiers: 'cartoon, anime, CGI look, plastic skin, over-saturated',
  },
  {
    id: 'ultra-realistic',
    name: 'Ultra-realistic',
    category: 'REALISTIC',
    description: 'Extreme micro-detail, sharp focus, and lifelike motion fidelity.',
    promptModifiers: 'ultra-realistic, hyper-detailed, crisp 65mm lens clarity, micro-textures, lifelike physics and motion',
    negativeModifiers: 'blurry, low-res, painterly, stylized',
  },
  {
    id: 'natural-lighting',
    name: 'Natural lighting',
    category: 'REALISTIC',
    description: 'Golden hour, soft window light, and authentic atmospheric ambience.',
    promptModifiers: 'natural ambient lighting, golden hour sunlight, soft organic shadows, authentic color grading',
  },
  {
    id: 'real-world-footage',
    name: 'Real-world footage',
    category: 'REALISTIC',
    description: 'Candid handheld or tripod real-world camera capture feel.',
    promptModifiers: 'authentic real-world camera footage, natural handheld micro-shake, true-to-life color science, unpolished realism',
  },

  // CINEMATIC
  {
    id: 'hollywood-cinematic',
    name: 'Hollywood cinematic',
    category: 'CINEMATIC',
    description: 'Anamorphic widescreen framing, rich filmic contrast, and studio grading.',
    promptModifiers: 'Hollywood cinematic, anamorphic lens flare, 35mm film grain, teal and orange color grade, dramatic rim lighting',
  },
  {
    id: 'movie-trailer',
    name: 'Movie trailer',
    category: 'CINEMATIC',
    description: 'High-impact pacing, sweeping camera moves, and dramatic reveals.',
    promptModifiers: 'blockbuster movie trailer aesthetic, dynamic sweeping camera, high contrast, intense atmospheric tension',
  },
  {
    id: 'dramatic-scenes',
    name: 'Dramatic scenes',
    category: 'CINEMATIC',
    description: 'Expressive chiaroscuro lighting and emotionally charged framing.',
    promptModifiers: 'dramatic cinema, expressive chiaroscuro lighting, shallow depth of field, intimate emotional framing',
  },
  {
    id: 'film-noir',
    name: 'Film noir',
    category: 'CINEMATIC',
    description: 'Monochrome high-contrast shadows, venetian blinds, and rain-slicked streets.',
    promptModifiers: 'classic film noir, high-contrast black and white, deep hard shadows, volumetric fog, 1940s cinema aesthetic',
    negativeModifiers: 'bright colors, pastel, cheerful daylight',
  },
  {
    id: 'epic-cinematic',
    name: 'Epic cinematic',
    category: 'CINEMATIC',
    description: 'Monumental scale, sweeping aerials, and awe-inspiring vistas.',
    promptModifiers: 'epic cinematic scale, sweeping aerial cinematography, grand atmospheric vista, IMAX 70mm look',
  },

  // ANIMATION
  {
    id: '2d-animation',
    name: '2D animation',
    category: 'ANIMATION',
    description: 'Clean hand-drawn linework, cel shading, and expressive 2D motion.',
    promptModifiers: 'traditional 2D animation, clean hand-drawn line art, expressive cel shading, vibrant painted backgrounds',
  },
  {
    id: '3d-animation',
    name: '3D animation',
    category: 'ANIMATION',
    description: 'Feature-film 3D character rendering with subsurface scattering and global illumination.',
    promptModifiers: 'modern 3D animated feature film style, global illumination, subsurface scattering, stylized expressive characters',
  },
  {
    id: 'anime',
    name: 'Anime',
    category: 'ANIMATION',
    description: 'Japanese anime aesthetic with dynamic speed lines and luminous skies.',
    promptModifiers: 'high-budget Japanese anime film style, Makoto Shinkai inspired lighting, crisp cel-shaded characters, detailed backgrounds',
  },
  {
    id: 'stylized-animation',
    name: 'Stylized animation',
    category: 'ANIMATION',
    description: 'Painterly 3D/2D hybrid look with bold brushwork and graphic shapes.',
    promptModifiers: 'stylized hybrid animation, painterly textures, bold graphic silhouettes, expressive frame-by-frame energy',
  },
  {
    id: 'clay-animation',
    name: 'Clay animation',
    category: 'ANIMATION',
    description: 'Tactile stop-motion claymation with subtle fingerprint textures.',
    promptModifiers: 'stop-motion claymation, tactile sculpted plasticine textures, miniature set lighting, charming handmade feel',
  },

  // ARTISTIC
  {
    id: 'watercolor',
    name: 'Watercolor',
    category: 'ARTISTIC',
    description: 'Flowing pigment washes, soft paper grain, and translucent color bleeds.',
    promptModifiers: 'animated watercolor painting, soft pigment washes, visible cold-press paper texture, delicate ink outlines',
  },
  {
    id: 'oil-painting',
    name: 'Oil painting',
    category: 'ARTISTIC',
    description: 'Rich impasto brushwork and classical canvas texture in motion.',
    promptModifiers: 'living oil painting, rich impasto brushstrokes, classical chiaroscuro, textured linen canvas',
  },
  {
    id: 'pencil-sketch',
    name: 'Pencil sketch',
    category: 'ARTISTIC',
    description: 'Graphite cross-hatching and expressive hand-sketched motion.',
    promptModifiers: 'animated graphite pencil sketch, fine cross-hatching shading, charcoal highlights on textured sketchbook paper',
  },
  {
    id: 'digital-painting',
    name: 'Digital painting',
    category: 'ARTISTIC',
    description: 'Concept-art brushwork with luminous atmospheric rendering.',
    promptModifiers: 'masterwork digital concept painting, expressive painterly brushwork, rich atmospheric color harmony',
  },
  {
    id: 'surrealism',
    name: 'Surrealism',
    category: 'ARTISTIC',
    description: 'Dreamlike impossible geometry and poetic visual metaphors.',
    promptModifiers: 'surrealist art cinema, dreamlike impossible geometry, Dali-inspired visual metaphors, uncanny poetic lighting',
  },

  // FANTASY
  {
    id: 'magical-worlds',
    name: 'Magical worlds',
    category: 'FANTASY',
    description: 'Bioluminescent flora, floating islands, and arcane particle effects.',
    promptModifiers: 'enchanted magical world, bioluminescent flora, glowing arcane particles, ethereal mist and wonder',
  },
  {
    id: 'mythological',
    name: 'Mythological',
    category: 'FANTASY',
    description: 'Ancient legends, colossal deities, and timeless heroic grandeur.',
    promptModifiers: 'ancient mythological epic, monumental stone temples, divine golden rays, timeless heroic atmosphere',
  },
  {
    id: 'supernatural',
    name: 'Supernatural',
    category: 'FANTASY',
    description: 'Otherworldly phenomena, spectral light, and eerie mystique.',
    promptModifiers: 'supernatural atmosphere, ethereal spectral glow, mysterious floating phenomena, moody twilight',
  },
  {
    id: 'medieval-fantasy',
    name: 'Medieval fantasy',
    category: 'FANTASY',
    description: 'Castles, torchlit stone halls, armor, and misty highlands.',
    promptModifiers: 'medieval high fantasy, torchlit stone fortresses, intricate armor, misty mountain highlands, cinematic realism',
  },

  // SCI-FI
  {
    id: 'cyberpunk',
    name: 'Cyberpunk',
    category: 'SCI-FI',
    description: 'Neon-drenched rain, holographic billboards, and high-tech low-life.',
    promptModifiers: 'cyberpunk metropolis, neon magenta and cyan reflections on wet asphalt, holographic signage, atmospheric smog',
  },
  {
    id: 'futuristic-cities',
    name: 'Futuristic cities',
    category: 'SCI-FI',
    description: 'Sleek solarpunk or hyper-modernist mega-structures and skyways.',
    promptModifiers: 'futuristic megacity, sleek architectural spires, elevated skyways, clean volumetric sunlight, advanced transit',
  },
  {
    id: 'space-exploration',
    name: 'Space exploration',
    category: 'SCI-FI',
    description: 'Orbital stations, nebulae, planetary horizons, and hard sci-fi detail.',
    promptModifiers: 'hard sci-fi space exploration, crisp spacecraft hull details, luminous nebula backdrop, realistic zero-gravity lighting',
  },
  {
    id: 'science-fiction',
    name: 'Science fiction',
    category: 'SCI-FI',
    description: 'Speculative technology, sleek laboratories, and alien worlds.',
    promptModifiers: 'cinematic science fiction, sleek futuristic technology, alien landscapes, crisp anamorphic sci-fi framing',
  },

  // GAMING
  {
    id: 'video-game-cinematics',
    name: 'Video game cinematics',
    category: 'GAMING',
    description: 'AAA pre-rendered trailer quality with dramatic particle effects.',
    promptModifiers: 'AAA video game cinematic trailer, Unreal Engine 5 path-traced lighting, dramatic hero framing, rich particle effects',
  },
  {
    id: 'open-world-game-aesthetic',
    name: 'Open-world game aesthetic',
    category: 'GAMING',
    description: 'Expansive vistas, dynamic weather, and third-person adventure framing.',
    promptModifiers: 'open-world action RPG aesthetic, expansive atmospheric horizon, dynamic volumetric weather, vibrant environmental storytelling',
  },
  {
    id: 'realistic-game-graphics',
    name: 'Realistic game graphics',
    category: 'GAMING',
    description: 'Real-time ray-traced reflections and physically based materials.',
    promptModifiers: 'next-gen realistic game graphics, real-time ray-traced reflections, PBR materials, 60fps smooth camera motion',
  },

  // DOCUMENTARY
  {
    id: 'nature-documentary',
    name: 'Nature documentary',
    category: 'DOCUMENTARY',
    description: 'Telephoto clarity, sweeping landscapes, and BBC Earth polish.',
    promptModifiers: 'prestige nature documentary, telephoto lens compression, crisp natural detail, serene sweeping landscape',
  },
  {
    id: 'wildlife',
    name: 'Wildlife',
    category: 'DOCUMENTARY',
    description: 'Intimate animal behavior captured with long-lens realism.',
    promptModifiers: 'wildlife documentary footage, 400mm telephoto lens, natural animal behavior, crisp fur and feather detail',
  },
  {
    id: 'historical-documentary',
    name: 'Historical documentary',
    category: 'DOCUMENTARY',
    description: 'Period-accurate reconstructions and archival film authenticity.',
    promptModifiers: 'historical documentary reconstruction, period-accurate wardrobe and architecture, authentic natural lighting',
  },
  {
    id: 'travel-documentary',
    name: 'Travel documentary',
    category: 'DOCUMENTARY',
    description: 'Vibrant cultural scenes, drone reveals, and golden-hour exploration.',
    promptModifiers: 'cinematic travel documentary, vibrant local culture, smooth gimbal and drone shots, warm natural color grade',
  },

  // SOCIAL MEDIA
  {
    id: 'instagram-reels',
    name: 'Instagram Reels',
    category: 'SOCIAL MEDIA',
    description: 'Punchy vertical framing, vibrant color, and immediate visual hook.',
    promptModifiers: 'modern Instagram Reels aesthetic, crisp vertical composition, vibrant punchy colors, dynamic visual hook',
  },
  {
    id: 'youtube-shorts',
    name: 'YouTube Shorts',
    category: 'SOCIAL MEDIA',
    description: 'High-retention pacing, sharp subject focus, and clean framing.',
    promptModifiers: 'engaging YouTube Shorts style, sharp center-framed subject, clean high-contrast lighting, energetic pacing',
  },
  {
    id: 'tiktok-videos',
    name: 'TikTok videos',
    category: 'SOCIAL MEDIA',
    description: 'Trendy, expressive, fast-cut vertical storytelling.',
    promptModifiers: 'dynamic TikTok video style, expressive close-up framing, trendy lighting, fast-paced visual energy',
  },

  // COMMERCIAL
  {
    id: 'product-advertisements',
    name: 'Product advertisements',
    category: 'COMMERCIAL',
    description: 'Studio macro shots, pristine reflections, and luxury product lighting.',
    promptModifiers: 'luxury commercial product shoot, studio macro lens, pristine specular highlights, smooth motorized slider motion',
  },
  {
    id: 'brand-promotions',
    name: 'Brand promotions',
    category: 'COMMERCIAL',
    description: 'Aspirational lifestyle framing with clean modern color grading.',
    promptModifiers: 'premium brand commercial, aspirational lifestyle cinematography, clean modern color palette, polished studio lighting',
  },
  {
    id: 'professional-marketing-videos',
    name: 'Professional marketing videos',
    category: 'COMMERCIAL',
    description: 'Corporate-grade clarity, crisp environments, and trustworthy tone.',
    promptModifiers: 'professional corporate marketing video, crisp architectural lighting, balanced composition, clean modern aesthetic',
  },

  // HORROR AND THRILLER
  {
    id: 'psychological-thriller',
    name: 'Psychological thriller',
    category: 'HORROR AND THRILLER',
    description: 'Claustrophobic framing, cold desaturated tones, and mounting unease.',
    promptModifiers: 'psychological thriller cinematography, cold desaturated color grade, unsettling slow push-in, tense shadows',
  },
  {
    id: 'dark-atmosphere',
    name: 'Dark atmosphere',
    category: 'HORROR AND THRILLER',
    description: 'Low-key lighting, dense fog, and ominous silhouettes.',
    promptModifiers: 'dark atmospheric mood, low-key lighting, dense creeping mist, ominous silhouettes, deep obsidian shadows',
  },
  {
    id: 'supernatural-horror',
    name: 'Supernatural horror',
    category: 'HORROR AND THRILLER',
    description: 'Flickering practical lights, eerie corridors, and chilling tension.',
    promptModifiers: 'supernatural horror film aesthetic, flickering tungsten light, eerie abandoned corridor, chilling atmospheric tension',
  },
];

export function buildStylePromptParts(styleIds: string[], customStyle?: string): {
  positive: string;
  negative: string;
} {
  const selected = VIDEO_STYLES.filter((s) => styleIds.includes(s.id));
  const positives = selected.map((s) => s.promptModifiers);
  const negatives = selected
    .map((s) => s.negativeModifiers)
    .filter((n): n is string => Boolean(n));

  if (customStyle && customStyle.trim()) {
    positives.push(customStyle.trim());
  }

  return {
    positive: positives.join(', '),
    negative: negatives.join(', '),
  };
}
