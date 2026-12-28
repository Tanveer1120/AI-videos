import { config } from '../config.js';
import { buildStylePromptParts } from '../data/styles.js';
import { ScenePlanItem } from '../types/index.js';

export interface PlanStoryInput {
  prompt: string;
  targetDurationSeconds: number;
  maxClipSeconds: number;
  styleIds?: string[];
  customStyle?: string;
}

export interface PlanStoryResult {
  scenes: ScenePlanItem[];
  provider: 'openai' | 'gemini' | 'ollama' | 'structured-planner';
}

const CAMERA_PROGRESSION = [
  'wide establishing drone shot',
  'smooth tracking medium shot',
  'intimate close-up with shallow depth of field',
  'dynamic low-angle dolly-in',
  'sweeping orbital pan',
  'cinematic pull-back reveal',
];

const BEAT_PROGRESSION = [
  'Establishing the environment, atmosphere, and main subject in motion',
  'Advancing the action with clear subject movement and environmental interaction',
  'Focusing on expressive details, textures, and dramatic lighting',
  'Building visual momentum with dynamic framing and atmospheric depth',
  'Delivering a memorable, cohesive concluding visual beat',
];

async function planWithLlm(
  prompt: string,
  sceneDurations: number[],
  styleText: string
): Promise<{ scenes: ScenePlanItem[]; provider: 'openai' | 'gemini' | 'ollama' } | null> {
  const systemPrompt = `You are a film director breaking a story into ${sceneDurations.length} consecutive video scenes with strict visual and character continuity.
Return ONLY valid JSON: an array of ${sceneDurations.length} objects, each with:
- "title": short 2-5 word scene title
- "prompt": detailed 40-70 word visual prompt for that exact scene, preserving the same characters, wardrobe, and world
- "cameraDirection": camera movement/framing
- "continuityNotes": what visual elements carry over from the previous scene`;

  const userPrompt = `Story concept: ${prompt}
Visual style: ${styleText || 'cinematic'}
Scene durations (seconds): ${JSON.stringify(sceneDurations)}`;

  const parseJsonArray = (raw: string): ScenePlanItem[] | null => {
    try {
      const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned) as Array<Record<string, unknown>>;
      if (!Array.isArray(parsed) || parsed.length === 0) return null;
      return sceneDurations.map((dur, idx) => {
        const item = parsed[idx] || parsed[parsed.length - 1];
        return {
          index: idx,
          title: String(item.title || `Scene ${idx + 1}`),
          prompt: String(item.prompt || prompt),
          durationSeconds: dur,
          cameraDirection: String(item.cameraDirection || CAMERA_PROGRESSION[idx % CAMERA_PROGRESSION.length]),
          continuityNotes: String(item.continuityNotes || 'Maintain consistent subject, lighting, and palette.'),
        };
      });
    } catch {
      return null;
    }
  };

  if (config.llm.openaiApiKey) {
    try {
      const res = await fetch(config.llm.openaiBaseUrl.replace(/\/+$/, '') + '/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.llm.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: config.llm.openaiModel,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.7,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const scenes = parseJsonArray(data.choices?.[0]?.message?.content || '');
        if (scenes) return { scenes, provider: 'openai' };
      }
    } catch {
      // fall through
    }
  }

  if (config.llm.geminiApiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        config.llm.geminiModel
      )}:generateContent?key=${encodeURIComponent(config.llm.geminiApiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const scenes = parseJsonArray(data.candidates?.[0]?.content?.parts?.[0]?.text || '');
        if (scenes) return { scenes, provider: 'gemini' };
      }
    } catch {
      // fall through
    }
  }

  if (config.llm.ollamaUrl) {
    try {
      const res = await fetch(config.llm.ollamaUrl.replace(/\/+$/, '') + '/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: config.llm.ollamaModel,
          stream: false,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { message?: { content?: string } };
        const scenes = parseJsonArray(data.message?.content || '');
        if (scenes) return { scenes, provider: 'ollama' };
      }
    } catch {
      // fall through
    }
  }

  return null;
}

export function computeSceneDurations(targetSeconds: number, maxClipSeconds: number): number[] {
  const safeMax = Math.max(4, maxClipSeconds);
  if (targetSeconds <= safeMax) return [targetSeconds];
  const count = Math.ceil(targetSeconds / safeMax);
  const base = Math.floor(targetSeconds / count);
  const remainder = targetSeconds % count;
  return Array.from({ length: count }, (_, i) => (i < remainder ? base + 1 : base));
}

export async function planStory(input: PlanStoryInput): Promise<PlanStoryResult> {
  const durations = computeSceneDurations(input.targetDurationSeconds, input.maxClipSeconds);
  const styleParts = buildStylePromptParts(input.styleIds || [], input.customStyle);

  if (durations.length === 1) {
    return {
      provider: 'structured-planner',
      scenes: [
        {
          index: 0,
          title: 'Main Scene',
          prompt: styleParts.positive
            ? `${input.prompt.trim()}, ${styleParts.positive}`
            : input.prompt.trim(),
          negativePrompt: styleParts.negative,
          durationSeconds: durations[0],
          cameraDirection: 'cinematic framing',
          continuityNotes: 'Single continuous clip.',
        },
      ],
    };
  }

  const llmPlan = await planWithLlm(input.prompt.trim(), durations, styleParts.positive);
  if (llmPlan) {
    return llmPlan;
  }

  const scenes: ScenePlanItem[] = durations.map((dur, idx) => {
    const cam = CAMERA_PROGRESSION[idx % CAMERA_PROGRESSION.length];
    const beat =
      idx === 0
        ? BEAT_PROGRESSION[0]
        : idx === durations.length - 1
          ? BEAT_PROGRESSION[BEAT_PROGRESSION.length - 1]
          : BEAT_PROGRESSION[1 + ((idx - 1) % (BEAT_PROGRESSION.length - 2))];

    const styleSuffix = styleParts.positive ? `, ${styleParts.positive}` : '';
    return {
      index: idx,
      title: `Scene ${idx + 1} — ${idx === 0 ? 'Opening' : idx === durations.length - 1 ? 'Finale' : 'Sequence'}`,
      prompt: `${input.prompt.trim()}. Scene ${idx + 1} of ${durations.length}: ${beat}, ${cam}${styleSuffix}.`,
      negativePrompt: styleParts.negative,
      durationSeconds: dur,
      cameraDirection: cam,
      continuityNotes:
        idx === 0
          ? 'Establish primary subject appearance, lighting, and color palette.'
          : `Continue directly from Scene ${idx} maintaining identical character appearance, environment, and lighting.`,
    };
  });

  return { scenes, provider: 'structured-planner' };
}
