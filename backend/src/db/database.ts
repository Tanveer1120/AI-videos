import { DatabaseSync } from 'node:sqlite';
import { config, ensureStorageDirs } from '../config.js';
import {
  ProjectRecord,
  SceneRecord,
  GenerationSettings,
  SubtitleItem,
  JobStatus,
  GenerationMode,
} from '../types/index.js';

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  ensureStorageDirs();
  dbInstance = new DatabaseSync(config.storage.dbPath);
  dbInstance.exec('PRAGMA journal_mode = WAL;');
  dbInstance.exec('PRAGMA foreign_keys = ON;');

  dbInstance.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      mode TEXT NOT NULL,
      model_id TEXT NOT NULL,
      prompt TEXT NOT NULL,
      enhanced_prompt TEXT NOT NULL,
      negative_prompt TEXT NOT NULL DEFAULT '',
      style_ids_json TEXT NOT NULL DEFAULT '[]',
      custom_style TEXT NOT NULL DEFAULT '',
      target_duration_seconds INTEGER NOT NULL,
      settings_json TEXT NOT NULL,
      status TEXT NOT NULL,
      progress INTEGER NOT NULL DEFAULT 0,
      output_video_path TEXT,
      output_video_url TEXT,
      thumbnail_url TEXT,
      audio_path TEXT,
      audio_url TEXT,
      subtitles_json TEXT NOT NULL DEFAULT '[]',
      error_message TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS scenes (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      scene_index INTEGER NOT NULL,
      title TEXT NOT NULL,
      prompt TEXT NOT NULL,
      negative_prompt TEXT NOT NULL DEFAULT '',
      duration_seconds INTEGER NOT NULL,
      trim_start REAL NOT NULL DEFAULT 0,
      trim_end REAL,
      status TEXT NOT NULL,
      progress INTEGER NOT NULL DEFAULT 0,
      clip_path TEXT,
      clip_url TEXT,
      thumbnail_url TEXT,
      reference_image_path TEXT,
      error_message TEXT,
      seed INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_scenes_project_id ON scenes(project_id, scene_index);
    CREATE INDEX IF NOT EXISTS idx_projects_created_at ON projects(created_at DESC);
  `);

  return dbInstance;
}

function mapSceneRow(row: Record<string, unknown>): SceneRecord {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    sceneIndex: Number(row.scene_index),
    title: String(row.title),
    prompt: String(row.prompt),
    negativePrompt: String(row.negative_prompt ?? ''),
    durationSeconds: Number(row.duration_seconds),
    trimStart: Number(row.trim_start ?? 0),
    trimEnd: row.trim_end !== null && row.trim_end !== undefined ? Number(row.trim_end) : null,
    status: String(row.status) as JobStatus,
    progress: Number(row.progress ?? 0),
    clipPath: row.clip_path ? String(row.clip_path) : null,
    clipUrl: row.clip_url ? String(row.clip_url) : null,
    thumbnailUrl: row.thumbnail_url ? String(row.thumbnail_url) : null,
    referenceImagePath: row.reference_image_path ? String(row.reference_image_path) : null,
    errorMessage: row.error_message ? String(row.error_message) : null,
    seed: row.seed !== null && row.seed !== undefined ? Number(row.seed) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapProjectRow(row: Record<string, unknown>): ProjectRecord {
  return {
    id: String(row.id),
    title: String(row.title),
    mode: String(row.mode) as GenerationMode,
    modelId: String(row.model_id),
    prompt: String(row.prompt),
    enhancedPrompt: String(row.enhanced_prompt),
    negativePrompt: String(row.negative_prompt ?? ''),
    styleIds: JSON.parse(String(row.style_ids_json || '[]')) as string[],
    customStyle: String(row.custom_style ?? ''),
    targetDurationSeconds: Number(row.target_duration_seconds),
    settings: JSON.parse(String(row.settings_json)) as GenerationSettings,
    status: String(row.status) as JobStatus,
    progress: Number(row.progress ?? 0),
    outputVideoPath: row.output_video_path ? String(row.output_video_path) : null,
    outputVideoUrl: row.output_video_url ? String(row.output_video_url) : null,
    thumbnailUrl: row.thumbnail_url ? String(row.thumbnail_url) : null,
    audioPath: row.audio_path ? String(row.audio_path) : null,
    audioUrl: row.audio_url ? String(row.audio_url) : null,
    subtitles: JSON.parse(String(row.subtitles_json || '[]')) as SubtitleItem[],
    errorMessage: row.error_message ? String(row.error_message) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function createProject(project: ProjectRecord, scenes: SceneRecord[]): void {
  const db = getDb();
  const insertProject = db.prepare(`
    INSERT INTO projects (
      id, title, mode, model_id, prompt, enhanced_prompt, negative_prompt,
      style_ids_json, custom_style, target_duration_seconds, settings_json,
      status, progress, output_video_path, output_video_url, thumbnail_url,
      audio_path, audio_url, subtitles_json, error_message, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertProject.run(
    project.id,
    project.title,
    project.mode,
    project.modelId,
    project.prompt,
    project.enhancedPrompt,
    project.negativePrompt,
    JSON.stringify(project.styleIds),
    project.customStyle,
    project.targetDurationSeconds,
    JSON.stringify(project.settings),
    project.status,
    project.progress,
    project.outputVideoPath,
    project.outputVideoUrl,
    project.thumbnailUrl,
    project.audioPath,
    project.audioUrl,
    JSON.stringify(project.subtitles),
    project.errorMessage,
    project.createdAt,
    project.updatedAt
  );

  const insertScene = db.prepare(`
    INSERT INTO scenes (
      id, project_id, scene_index, title, prompt, negative_prompt,
      duration_seconds, trim_start, trim_end, status, progress,
      clip_path, clip_url, thumbnail_url, reference_image_path,
      error_message, seed, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const scene of scenes) {
    insertScene.run(
      scene.id,
      scene.projectId,
      scene.sceneIndex,
      scene.title,
      scene.prompt,
      scene.negativePrompt,
      scene.durationSeconds,
      scene.trimStart,
      scene.trimEnd,
      scene.status,
      scene.progress,
      scene.clipPath,
      scene.clipUrl,
      scene.thumbnailUrl,
      scene.referenceImagePath,
      scene.errorMessage,
      scene.seed,
      scene.createdAt,
      scene.updatedAt
    );
  }
}

export function getProjectById(id: string): ProjectRecord | null {
  const db = getDb();
  const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) return null;
  const project = mapProjectRow(row);
  const sceneRows = db
    .prepare('SELECT * FROM scenes WHERE project_id = ? ORDER BY scene_index ASC')
    .all(id) as Record<string, unknown>[];
  project.scenes = sceneRows.map(mapSceneRow);
  return project;
}

export function listProjects(): ProjectRecord[] {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM projects ORDER BY created_at DESC').all() as Record<string, unknown>[];
  return rows.map((row) => {
    const p = mapProjectRow(row);
    const sceneRows = db
      .prepare('SELECT * FROM scenes WHERE project_id = ? ORDER BY scene_index ASC')
      .all(p.id) as Record<string, unknown>[];
    p.scenes = sceneRows.map(mapSceneRow);
    return p;
  });
}

export function updateProjectFields(
  id: string,
  fields: Partial<{
    title: string;
    status: JobStatus;
    progress: number;
    outputVideoPath: string | null;
    outputVideoUrl: string | null;
    thumbnailUrl: string | null;
    audioPath: string | null;
    audioUrl: string | null;
    subtitles: SubtitleItem[];
    errorMessage: string | null;
  }>
): void {
  const db = getDb();
  const sets: string[] = [];
  const values: (string | number | null)[] = [];

  if (fields.title !== undefined) { sets.push('title = ?'); values.push(fields.title); }
  if (fields.status !== undefined) { sets.push('status = ?'); values.push(fields.status); }
  if (fields.progress !== undefined) { sets.push('progress = ?'); values.push(fields.progress); }
  if (fields.outputVideoPath !== undefined) { sets.push('output_video_path = ?'); values.push(fields.outputVideoPath); }
  if (fields.outputVideoUrl !== undefined) { sets.push('output_video_url = ?'); values.push(fields.outputVideoUrl); }
  if (fields.thumbnailUrl !== undefined) { sets.push('thumbnail_url = ?'); values.push(fields.thumbnailUrl); }
  if (fields.audioPath !== undefined) { sets.push('audio_path = ?'); values.push(fields.audioPath); }
  if (fields.audioUrl !== undefined) { sets.push('audio_url = ?'); values.push(fields.audioUrl); }
  if (fields.subtitles !== undefined) { sets.push('subtitles_json = ?'); values.push(JSON.stringify(fields.subtitles)); }
  if (fields.errorMessage !== undefined) { sets.push('error_message = ?'); values.push(fields.errorMessage); }

  if (sets.length === 0) return;
  sets.push('updated_at = ?');
  values.push(new Date().toISOString());
  values.push(id);

  db.prepare(`UPDATE projects SET ${sets.join(', ')} WHERE id = ?`).run(...values);
}

export function updateSceneFields(
  sceneId: string,
  fields: Partial<{
    sceneIndex: number;
    title: string;
    prompt: string;
    durationSeconds: number;
    trimStart: number;
    trimEnd: number | null;
    status: JobStatus;
    progress: number;
    clipPath: string | null;
    clipUrl: string | null;
    thumbnailUrl: string | null;
    referenceImagePath: string | null;
    errorMessage: string | null;
  }>
): void {
  const db = getDb();
  const sets: string[] = [];
  const values: (string | number | null)[] = [];

  if (fields.sceneIndex !== undefined) { sets.push('scene_index = ?'); values.push(fields.sceneIndex); }
  if (fields.title !== undefined) { sets.push('title = ?'); values.push(fields.title); }
  if (fields.prompt !== undefined) { sets.push('prompt = ?'); values.push(fields.prompt); }
  if (fields.durationSeconds !== undefined) { sets.push('duration_seconds = ?'); values.push(fields.durationSeconds); }
  if (fields.trimStart !== undefined) { sets.push('trim_start = ?'); values.push(fields.trimStart); }
  if (fields.trimEnd !== undefined) { sets.push('trim_end = ?'); values.push(fields.trimEnd); }
  if (fields.status !== undefined) { sets.push('status = ?'); values.push(fields.status); }
  if (fields.progress !== undefined) { sets.push('progress = ?'); values.push(fields.progress); }
  if (fields.clipPath !== undefined) { sets.push('clip_path = ?'); values.push(fields.clipPath); }
  if (fields.clipUrl !== undefined) { sets.push('clip_url = ?'); values.push(fields.clipUrl); }
  if (fields.thumbnailUrl !== undefined) { sets.push('thumbnail_url = ?'); values.push(fields.thumbnailUrl); }
  if (fields.referenceImagePath !== undefined) { sets.push('reference_image_path = ?'); values.push(fields.referenceImagePath); }
  if (fields.errorMessage !== undefined) { sets.push('error_message = ?'); values.push(fields.errorMessage); }

  if (sets.length === 0) return;
  sets.push('updated_at = ?');
  values.push(new Date().toISOString());
  values.push(sceneId);

  db.prepare(`UPDATE scenes SET ${sets.join(', ')} WHERE id = ?`).run(...values);
}

export function deleteSceneById(sceneId: string): void {
  const db = getDb();
  db.prepare('DELETE FROM scenes WHERE id = ?').run(sceneId);
}

export function deleteProjectById(id: string): void {
  const db = getDb();
  db.prepare('DELETE FROM projects WHERE id = ?').run(id);
}
