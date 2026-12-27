import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ContentPack, RosterConfig, SoulburnLogEntry, SoulburnMediaType, SoulburnQuestionContent, SoulburnTier } from '../../shared/types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Locate server/data regardless of whether running via tsx (server/src) or compiled (server/dist/server/src)
function resolveDataDir(): string {
  const candidates = [
    path.resolve(__dirname, '../data'),
    path.resolve(__dirname, '../../../data'),
    path.resolve(process.cwd(), 'server/data'),
    path.resolve(process.cwd(), 'data'),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'content.json'))) {
      return dir;
    }
  }
  return path.resolve(process.cwd(), 'server/data');
}

function resolveRound8Path(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'data/round8_soulburn.json'),
    path.resolve(__dirname, '../../data/round8_soulburn.json'),
    path.resolve(__dirname, '../../../../data/round8_soulburn.json'),
    path.resolve(__dirname, '../data/round8_soulburn.json'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

export const DATA_DIR = resolveDataDir();
export const CONTENT_PATH = path.join(DATA_DIR, 'content.json');
export const ROSTER_PATH = path.join(DATA_DIR, 'roster.json');
export const SNAPSHOT_PATH = path.join(DATA_DIR, 'state-snapshot.json');
export const ROUND8_LOG_PATH = path.join(DATA_DIR, 'round8-log.json');

export function loadRoster(): RosterConfig | null {
  try {
    if (!fs.existsSync(ROSTER_PATH)) return null;
    const raw = fs.readFileSync(ROSTER_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as RosterConfig;
    if (!parsed || !Array.isArray(parsed.pairs)) return null;
    return parsed;
  } catch (err) {
    console.warn('[persistence] Failed to load roster.json:', err);
    return null;
  }
}

interface RawRound8Question {
  id: string;
  tier: number;
  timer_sec?: number;
  category?: string;
  media_type?: SoulburnMediaType;
  media_file?: string;
  reveal_file?: string;
  reveal_focus?: { xPct: number; yPct: number; zoom: number };
  question: string;
  answer: string;
  accepted_answers?: string[];
  host_note?: string;
  needs_host_review?: boolean;
  generated_by?: string;
}

export function getRound8MtimeMs(): number {
  const filePath = resolveRound8Path();
  if (!filePath) return 0;
  try {
    return fs.statSync(filePath).mtimeMs;
  } catch {
    return 0;
  }
}

export function getMediaFileMtimeMs(mediaFile?: string): number {
  if (!mediaFile) return 0;
  const clean = mediaFile.trim().replace(/^\/+/, '');
  if (!clean || clean.startsWith('http://') || clean.startsWith('https://')) return 0;
  const candidates = [
    path.resolve(process.cwd(), clean),
    path.resolve(process.cwd(), 'server', clean),
    path.resolve(__dirname, '../../', clean),
    path.resolve(__dirname, '../../../../', clean),
    path.resolve(__dirname, '../', clean),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) return Math.floor(fs.statSync(p).mtimeMs);
    } catch {
      // ignore
    }
  }
  return 0;
}

export function loadRound8SoulburnQuestions(): SoulburnQuestionContent[] | null {
  const filePath = resolveRound8Path();
  if (!filePath) return null;
  try {
    const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as { questions?: RawRound8Question[] } | RawRound8Question[];
    const list = Array.isArray(raw) ? raw : raw?.questions;
    if (!Array.isArray(list) || list.length === 0) return null;
    return list.map((q) => {
      const tier = (q.tier === 200 || q.tier === 400 || q.tier === 600 ? q.tier : 400) as SoulburnTier;
      const defaultTimer = tier === 200 ? 12 : tier === 400 ? 15 : 18;
      return {
        id: q.id,
        tier,
        prompt: q.question,
        answer: q.answer,
        acceptedAnswers: Array.isArray(q.accepted_answers) && q.accepted_answers.length > 0 ? q.accepted_answers : [q.answer],
        hint: q.category,
        timeLimitSec: q.timer_sec ?? defaultTimer,
        category: q.category,
        mediaType: q.media_type ?? 'none',
        mediaFile: q.media_file ?? '',
        revealFile: q.reveal_file ?? '',
        revealFocus: q.reveal_focus,
        hostNote: q.host_note ?? '',
        needsHostReview: Boolean(q.needs_host_review),
        generatedBy: q.generated_by,
      };
    });
  } catch (err) {
    console.warn('[persistence] Failed to load data/round8_soulburn.json:', err);
    return null;
  }
}

export function appendRound8Log(entry: SoulburnLogEntry): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    let existing: SoulburnLogEntry[] = [];
    if (fs.existsSync(ROUND8_LOG_PATH)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(ROUND8_LOG_PATH, 'utf-8'));
        if (Array.isArray(parsed)) existing = parsed;
      } catch {
        existing = [];
      }
    }
    existing.push(entry);
    fs.writeFileSync(ROUND8_LOG_PATH, JSON.stringify(existing, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[persistence] Failed to append Round 8 log:', err);
  }
}

export function loadContent(): ContentPack {
  const raw = fs.readFileSync(CONTENT_PATH, 'utf-8');
  const parsed = JSON.parse(raw) as ContentPack;
  if (!parsed || !parsed.meta || !Array.isArray(parsed.quizQuestions)) {
    throw new Error('Invalid content.json structure: missing meta or quizQuestions');
  }
  const round8Questions = loadRound8SoulburnQuestions();
  if (round8Questions && round8Questions.length > 0) {
    parsed.soulburnFinale = {
      questionsPerPair: parsed.soulburnFinale?.questionsPerPair ?? 3,
      tierTimeLimitSec: { 200: 12, 400: 15, 600: 18 },
      questions: round8Questions,
    };
  }
  return parsed;
}

export function saveSnapshot(snapshot: unknown): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${SNAPSHOT_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(snapshot, null, 2), 'utf-8');
    fs.renameSync(tmpPath, SNAPSHOT_PATH);
  } catch (err) {
    console.error('[persistence] Failed to save snapshot:', err);
  }
}

export function loadSnapshot<T>(): T | null {
  try {
    if (!fs.existsSync(SNAPSHOT_PATH)) return null;
    const raw = fs.readFileSync(SNAPSHOT_PATH, 'utf-8');
    return JSON.parse(raw) as T;
  } catch (err) {
    console.warn('[persistence] Could not load snapshot, starting fresh:', err);
    return null;
  }
}

export function clearSnapshot(): void {
  try {
    if (fs.existsSync(SNAPSHOT_PATH)) {
      fs.unlinkSync(SNAPSHOT_PATH);
    }
  } catch (err) {
    console.warn('[persistence] Could not clear snapshot:', err);
  }
}
