import test from 'node:test';
import assert from 'node:assert/strict';
import { VIDEO_STYLES, STYLE_CATEGORIES, buildStylePromptParts } from '../src/data/styles.js';
import { listModels } from '../src/adapters/video/registry.js';
import { enhancePrompt } from '../src/services/promptEnhancer.js';
import { planStory, computeSceneDurations } from '../src/services/storyPlanner.js';
import { checkFfmpegAvailable } from '../src/services/mediaProcessor.js';

test('Style library includes all 11 categories and supports style mixing', () => {
  assert.equal(STYLE_CATEGORIES.length, 11);
  assert.ok(VIDEO_STYLES.length >= 35);
  const mixed = buildStylePromptParts(['cyberpunk', 'film-noir'], 'rainy neon alleys');
  assert.ok(mixed.positive.includes('cyberpunk'));
  assert.ok(mixed.positive.includes('film noir'));
  assert.ok(mixed.positive.includes('rainy neon alleys'));
});

test('Model registry lists Wan 2.2, LTX-Video, HunyuanVideo, and External API', async () => {
  const models = await listModels();
  const ids = models.map((m) => m.id);
  assert.ok(ids.includes('wan-2.2'));
  assert.ok(ids.includes('ltx-video'));
  assert.ok(ids.includes('hunyuan-video'));
  assert.ok(ids.includes('external-provider'));
});

test('Prompt enhancer enriches short prompts', async () => {
  const res = await enhancePrompt({
    prompt: 'A car driving in a city.',
    styleIds: ['photorealistic'],
  });
  assert.ok(res.enhancedPrompt.length > 30);
  assert.ok(res.enhancedPrompt.toLowerCase().includes('car'));
});

test('Story planner splits 5-minute video into multi-scene plan', async () => {
  const durations = computeSceneDurations(300, 8);
  assert.equal(durations.reduce((a, b) => a + b, 0), 300);
  assert.ok(durations.every((d) => d <= 8));

  const plan = await planStory({
    prompt: 'An astronaut explores an ancient orbital station',
    targetDurationSeconds: 60,
    maxClipSeconds: 8,
  });
  assert.equal(plan.scenes.length, 8);
});

test('FFmpeg binary is available on host', async () => {
  const ok = await checkFfmpegAvailable();
  assert.equal(ok, true);
});
