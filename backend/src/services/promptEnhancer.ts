import { config } from '../config.js';
import { buildStylePromptParts } from '../data/styles.js';
import { GenerationSettings } from '../types/index.js';

export interface EnhancePromptInput {
  prompt: string;
  styleIds?: string[];
  customStyle?: string;
  settings?: Partial<GenerationSettings>;
}

export interface EnhancePromptResult {
  enhancedPrompt: string;
  provider: 'openai' | 'gemini' | 'ollama' | 'cinematic-rules';
}

const SYSTEM_INSTRUCTION = `You are an expert AI cinematography director and video prompt engineer.
Rewrite the user's video prompt into a vivid, cohesive single-paragraph visual prompt suitable for modern AI video diffusion models (Wan 2.2, LTX-Video, HunyuanVideo).
Include:
- Concrete subject & environment details
- Subject motion and physics
- Camera movement, framing, and lens optics
- Lighting, atmosphere, and color palette
- Requested visual style
Keep it concise (50-110 words), descriptive, and free of meta-commentary or markdown.`;

async function callLlm(userContent: string): Promise<{ text: string; provider: 'openai' | 'gemini' | 'ollama' } | null> {
  // 1. OpenAI-compatible
  if (config.llm.openaiApiKey) {
    try {
      const url = config.llm.openaiBaseUrl.replace(/\/+$/, '') + '/chat/completions';
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.llm.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: config.llm.openaiModel,
          messages: [
            { role: 'system', content: SYSTEM_INSTRUCTION },
            { role: 'user', content: userContent },
          ],
          temperature: 0.7,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content?.trim();
        if (text) return { text, provider: 'openai' };
      }
    } catch {
      // Fall through to next provider
    }
  }

  // 2. Gemini API
  if (config.llm.geminiApiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        config.llm.geminiModel
      )}:generateContent?key=${encodeURIComponent(config.llm.geminiApiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${SYSTEM_INSTRUCTION}\n\nUser request:\n${userContent}` }] }],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (text) return { text, provider: 'gemini' };
      }
    } catch {
      // Fall through
    }
  }

  // 3. Local Ollama
  if (config.llm.ollamaUrl) {
    try {
      const url = config.llm.ollamaUrl.replace(/\/+$/, '') + '/api/chat';
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: config.llm.ollamaModel,
          stream: false,
          messages: [
            { role: 'system', content: SYSTEM_INSTRUCTION },
            { role: 'user', content: userContent },
          ],
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { message?: { content?: string } };
        const text = data.message?.content?.trim();
        if (text) return { text, provider: 'ollama' };
      }
    } catch {
      // Fall through
    }
  }

  return null;
}

export async function enhancePrompt(input: EnhancePromptInput): Promise<EnhancePromptResult> {
  const base = input.prompt.trim();
  const styleParts = buildStylePromptParts(input.styleIds || [], input.customStyle);
  const cameraMove = input.settings?.cameraMovement || 'smooth tracking camera';
  const cameraAngle = input.settings?.cameraAngle || 'eye-level cinematic framing';
  const lighting = input.settings?.lighting || 'atmospheric directional lighting';

  const llmPayload = [
    `Prompt: ${base}`,
    styleParts.positive ? `Visual style: ${styleParts.positive}` : '',
    `Camera movement: ${cameraMove}`,
    `Camera angle: ${cameraAngle}`,
    `Lighting: ${lighting}`,
  ]
    .filter(Boolean)
    .join('\n');

  const llmResult = await callLlm(llmPayload);
  if (llmResult) {
    return {
      enhancedPrompt: llmResult.text,
      provider: llmResult.provider,
    };
  }

  // Deterministic cinematic rule-based enhancement when no LLM key is configured
  const segments = [
    base.replace(/\.+$/, ''),
    styleParts.positive || 'cinematic high-detail visual composition',
    `${cameraMove} from a ${cameraAngle}`,
    `${lighting} with realistic reflections, subtle motion blur, and rich environmental depth`,
  ];

  return {
    enhancedPrompt: `${segments.join(', ')}.`,
    provider: 'cinematic-rules',
  };
}
