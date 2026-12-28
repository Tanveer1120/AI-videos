import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { SubtitleItem } from '../types/index.js';

export interface AudioCapabilities {
  musicGenerationAvailable: boolean;
  ttsGenerationAvailable: boolean;
  uploadSupported: boolean;
  voices: Array<{ id: string; name: string; style: string }>;
}

export function getAudioCapabilities(): AudioCapabilities {
  return {
    musicGenerationAvailable: Boolean(config.audio.musicApiUrl),
    ttsGenerationAvailable: Boolean(config.audio.ttsApiUrl),
    uploadSupported: true,
    voices: [
      { id: 'narrator-warm', name: 'Warm Narrator', style: 'Documentary / Story' },
      { id: 'cinematic-deep', name: 'Cinematic Trailer', style: 'Dramatic / Deep' },
      { id: 'modern-clear', name: 'Modern Clear', style: 'Commercial / Explainer' },
      { id: 'calm-ambient', name: 'Calm Ambient', style: 'Meditative / Soft' },
    ],
  };
}

export async function generateBackgroundMusic(
  prompt: string,
  durationSeconds: number,
  outputPath: string
): Promise<string> {
  if (!config.audio.musicApiUrl) {
    throw new Error(
      'AI music generation service is not configured (AUDIO_MUSIC_API_URL is empty). You can upload your own MP3/WAV audio track instead.'
    );
  }
  const res = await fetch(config.audio.musicApiUrl.replace(/\/+$/, '') + '/generate-music', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, duration_seconds: durationSeconds }),
  });
  if (!res.ok) {
    throw new Error(`Music generation failed (${res.status}): ${await res.text()}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(outputPath, buf);
  return outputPath;
}

export async function generateVoiceover(
  text: string,
  voiceId: string,
  outputPath: string
): Promise<string> {
  if (!config.audio.ttsApiUrl) {
    throw new Error(
      'AI voiceover service is not configured (AUDIO_TTS_API_URL is empty). You can upload your own voiceover audio file instead.'
    );
  }
  const res = await fetch(config.audio.ttsApiUrl.replace(/\/+$/, '') + '/generate-tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice_id: voiceId }),
  });
  if (!res.ok) {
    throw new Error(`Voiceover generation failed (${res.status}): ${await res.text()}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  await fs.writeFile(outputPath, buf);
  return outputPath;
}

function formatSrtTime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.round((seconds - Math.floor(seconds)) * 1000);
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${pad(hrs)}:${pad(mins)}:${pad(secs)},${pad(ms, 3)}`;
}

export async function writeSrtFile(subtitles: SubtitleItem[], srtPath: string): Promise<string> {
  const lines = subtitles.map(
    (s, idx) =>
      `${idx + 1}\n${formatSrtTime(s.startSeconds)} --> ${formatSrtTime(s.endSeconds)}\n${s.text.trim()}\n`
  );
  await fs.mkdir(path.dirname(srtPath), { recursive: true });
  await fs.writeFile(srtPath, lines.join('\n'), 'utf8');
  return srtPath;
}
