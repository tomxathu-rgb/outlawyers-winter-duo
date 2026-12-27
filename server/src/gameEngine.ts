import crypto from 'node:crypto';
import type {
  AckResult,
  ActiveBomb,
  AllChatMessage,
  AudiencePrediction,
  AwardItem,
  BombPassEvent,
  BombPassRuntimeState,
  BombPassWaveEvent,
  ChatMessage,
  ClientGameState,
  ContentPack,
  FactionId,
  GlassBridgeRuntimeState,
  GreedFeastChoice,
  GreedFeastConfigContent,
  GreedFeastPairResult,
  GreedFeastRoundResult,
  GreedFeastRuntimeState,
  GuildCrestId,
  HeroAvatarId,
  ObstacleRuntimeState,
  Pair,
  Player,
  QuizPairResult,
  QuizRuntimeState,
  Role,
  RoundType,
  SanitizedObstacleRow,
  SanitizedObstacleState,
  SanitizedSoulburnQuestion,
  SoulburnConfigContent,
  SoulburnLogEntry,
  SoulburnRuntimeState,
  SoulburnTier,
  SpectatorCheer,
  SplitStealChoice,
  SplitStealOutcome,
  SplitStealRuntimeState,
  SummonRevealPayload,
  SurvivalCircleRuntimeState,
  TerritoryFeedEvent,
  TerritoryPlayerProgress,
  TerritoryRuntimeState,
  TerritorySpecial,
  TerritoryTile,
  ToastNotification,
  VideoRushRuntimeState,
} from '../../shared/types.js';
import { getHeroPalette, HERO_AVATARS, PAIR_EMBLEMS } from '../../shared/types.js';
import {
  KRILLION_TOPICS,
  getKrillionTopicByIndex,
  matchKrillionAnswer,
  normalizeKrillionText,
} from '../../shared/krillionData.js';
import { appendRound8Log, clearSnapshot, getMediaFileMtimeMs, getRound8MtimeMs, loadContent, loadRoster, loadRound8SoulburnQuestions, loadSnapshot, saveSnapshot } from './persistence.js';
import { postDiscordWebhook } from './discordWebhook.js';

function genId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
}

export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function isAnswerMatch(userText: string, accepted: string[], canonical?: string): boolean {
  const normUser = normalizeText(userText);
  if (!normUser) return false;
  const compactUser = normUser.replace(/\s+/g, '');
  const list = canonical ? [canonical, ...accepted] : accepted;
  return list.some((a) => {
    const normA = normalizeText(a);
    if (!normA) return false;
    return normUser === normA || compactUser === normA.replace(/\s+/g, '');
  });
}

function maskKeyword(keyword: string): string {
  return keyword
    .split('')
    .map((ch) => (ch === ' ' ? '  ' : '_'))
    .join(' ');
}

function letterPattern(word: string): string {
  return word
    .split('')
    .map((ch) => (ch === ' ' ? ' ' : '_'))
    .join('');
}

function createTerritoryGrid(cols: number, rows: number): TerritoryTile[] {
  const tiles: TerritoryTile[] = [];
  const midY = Math.floor((rows - 1) / 2);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const index = y * cols + x;
      let special: TerritorySpecial = 'NORMAL';
      let ownerFaction: FactionId | null = null;

      // Exactly 1 Fortress per side (starting stronghold for each faction)
      if (x === 0 && y === midY) {
        special = 'FORTRESS';
        ownerFaction = 'covenant';
      } else if (x === cols - 1 && y === midY) {
        special = 'FORTRESS';
        ownerFaction = 'moonlight';
      } else if (
        // Symmetric Shrines near corners & mid-flanks
        ((x === 1 || x === cols - 2) && (y === 0 || y === rows - 1)) ||
        ((x === 3 || x === cols - 4) && (y === 1 || y === rows - 2) && cols >= 10)
      ) {
        special = 'SHRINE';
      } else if (
        // Festive Pines distributed across battlefield
        ((x === 2 || x === cols - 3) && (y === 2 || y === rows - 3)) ||
        ((x === 4 || x === cols - 5) && (y === 0 || y === rows - 1) && cols >= 12)
      ) {
        special = 'PINE';
      }

      tiles.push({ index, x, y, special, ownerFaction, paintedByPairId: null });
    }
  }
  return tiles;
}

/** V3: mỗi ô tô đúng = +25 SS */
const TERRITORY_TILE_SCORE = 25;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function randomSpawn(): { x: number; y: number } {
  // Gather warmly around the central Christmas Plaza tree (leaving center emblem clear)
  const angle = Math.random() * Math.PI * 2;
  const radiusX = 16 + Math.random() * 26;
  const radiusY = 16 + Math.random() * 26;
  return {
    x: clamp(50 + Math.cos(angle) * radiusX, 8, 92),
    y: clamp(52 + Math.sin(angle) * radiusY, 14, 88),
  };
}

function quadrantCenter(optionIndex: number): { x: number; y: number } {
  const jitterX = (Math.random() - 0.5) * 28;
  const jitterY = (Math.random() - 0.5) * 22;
  if (optionIndex === 0) return { x: clamp(25 + jitterX, 7, 45), y: clamp(27 + jitterY, 12, 44) };
  if (optionIndex === 1) return { x: clamp(75 + jitterX, 55, 93), y: clamp(27 + jitterY, 12, 44) };
  if (optionIndex === 2) return { x: clamp(25 + jitterX, 7, 45), y: clamp(73 + jitterY, 56, 88) };
  return { x: clamp(75 + jitterX, 55, 93), y: clamp(73 + jitterY, 56, 88) };
}

function pointToQuadrant(x: number, y: number): number {
  if (y < 50) return x < 50 ? 0 : 1;
  return x < 50 ? 2 : 3;
}

export interface PersistedState {
  schemaVersion: number;
  roomCode: string;
  hostPin: string;
  webhookUrl: string;
  round: RoundType;
  players: Record<string, Player>;
  pairs: Record<string, Pair>;
  pairChat: Record<string, ChatMessage[]>;
  quiz: QuizRuntimeState;
  obstacle: ObstacleRuntimeState;
  territory: TerritoryRuntimeState;
  videoRush: VideoRushRuntimeState;
  bombPass: BombPassRuntimeState;
  greedFeast: GreedFeastRuntimeState;
  glassBridge: GlassBridgeRuntimeState;
  survivalCircle?: SurvivalCircleRuntimeState;
  soulburnFinale?: SoulburnRuntimeState;
  splitSteal: SplitStealRuntimeState;
  lastSummon: SummonRevealPayload | null;
}

const SCHEMA_VERSION = 8;

const DEFAULT_GREED_FEAST_CONFIG: GreedFeastConfigContent = {
  totalRounds: 4,
  discussDurationSec: 75,
  lockDurationSec: 15,
  revealDurationSec: 18,
  rounds: [
    { pot: 1200, safeReward: 150, grinchReward: 350, label: 'Hiệp 1' },
    { pot: 1200, safeReward: 150, grinchReward: 350, label: 'Hiệp 2' },
    { pot: 1200, safeReward: 150, grinchReward: 350, label: 'Hiệp 3' },
    { pot: 1800, safeReward: 200, grinchReward: 500, label: 'Đêm Tiệc Cuối' },
  ],
};

const BOMB_TOTAL_WAVES = 5;
const BOMB_MAX_HOLD_SEC = 10;
const BOMB_HYPER_MAX_HOLD_SEC = 8;

function buildBombWaveEvent(waveNumber: number, pairCount: number, prevType?: string | null): BombPassWaveEvent {
  const maxBombs = Math.max(1, pairCount - 1);
  const stdBombs = Math.min(5, maxBombs);
  const stormBombs = Math.min(10, maxBombs);
  if (waveNumber <= 1) {
    return {
      type: 'CLASSIC',
      title: `ĐỢT 1: TIÊU CHUẨN (${stdBombs} BOM)`,
      subtitle: `${stdBombs} quả bom khởi động — Cầm bom quá ${BOMB_MAX_HOLD_SEC}s sẽ nổ ngay! Giải chốt 2/2 rồi ném đi!`,
      bombCount: stdBombs,
      durationSec: 36,
      maxHoldSec: BOMB_MAX_HOLD_SEC,
      passRewardMultiplier: 1,
      explodePenaltyMultiplier: 1,
      survivorBonusMultiplier: 1,
    };
  }
  const pool: BombPassWaveEvent[] = [
    {
      type: 'BOMB_STORM_5',
      title: `⚡ SỰ KIỆN: BÃO BOM TĂNG CƯỜNG (${stormBombs} BOM)!`,
      subtitle: `Thả tới ${stormBombs} quả bom cùng lúc — cầm quá ${BOMB_MAX_HOLD_SEC}s nổ ngay, sống sót ×1.25!`,
      bombCount: stormBombs,
      durationSec: 36,
      maxHoldSec: BOMB_MAX_HOLD_SEC,
      passRewardMultiplier: 1,
      explodePenaltyMultiplier: 1,
      survivorBonusMultiplier: 1.25,
    },
    {
      type: 'DOUBLE_TROUBLE',
      title: '🔥 SỰ KIỆN: BOM CHUYỀN ×2 ĐIỂM!',
      subtitle: `${stdBombs} quả bom — mỗi pha chuyền thành công nhận gấp đôi (+300 SS)! Giới hạn cầm ${BOMB_MAX_HOLD_SEC}s!`,
      bombCount: stdBombs,
      durationSec: 35,
      maxHoldSec: BOMB_MAX_HOLD_SEC,
      passRewardMultiplier: 2,
      explodePenaltyMultiplier: 1,
      survivorBonusMultiplier: 1,
    },
    {
      type: 'HYPER_FUSE',
      title: '⏱️ SỰ KIỆN: NGÒI CHÁY SIÊU TỐC (22S)!',
      subtitle: `${stdBombs} quả bom cháy 22s (giới hạn cầm ${BOMB_HYPER_MAX_HOLD_SEC}s) — chuyền ×1.5, phạt nổ ×1.5!`,
      bombCount: stdBombs,
      durationSec: 22,
      maxHoldSec: BOMB_HYPER_MAX_HOLD_SEC,
      passRewardMultiplier: 1.5,
      explodePenaltyMultiplier: 1.5,
      survivorBonusMultiplier: 1.2,
    },
    {
      type: 'GOLDEN_GIFT',
      title: '🎁 SỰ KIỆN: BIẾN HÓA HOÀNG KIM!',
      subtitle: `${stdBombs} quả bom bất ổn — ngẫu nhiên hóa Hộp Quà Vàng (+400 SS) hoặc biến lại thành Bom nổ (cầm quá ${BOMB_MAX_HOLD_SEC}s nổ)!`,
      bombCount: stdBombs,
      durationSec: 34,
      maxHoldSec: BOMB_MAX_HOLD_SEC,
      passRewardMultiplier: 1,
      explodePenaltyMultiplier: 1,
      survivorBonusMultiplier: 1,
      hasGoldenGift: true,
    },
  ];
  const filtered = pool.filter((ev) => ev.type !== prevType);
  return filtered[Math.floor(Math.random() * filtered.length)] ?? pool[0];
}

interface UndoSnapshot {
  label: string;
  pairScores: Record<string, { score: number; soulburnWins?: number }>;
  soulburnFinale: SoulburnRuntimeState;
}

export class GameEngine {
  public content: ContentPack;
  private round8LoadedMtimeMs = 0;
  private round8LastStatAt = 0;
  private roundTimerCb: (() => void) | null = null;
  private roundTimerEndsAt: number | null = null;
  private pausedAt: number | null = null;
  private pausedRoundRemainingMs: number | null = null;
  private pausedRoundCb: (() => void) | null = null;
  private pausedTerritoryRemainingMs: number | null = null;
  private pausedBombRemainingMs: number | null = null;
  private pausedBombTargetRemainingMs = new Map<string, { fromPairId: string; remainingMs: number }>();
  public roomCode: string;
  public hostPin: string;
  public webhookUrl = '';
  public round: RoundType = 'LOBBY';
  public paused = false;
  public botRunning = false;

  public players: Record<string, Player> = {};
  public pairs: Record<string, Pair> = {};
  public pairChat: Record<string, ChatMessage[]> = {};
  public allChat: AllChatMessage[] = [];
  public cheers: SpectatorCheer[] = [];

  public quiz!: QuizRuntimeState;
  public obstacle!: ObstacleRuntimeState;
  public territory!: TerritoryRuntimeState;
  public videoRush!: VideoRushRuntimeState;
  public bombPass!: BombPassRuntimeState;
  public greedFeast!: GreedFeastRuntimeState;
  public glassBridge!: GlassBridgeRuntimeState;
  public survivalCircle!: SurvivalCircleRuntimeState;
  public soulburnFinale!: SoulburnRuntimeState;
  public splitSteal!: SplitStealRuntimeState;

  public lastSummon: SummonRevealPayload | null = null;
  public recentToast: ToastNotification | null = null;

  public stageCount = 0;
  public spectatorCount = 0;
  private enablePersistence: boolean;
  private saveTimer: NodeJS.Timeout | null = null;
  private territoryEndTimer: NodeJS.Timeout | null = null;
  private bombEndTimer: NodeJS.Timeout | null = null;
  private bombMorphTimer: NodeJS.Timeout | null = null;
  private bombHoldTimer: NodeJS.Timeout | null = null;
  private bombTargetTimer: NodeJS.Timeout | null = null;
  private bombTargetTimers = new Map<string, NodeJS.Timeout>();
  private roundTimer: NodeJS.Timeout | null = null;
  private undoStack: UndoSnapshot[] = [];
  private onChange?: () => void;

  constructor(options: { enablePersistence?: boolean } = {}) {
    this.enablePersistence = options.enablePersistence ?? true;
    this.content = loadContent();
    this.round8LoadedMtimeMs = getRound8MtimeMs();
    this.round8LastStatAt = Date.now();
    this.roomCode = (process.env.ROOM_CODE || this.content.meta.defaultRoomCode).trim().toUpperCase();
    this.hostPin = process.env.HOST_PIN || this.content.meta.defaultHostPin || '0406';
    this.initRoundStates();

    if (this.enablePersistence) {
      const snap = loadSnapshot<PersistedState>();
      if (snap && snap.schemaVersion === SCHEMA_VERSION && snap.roomCode && snap.players && snap.pairs) {
        const defaultCode = (process.env.ROOM_CODE || this.content.meta.defaultRoomCode).trim().toUpperCase();
        // Always migrate legacy default roomCode ("ORBS") or respect env ROOM_CODE over stale snapshots
        this.roomCode = process.env.ROOM_CODE
          ? defaultCode
          : snap.roomCode === 'ORBS'
            ? defaultCode
            : snap.roomCode;
        // Always prefer env HOST_PIN or content.json defaultHostPin over stale snapshots
        this.hostPin = process.env.HOST_PIN || this.content.meta.defaultHostPin || snap.hostPin || this.hostPin;
        this.webhookUrl = process.env.DISCORD_WEBHOOK_URL || snap.webhookUrl || '';
        this.round = snap.round || 'LOBBY';
        this.pairs = snap.pairs || {};
        this.pairChat = snap.pairChat || {};
        this.players = {};
        for (const [id, p] of Object.entries(snap.players)) {
          this.players[id] = { ...p, connected: Boolean(p.isBot) };
        }
        if (snap.quiz) this.quiz = snap.quiz;
        if (snap.obstacle) this.obstacle = snap.obstacle;
        if (snap.territory) this.territory = snap.territory;
        if (snap.videoRush) this.videoRush = snap.videoRush;
        if (snap.bombPass) this.bombPass = snap.bombPass;
        if (snap.greedFeast) this.greedFeast = snap.greedFeast;
        if (snap.glassBridge) this.glassBridge = snap.glassBridge;
        if (snap.survivalCircle) this.survivalCircle = snap.survivalCircle;
        if (snap.soulburnFinale) this.soulburnFinale = snap.soulburnFinale;
        if (snap.splitSteal) this.splitSteal = snap.splitSteal;
        this.lastSummon = snap.lastSummon ?? null;
      } else {
        this.webhookUrl = process.env.DISCORD_WEBHOOK_URL || '';
        this.loadRosterIntoState(false);
      }
    }
  }

  public setOnChange(cb: () => void): void { this.onChange = cb; }
  public notifyStateChanged(persist = true): void { this.emitChange(persist); }

  private emitChange(persist = true): void {
    if (persist && this.enablePersistence) this.scheduleSave();
    this.onChange?.();
  }

  private scheduleSave(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      saveSnapshot({
        schemaVersion: SCHEMA_VERSION, roomCode: this.roomCode, hostPin: this.hostPin,
        webhookUrl: this.webhookUrl, round: this.round, players: this.players, pairs: this.pairs,
        pairChat: this.pairChat, quiz: this.quiz, obstacle: this.obstacle, territory: this.territory,
        videoRush: this.videoRush, bombPass: this.bombPass, greedFeast: this.greedFeast, glassBridge: this.glassBridge,
        survivalCircle: this.survivalCircle,
        soulburnFinale: this.soulburnFinale, splitSteal: this.splitSteal, lastSummon: this.lastSummon,
      } satisfies PersistedState);
    }, 300);
  }

  private pushToast(kind: ToastNotification['kind'], title: string, message?: string, sfx?: ToastNotification['sfx']): void {
    this.recentToast = { id: genId('toast'), kind, title, message, sfx, timestamp: Date.now() };
  }

  private emptyStats() {
    return { dualAttacks: 0, fifteenPercentER: 0, tilesPainted: 0, videoWins: 0, buzzWins: 0, bombPasses: 0, greedFeastPoints: 0, bridgeSteps: 0, soulburnWins: 0 };
  }

  private clearTerritoryTimer(): void {
    if (this.territoryEndTimer) { clearTimeout(this.territoryEndTimer); this.territoryEndTimer = null; }
  }

  private clearBombTargetTimer(bombId?: string): void {
    if (bombId) {
      const t = this.bombTargetTimers.get(bombId);
      if (t) { clearTimeout(t); this.bombTargetTimers.delete(bombId); }
      return;
    }
    if (this.bombTargetTimer) { clearTimeout(this.bombTargetTimer); this.bombTargetTimer = null; }
    for (const t of this.bombTargetTimers.values()) clearTimeout(t);
    this.bombTargetTimers.clear();
  }

  private clearBombTimer(): void {
    if (this.bombEndTimer) { clearTimeout(this.bombEndTimer); this.bombEndTimer = null; }
    if (this.bombMorphTimer) { clearInterval(this.bombMorphTimer); this.bombMorphTimer = null; }
    if (this.bombHoldTimer) { clearInterval(this.bombHoldTimer); this.bombHoldTimer = null; }
    this.clearBombTargetTimer();
  }

  private clearRoundTimer(): void {
    if (this.roundTimer) { clearTimeout(this.roundTimer); this.roundTimer = null; }
    this.roundTimerCb = null;
    this.roundTimerEndsAt = null;
  }

  private scheduleRoundTimeout(ms: number, cb: () => void): void {
    this.clearRoundTimer();
    const safeMs = Math.max(500, ms);
    this.roundTimerCb = cb;
    this.roundTimerEndsAt = Date.now() + safeMs;
    this.roundTimer = setTimeout(() => {
      this.roundTimer = null;
      this.roundTimerCb = null;
      this.roundTimerEndsAt = null;
      cb();
    }, safeMs);
  }

  private getTakenAvatarSet(excludePlayerId?: string, excludePairId?: string): Set<HeroAvatarId> {
    const used = new Set<HeroAvatarId>();
    for (const pair of Object.values(this.pairs)) {
      if (excludePairId && pair.id === excludePairId) continue;
      used.add(pair.avatar);
    }
    for (const p of Object.values(this.players)) {
      if (p.isBot || p.pairId || !p.connected) continue;
      if (excludePlayerId && p.id === excludePlayerId) continue;
      used.add(p.avatar);
    }
    return used;
  }

  public getTakenAvatars(): HeroAvatarId[] {
    return Array.from(this.getTakenAvatarSet());
  }

  private pickUniqueHeroAvatar(
    preferred?: HeroAvatarId,
    excludePlayerId?: string,
    excludePairId?: string
  ): HeroAvatarId {
    const used = this.getTakenAvatarSet(excludePlayerId, excludePairId);
    if (preferred && !used.has(preferred)) return preferred;
    const avail = HERO_AVATARS.find((h) => !used.has(h.id));
    return avail ? avail.id : preferred ?? HERO_AVATARS[Object.keys(this.pairs).length % HERO_AVATARS.length].id;
  }

  private syncPairIdentity(pair: Pair): void {
    const pal = getHeroPalette(pair.avatar);
    pair.color = pal.color;
    for (const memberId of pair.memberIds) {
      const m = this.players[memberId];
      if (m) m.avatar = pair.avatar;
    }
  }

  private getGreedFeastConfig(): GreedFeastConfigContent {
    return this.content.greedFeast ?? DEFAULT_GREED_FEAST_CONFIG;
  }

  private computeGreedExplodeThreshold(totalPairs: number): number {
    if (totalPairs <= 3) return 2;
    if (totalPairs <= 6) return 3;
    return Math.ceil(totalPairs * 0.4);
  }

  private computeGreedBalancedPot(totalPairs: number, isFinalRound: boolean): number {
    const threshold = this.computeGreedExplodeThreshold(totalPairs);
    const maxSafeGreed = Math.max(1, threshold - 1);
    const basePot = Math.max(600, Math.round((maxSafeGreed * 350) / 100) * 100);
    return isFinalRound ? Math.round((basePot * 1.5) / 100) * 100 : basePot;
  }

  private initRoundStates(): void {
    this.clearTerritoryTimer();
    this.clearBombTimer();
    this.clearRoundTimer();
    this.quiz = { questionIndex: 0, status: 'IDLE', startedAt: null, endsAt: null, submissions: {}, results: [], optionCounts: [0, 0, 0, 0] };
    const firstObs = this.content.obstacles[0];
    this.obstacle = {
      puzzleIndex: 0, activeRowIndex: null, startedAt: null, endsAt: null, durationSec: null,
      rows: (firstObs?.rows ?? []).map((_, idx) => ({ rowIndex: idx, status: 'HIDDEN', submissions: {}, drafts: {}, fastestPairId: null })),
      activeBuzz: null, pendingBuzzes: {}, lockedBuzzPairIds: [], keywordSolvedByPairId: null, keywordSolvedText: null, keywordRevealed: false,
    };
    this.territory = {
      phase: 'IDLE', startedAt: null, endsAt: null,
      grid: createTerritoryGrid(this.content.territory.cols, this.content.territory.rows),
      playerProgress: {}, feed: [], summary: null, scored: false,
    };
    this.videoRush = { itemIndex: 0, status: 'IDLE', startedAt: null, endsAt: null, submissions: {}, drafts: {}, rankedResults: [] };
    this.bombPass = {
      phase: 'IDLE', currentWave: 0, totalWaves: BOMB_TOTAL_WAVES, activeEvent: null, bombs: [],
      explodedPairIds: [], goldenWinnerPairId: null,
      startedAt: null, endsAt: null, holderPairId: null, passCount: 0,
      questionCursor: 0, playerCursors: {}, locksClearedByPair: {}, pendingTargetByPair: {}, playerStunUntil: {},
      stunUntilByPair: {}, passesByPair: {}, history: [],
      explodedPairId: null, summaryText: null, scored: false,
    };
    const gfCfg = this.getGreedFeastConfig();
    const gfR0 = gfCfg.rounds[0] ?? DEFAULT_GREED_FEAST_CONFIG.rounds[0];
    this.greedFeast = {
      phase: 'IDLE',
      currentRound: 0,
      startedAt: null,
      endsAt: null,
      durationSec: null,
      pot: gfR0.pot,
      safeReward: gfR0.safeReward,
      grinchReward: gfR0.grinchReward,
      explodeThreshold: this.computeGreedExplodeThreshold(Object.keys(this.pairs).length),
      choices: {},
      memberChoices: {},
      lastPickerByPair: {},
      history: [],
      lastResult: null,
      summaryText: null,
    };
    this.glassBridge = {
      phase: 'IDLE', currentStep: 0, safeSides: [], startedAt: null, endsAt: null,
      alivePairIds: [], eliminatedPairIds: [], choices: {}, stepHistory: [], summaryText: null,
    };
    this.survivalCircle = {
      phase: 'IDLE',
      topicIndex: 0,
      circlePairIds: [],
      alivePairIds: [],
      eliminatedPairIds: [],
      currentTurnPairId: null,
      turnDurationSec: 12,
      turnStartedAt: null,
      turnEndsAt: null,
      remainingMsOnPause: null,
      calledItems: [],
      lastAttempt: null,
      liveDraft: '',
      winnerPairIds: [],
      rewardPoints: 300,
      summaryText: null,
    };
    this.soulburnFinale = {
      phase: 'IDLE', activePairId: null, pack: [200, 400, 600],
      packApprovedBy: [], soulburnVoteBy: [],
      currentSlotIndex: 0,
      currentQuestionId: null, soulburnArmed: false, soulburnUsed: false,
      soulburnUsedByPair: {}, answerRevealed: false,
      startedAt: null, endsAt: null, durationSec: null,
      submittedText: null, submittedBy: null, autoMatched: false,
      memberSubmissions: {}, answerConflict: false,
      stealEndsAt: null, stealBuzzPairId: null, stealBuzzBy: null, stealResult: null,
      slotResults: [], usedQuestionIds: [], completedTurns: [], sessionLog: [], summaryText: null,
    };
    this.splitSteal = {
      championPairId: null, status: 'SETUP', startedAt: null, endsAt: null,
      choices: { A: null, B: null }, lockedSlots: { A: false, B: false },
      audienceVotes: {}, audienceCounts: { BOTH_SPLIT: 0, ONE_STEAL: 0, BOTH_STEAL: 0 },
      outcome: null, winnerText: null,
    };
  }

  public reloadContentFromDisk(): AckResult<{ quiz: number; territory: number; videoRush: number }> {
    try {
      this.content = loadContent();
    this.round8LoadedMtimeMs = getRound8MtimeMs();
    this.round8LastStatAt = Date.now();
      this.round8LoadedMtimeMs = getRound8MtimeMs();
      this.round8LastStatAt = Date.now();
      if (this.quiz.questionIndex >= this.content.quizQuestions.length) this.quiz.questionIndex = 0;
      if (this.obstacle.puzzleIndex >= this.content.obstacles.length) this.obstacle.puzzleIndex = 0;
      if (this.videoRush.itemIndex >= this.content.videoRush.length) this.videoRush.itemIndex = 0;
      if (this.territory.phase === 'IDLE') {
        this.territory.grid = createTerritoryGrid(this.content.territory.cols, this.content.territory.rows);
      }
      this.pushToast('success', 'RELOAD CONTENT.JSON OK');
      this.emitChange(false);
      return { ok: true, data: { quiz: this.content.quizQuestions.length, territory: this.content.territory.questions.length, videoRush: this.content.videoRush.length } };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Lỗi đọc content.json' };
    }
  }

  private loadRosterIntoState(replaceExisting = false): { pairsLoaded: number; playersLoaded: number; solosLoaded: number } {
    const roster = loadRoster();
    if (!roster) return { pairsLoaded: 0, playersLoaded: 0, solosLoaded: 0 };

    if (replaceExisting) {
      this.players = {};
      this.pairs = {};
      this.pairChat = {};
      this.round = 'LOBBY';
      this.initRoundStates();
    }

    let pairsLoaded = 0;
    let playersLoaded = 0;
    let solosLoaded = 0;

    const findExistingPlayer = (name: string, discordId?: string) => {
      const normName = name.trim().toLowerCase();
      return Object.values(this.players).find((p) => {
        if (discordId && p.discordId && p.discordId === discordId) return true;
        return p.name.trim().toLowerCase() === normName;
      });
    };

    for (let i = 0; i < roster.pairs.length; i++) {
      const entry = roster.pairs[i];
      const pairId = entry.id || genId('pair');
      if (this.pairs[pairId]) continue;

      const avatar = entry.avatar || this.pickUniqueHeroAvatar();
      const pal = getHeroPalette(avatar);
      const preset = PAIR_EMBLEMS[i % PAIR_EMBLEMS.length];
      const memberIds: string[] = [];

      const basePos = randomSpawn();
      entry.members.slice(0, 2).forEach((m, idx) => {
        const existing = findExistingPlayer(m.name, m.discordId);
        if (existing) {
          existing.pairId = pairId;
          existing.slot = idx === 0 ? 'A' : 'B';
          existing.inSoloPool = false;
          existing.avatar = avatar;
          existing.preRegistered = true;
          if (m.discordId) existing.discordId = m.discordId;
          if (m.discordUsername) existing.discordUsername = m.discordUsername;
          if (m.discordAvatarUrl) existing.discordAvatarUrl = m.discordAvatarUrl;
          memberIds.push(existing.id);
          return;
        }
        const pid = genId('pl');
        this.players[pid] = {
          id: pid,
          token: crypto.randomBytes(12).toString('hex'),
          name: m.name.trim().slice(0, 24),
          avatar,
          x: clamp(basePos.x + (idx === 0 ? -3 : 3), 8, 92),
          y: clamp(basePos.y + (idx === 0 ? -2 : 2), 12, 88),
          emote: null,
          pairId,
          slot: idx === 0 ? 'A' : 'B',
          inSoloPool: false,
          connected: false,
          preRegistered: true,
          discordId: m.discordId?.trim() || undefined,
          discordUsername: m.discordUsername?.trim() || undefined,
          discordAvatarUrl: m.discordAvatarUrl?.trim() || undefined,
          joinedAt: Date.now(),
        };
        memberIds.push(pid);
        playersLoaded++;
      });

      this.pairs[pairId] = {
        id: pairId,
        name: entry.name.trim().slice(0, 28),
        avatar,
        emblem: entry.emblem || preset.emblem,
        color: pal.color,
        faction: null,
        score: 0,
        memberIds,
        stats: this.emptyStats(),
        createdByHost: true,
      };
      this.pairChat[pairId] = [];
      this.syncPairIdentity(this.pairs[pairId]);
      pairsLoaded++;
    }

    for (const s of roster.solos ?? []) {
      const existing = findExistingPlayer(s.name, s.discordId);
      if (existing) {
        if (!existing.pairId) existing.inSoloPool = true;
        existing.preRegistered = true;
        if (s.discordId) existing.discordId = s.discordId;
        if (s.discordUsername) existing.discordUsername = s.discordUsername;
        if (s.discordAvatarUrl) existing.discordAvatarUrl = s.discordAvatarUrl;
        continue;
      }
      const pid = genId('pl');
      const pos = randomSpawn();
      this.players[pid] = {
        id: pid,
        token: crypto.randomBytes(12).toString('hex'),
        name: s.name.trim().slice(0, 24),
        avatar: s.avatar || this.pickUniqueHeroAvatar(),
        x: pos.x,
        y: pos.y,
        emote: null,
        pairId: null,
        slot: null,
        inSoloPool: true,
        connected: false,
        preRegistered: true,
        discordId: s.discordId?.trim() || undefined,
        discordUsername: s.discordUsername?.trim() || undefined,
        discordAvatarUrl: s.discordAvatarUrl?.trim() || undefined,
        joinedAt: Date.now(),
      };
      playersLoaded++;
      solosLoaded++;
    }

    return { pairsLoaded, playersLoaded, solosLoaded };
  }

  public hostLoadRoster(replaceExisting = false): AckResult<{ pairsLoaded: number; playersLoaded: number; solosLoaded: number }> {
    const res = this.loadRosterIntoState(replaceExisting);
    this.pushToast('success', 'NẠP ROSTER THÀNH CÔNG', `${Object.keys(this.pairs).length} cặp • ${Object.keys(this.players).length} người chơi`);
    this.emitChange();
    return { ok: true, data: res };
  }

  public getPublicRosterStatus(): Array<{
    name: string;
    pairName: string | null;
    inSoloPool: boolean;
    connected: boolean;
    avatar: HeroAvatarId;
    discordLinked: boolean;
    discordUsername?: string;
  }> {
    return Object.values(this.players)
      .filter((p) => !p.isBot && p.preRegistered)
      .map((p) => ({
        name: p.name,
        pairName: p.pairId ? (this.pairs[p.pairId]?.name ?? null) : null,
        inSoloPool: p.inSoloPool,
        connected: p.connected,
        avatar: p.avatar,
        discordLinked: Boolean(p.discordId),
        discordUsername: p.discordUsername,
      }));
  }

  // ==========================================
  // PLAYER, AVATAR MOVEMENT, EMOTES & CHEERS
  // ==========================================

  public verifyHostPin(pin: string): boolean { return pin.trim() === this.hostPin.trim(); }

  public joinPlayer(
    roomCode: string,
    name: string,
    existingToken?: string,
    avatar?: HeroAvatarId,
    autoPair = false,
    discord?: { id: string; username: string; globalName?: string; avatarUrl?: string },
    testMode?: { solo?: boolean; pairName?: string }
  ): AckResult<{ playerId: string; token: string; claimedPreRegistered?: boolean }> {
    const cleanCode = roomCode.trim().toUpperCase();
    if (cleanCode !== this.roomCode) return { ok: false, error: 'Mã phòng không đúng.' };

    if (existingToken) {
      const found = Object.values(this.players).find((p) => p.token === existingToken);
      if (found) {
        found.connected = true;
        if (name.trim()) found.name = name.trim().slice(0, 24);
        if (discord) {
          found.discordId = discord.id;
          found.discordUsername = discord.username;
          if (discord.avatarUrl) found.discordAvatarUrl = discord.avatarUrl;
        }
        if (avatar && avatar !== found.avatar) {
          const taken = this.getTakenAvatarSet(found.id, found.pairId ?? undefined);
          if (!taken.has(avatar)) {
            found.avatar = avatar;
            if (found.pairId && this.pairs[found.pairId]) {
              this.pairs[found.pairId].avatar = avatar;
              this.syncPairIdentity(this.pairs[found.pairId]);
            }
          }
        }
        if (testMode?.pairName && !found.pairId) this.attachNamedTestPair(found.id, testMode.pairName);
        else if (testMode?.solo && !found.pairId) this.attachSoloTestPair(found.id);
        else if (autoPair && !found.pairId) this.attachPreviewBotPartner(found.id);
        this.emitChange();
        return { ok: true, data: { playerId: found.id, token: found.token } };
      }
    }

    const cleanName = (name.trim() || discord?.globalName?.trim() || discord?.username?.trim() || '').slice(0, 24);
    if (!cleanName) return { ok: false, error: 'Vui lòng nhập tên.' };

    // Try claiming a pre-registered slot (by Discord ID, Discord username, or exact display name case-insensitive)
    const lowerName = cleanName.replace(/^@/, '').toLowerCase();
    const lowerDiscordUser = discord?.username?.trim().toLowerCase();
    const preRegMatch = Object.values(this.players).find((p) => {
      if (p.isBot || !p.preRegistered) return false;
      if (discord?.id && p.discordId && p.discordId === discord.id) return true;
      if (lowerDiscordUser && p.discordUsername && p.discordUsername.toLowerCase() === lowerDiscordUser) return true;
      if (p.discordUsername && p.discordUsername.toLowerCase() === lowerName) return true;
      if (p.name.trim().toLowerCase() === lowerName) return true;
      if (lowerDiscordUser && p.name.trim().toLowerCase() === lowerDiscordUser) return true;
      return false;
    });

    if (preRegMatch) {
      if (preRegMatch.connected && (!discord?.id || preRegMatch.discordId !== discord.id)) {
        return { ok: false, error: `Slot "${preRegMatch.name}" đang có người online. Nếu là bạn, hãy tải lại tab cũ hoặc nhờ MC hỗ trợ.` };
      }
      if (!preRegMatch.pairId) {
        if (avatar) {
          if (this.getTakenAvatarSet(preRegMatch.id).has(avatar)) {
            return { ok: false, error: 'Avatar NPC này đã có người hoặc cặp khác chọn trước rồi! Hãy chọn NPC khác.' };
          }
          preRegMatch.avatar = avatar;
        } else {
          preRegMatch.avatar = this.pickUniqueHeroAvatar(preRegMatch.avatar, preRegMatch.id);
        }
      }
      preRegMatch.connected = true;
      if (discord) {
        preRegMatch.discordId = discord.id;
        preRegMatch.discordUsername = discord.username;
        if (discord.avatarUrl) preRegMatch.discordAvatarUrl = discord.avatarUrl;
      }
      this.emitChange();
      return { ok: true, data: { playerId: preRegMatch.id, token: preRegMatch.token, claimedPreRegistered: true } };
    }

    if (avatar && !autoPair && !testMode && this.getTakenAvatarSet().has(avatar)) {
      return { ok: false, error: 'Avatar NPC này đã có người hoặc cặp khác chọn trước rồi! Hãy chọn NPC khác.' };
    }

    const id = genId('pl');
    const token = crypto.randomBytes(12).toString('hex');
    const pos = randomSpawn();
    const chosenAvatar = avatar && !this.getTakenAvatarSet().has(avatar) ? avatar : this.pickUniqueHeroAvatar(avatar);
    this.players[id] = {
      id, token, name: cleanName, avatar: chosenAvatar, x: pos.x, y: pos.y, emote: null,
      pairId: null, slot: null, inSoloPool: false, connected: true,
      discordId: discord?.id,
      discordUsername: discord?.username,
      discordAvatarUrl: discord?.avatarUrl,
      joinedAt: Date.now(),
    };
    if (testMode?.pairName) this.attachNamedTestPair(id, testMode.pairName);
    else if (testMode?.solo) this.attachSoloTestPair(id);
    else if (autoPair) this.attachPreviewBotPartner(id);
    this.emitChange();
    return { ok: true, data: { playerId: id, token } };
  }

  private attachSoloTestPair(playerId: string): void {
    const p = this.players[playerId];
    if (!p || p.pairId) return;
    const pairId = genId('pair');
    const pal = getHeroPalette(p.avatar);
    this.pairs[pairId] = {
      id: pairId,
      name: `${p.name} (Solo)`.slice(0, 28),
      avatar: p.avatar,
      emblem: 'crest_wings',
      color: pal.color,
      faction: 'moonlight',
      score: 0,
      memberIds: [playerId],
      stats: this.emptyStats(),
    };
    this.pairChat[pairId] = [];
    p.pairId = pairId;
    p.slot = 'A';
    p.inSoloPool = false;
    this.syncPairIdentity(this.pairs[pairId]);
  }

  private attachNamedTestPair(playerId: string, rawPairName: string): void {
    const p = this.players[playerId];
    if (!p || p.pairId) return;
    const cleanPairName = rawPairName.trim().slice(0, 28) || 'Team Test';
    const existing = Object.values(this.pairs).find(
      (pr) => pr.name.trim().toLowerCase() === cleanPairName.toLowerCase()
    );
    if (existing) {
      // Remove any bot placeholder if present so 2 real test POVs share the exact same pair
      existing.memberIds = existing.memberIds.filter((mid) => {
        const m = this.players[mid];
        if (m?.isBot) {
          delete this.players[mid];
          return false;
        }
        return Boolean(m);
      });
      if (existing.memberIds.length < 2) {
        const hasSlotA = existing.memberIds.some((mid) => this.players[mid]?.slot === 'A');
        p.pairId = existing.id;
        p.slot = hasSlotA ? 'B' : 'A';
        p.inSoloPool = false;
        existing.memberIds.push(playerId);
        this.syncPairIdentity(existing);
        return;
      }
    }
    const pairId = genId('pair');
    const pal = getHeroPalette(p.avatar);
    this.pairs[pairId] = {
      id: pairId,
      name: cleanPairName,
      avatar: p.avatar,
      emblem: 'crest_wings',
      color: pal.color,
      faction: 'moonlight',
      score: 0,
      memberIds: [playerId],
      stats: this.emptyStats(),
    };
    this.pairChat[pairId] = [];
    p.pairId = pairId;
    p.slot = 'A';
    p.inSoloPool = false;
    this.syncPairIdentity(this.pairs[pairId]);
  }

  private attachPreviewBotPartner(playerId: string): void {
    const p = this.players[playerId];
    if (!p || p.pairId) return;
    const pairId = genId('pair');
    const botId = genId('bot');
    const pos = { x: clamp(p.x + 6, 8, 92), y: clamp(p.y + 4, 12, 88) };
    const sharedAvatar = p.avatar;
    const pal = getHeroPalette(sharedAvatar);
    this.players[botId] = {
      id: botId, token: crypto.randomBytes(8).toString('hex'), name: 'Arky Bot',
      avatar: sharedAvatar, x: pos.x, y: pos.y, emote: null,
      pairId, slot: 'B', inSoloPool: false, connected: true, isBot: true, joinedAt: Date.now(),
    };
    this.pairs[pairId] = {
      id: pairId, name: `${p.name} Squad`.slice(0, 28), avatar: sharedAvatar,
      emblem: 'crest_wings', color: pal.color,
      faction: 'moonlight', score: 0, memberIds: [playerId, botId], stats: this.emptyStats(),
    };
    this.pairChat[pairId] = [];
    p.pairId = pairId;
    p.slot = 'A';
    this.syncPairIdentity(this.pairs[pairId]);
  }

  public reconnectByToken(
    token: string,
    autoPair = false,
    testMode?: { solo?: boolean; pairName?: string }
  ): AckResult<{ playerId: string; token: string }> {
    const found = Object.values(this.players).find((p) => p.token === token);
    if (!found) return { ok: false, error: 'Không tìm thấy phiên cũ.' };
    found.connected = true;
    if (testMode?.pairName && !found.pairId) this.attachNamedTestPair(found.id, testMode.pairName);
    else if (testMode?.solo && !found.pairId) this.attachSoloTestPair(found.id);
    else if (autoPair && !found.pairId) this.attachPreviewBotPartner(found.id);
    this.emitChange();
    return { ok: true, data: { playerId: found.id, token: found.token } };
  }

  public setPlayerConnected(playerId: string, connected: boolean): void {
    const p = this.players[playerId];
    if (!p || p.isBot) return;
    p.connected = connected;
    this.emitChange();
  }

  public playerSetAvatar(playerId: string, avatar: HeroAvatarId): AckResult {
    const p = this.players[playerId];
    if (!p) return { ok: false, error: 'Không tìm thấy.' };
    if (!HERO_AVATARS.some((h) => h.id === avatar)) return { ok: false, error: 'Avatar không hợp lệ.' };
    if (this.getTakenAvatarSet(p.id, p.pairId ?? undefined).has(avatar)) {
      return { ok: false, error: 'Avatar NPC này đã có người hoặc cặp khác chọn trước rồi!' };
    }
    p.avatar = avatar;
    // Sync avatar + adaptive color across the whole pair!
    if (p.pairId && this.pairs[p.pairId]) {
      this.pairs[p.pairId].avatar = avatar;
      this.syncPairIdentity(this.pairs[p.pairId]);
    }
    this.emitChange();
    return { ok: true };
  }

  public playerMove(playerId: string, x: number, y: number, silent = false): AckResult<{ optionIndex?: number }> {
    const p = this.players[playerId];
    if (!p) return { ok: false, error: 'Không tìm thấy.' };
    if (!p.connected && !p.isBot) p.connected = true;
    const nx = Number(x);
    const ny = Number(y);
    if (!Number.isFinite(nx) || !Number.isFinite(ny)) return { ok: false, error: 'Tọa độ không hợp lệ.' };
    p.x = clamp(nx, 4, 96);
    p.y = clamp(ny, 8, 92);

    let optionIndex: number | undefined;
    if (this.round === 'QUIZ' && this.quiz.status === 'OPEN' && p.pairId) {
      optionIndex = pointToQuadrant(p.x, p.y);
      this.quiz.submissions[playerId] = { playerId, pairId: p.pairId, optionIndex, submittedAt: Date.now() };
    }

    if (!silent) this.emitChange(false);
    return { ok: true, data: { optionIndex } };
  }

  public playerEmote(playerId: string, text: string): AckResult {
    const p = this.players[playerId];
    if (!p) return { ok: false, error: 'Không tìm thấy.' };
    const clean = text.trim().slice(0, 24);
    if (!clean) return { ok: false, error: 'Trống.' };
    p.emote = { text: clean, expiresAt: Date.now() + 3000 };
    this.emitChange(false);
    return { ok: true };
  }

  public spectatorCheer(text: string, color?: string): AckResult {
    const clean = text.trim().slice(0, 24);
    if (!clean) return { ok: false, error: 'Trống.' };
    const colors = ['#00e5ff', '#ff2e74', '#ffd166', '#10e58f', '#c77dff', '#fb923c'];
    const cheer: SpectatorCheer = {
      id: genId('ch'),
      text: clean,
      x: 10 + Math.random() * 80,
      y: 62 + Math.random() * 28,
      color: color || colors[Math.floor(Math.random() * colors.length)],
      timestamp: Date.now(),
    };
    this.cheers = [cheer, ...this.cheers.filter((c) => Date.now() - c.timestamp < 5000)].slice(0, 18);
    this.emitChange(false);
    return { ok: true };
  }

  // ==========================================
  // HYBRID PAIRING (SHARED AVATAR + ADAPTIVE COLOR)
  // ==========================================

  private removePlayerFromCurrentPair(playerId: string): void {
    const player = this.players[playerId];
    if (!player?.pairId) return;
    const oldPair = this.pairs[player.pairId];
    if (oldPair) {
      oldPair.memberIds = oldPair.memberIds.filter((id) => id !== playerId);
      if (oldPair.memberIds.length === 1) {
        const rem = this.players[oldPair.memberIds[0]];
        if (rem) rem.slot = 'A';
      } else if (oldPair.memberIds.length === 0) {
        delete this.pairs[oldPair.id];
        delete this.pairChat[oldPair.id];
      }
    }
    player.pairId = null; player.slot = null;
  }

  public createPair(
    playerId: string,
    pairName: string,
    emblem?: GuildCrestId,
    _color?: string,
    avatar?: HeroAvatarId
  ): AckResult<{ pairId: string }> {
    const player = this.players[playerId];
    if (!player) return { ok: false, error: 'Không tìm thấy.' };
    const cleanName = pairName.trim().slice(0, 28);
    if (!cleanName) return { ok: false, error: 'Nhập tên cặp đôi.' };

    const requestedAvatar = avatar ?? player.avatar;
    const taken = this.getTakenAvatarSet(playerId, player.pairId ?? undefined);
    if (avatar && taken.has(requestedAvatar)) {
      return { ok: false, error: 'Avatar NPC này đã có người hoặc cặp khác chọn trước rồi!' };
    }

    this.removePlayerFromCurrentPair(playerId);
    player.inSoloPool = false;

    const preset = PAIR_EMBLEMS[Object.keys(this.pairs).length % PAIR_EMBLEMS.length];
    const sharedAvatar = taken.has(requestedAvatar)
      ? this.pickUniqueHeroAvatar(requestedAvatar, playerId)
      : requestedAvatar;
    const pal = getHeroPalette(sharedAvatar);
    const id = genId('pair');
    const pair: Pair = {
      id, name: cleanName, avatar: sharedAvatar, emblem: emblem || preset.emblem, color: pal.color,
      faction: null, score: 0, memberIds: [playerId], stats: this.emptyStats(),
    };
    this.pairs[id] = pair;
    this.pairChat[id] = [];
    player.pairId = id; player.slot = 'A';
    this.syncPairIdentity(pair);
    this.emitChange();
    return { ok: true, data: { pairId: id } };
  }

  public joinPair(playerId: string, pairId: string): AckResult {
    const player = this.players[playerId];
    const pair = this.pairs[pairId];
    if (!player || !pair) return { ok: false, error: 'Cặp đôi không tồn tại.' };
    if (player.pairId === pairId) return { ok: true };
    if (pair.memberIds.length >= 2) return { ok: false, error: 'Cặp đã đủ 2 người!' };
    this.removePlayerFromCurrentPair(playerId);
    player.inSoloPool = false;
    pair.memberIds.push(playerId);
    const taken = new Set(pair.memberIds.map((id) => this.players[id]?.slot).filter(Boolean));
    player.slot = taken.has('A') ? 'B' : 'A';
    player.pairId = pairId;
    // Adopt the pair's shared hero avatar & adaptive color!
    this.syncPairIdentity(pair);
    // Position partner nicely near Partner A!
    const partnerA = this.players[pair.memberIds[0]];
    if (partnerA && partnerA.id !== playerId) {
      player.x = clamp(partnerA.x + (Math.random() > 0.5 ? 5 : -5), 6, 94);
      player.y = clamp(partnerA.y + (Math.random() > 0.5 ? 4 : -4), 10, 90);
    }
    this.emitChange();
    return { ok: true };
  }

  public leavePair(playerId: string): AckResult {
    if (!this.players[playerId]) return { ok: false, error: 'Không tìm thấy.' };
    this.removePlayerFromCurrentPair(playerId);
    this.emitChange();
    return { ok: true };
  }

  public toggleSoloPool(playerId: string, join: boolean): AckResult {
    const p = this.players[playerId];
    if (!p) return { ok: false, error: 'Không tìm thấy.' };
    if (join) this.removePlayerFromCurrentPair(playerId);
    p.inSoloPool = join;
    this.emitChange();
    return { ok: true };
  }

  public hostSummonPair(): AckResult<SummonRevealPayload> {
    const solo = Object.values(this.players).filter((p) => p.inSoloPool && !p.pairId);
    if (solo.length < 2) return { ok: false, error: 'Cần ít nhất 2 người trong bể Summon.' };

    const matchSolo = (key: string, excludeId?: string) => {
      const norm = key.trim().toLowerCase();
      return solo.find((p) => {
        if (excludeId && p.id === excludeId) return false;
        return (
          p.name.trim().toLowerCase() === norm ||
          (p.discordUsername && p.discordUsername.trim().toLowerCase() === norm)
        );
      });
    };

    let pA: Player | undefined;
    let pB: Player | undefined;
    const presetOrder = loadRoster()?.summonOrder ?? [];
    for (const entry of presetOrder) {
      if (!Array.isArray(entry) || entry.length < 2) continue;
      const candA = matchSolo(entry[0]);
      const candB = candA ? matchSolo(entry[1], candA.id) : undefined;
      if (candA && candB) {
        pA = candA;
        pB = candB;
        break;
      }
    }

    if (!pA || !pB) {
      const pool = [...solo].sort(() => Math.random() - 0.5);
      [pA, pB] = [pool[0], pool[1]];
    }

    const preset = PAIR_EMBLEMS[Object.keys(this.pairs).length % PAIR_EMBLEMS.length];
    const sharedAvatar = this.pickUniqueHeroAvatar(pA.avatar);
    const pal = getHeroPalette(sharedAvatar);
    const id = genId('pair');
    const pair: Pair = {
      id, name: `${pA.name} x ${pB.name}`.slice(0, 28), avatar: sharedAvatar, emblem: preset.emblem, color: pal.color,
      faction: null, score: 0, memberIds: [pA.id, pB.id], stats: this.emptyStats(), createdByHost: true,
    };
    this.pairs[id] = pair; this.pairChat[id] = [];
    pA.pairId = id; pA.slot = 'A'; pA.inSoloPool = false;
    pB.pairId = id; pB.slot = 'B'; pB.inSoloPool = false;
    this.syncPairIdentity(pair);
    const payload: SummonRevealPayload = {
      pair,
      playerA: { id: pA.id, name: pA.name, avatar: sharedAvatar },
      playerB: { id: pB.id, name: pB.name, avatar: sharedAvatar },
      timestamp: Date.now(),
    };
    this.lastSummon = payload;
    this.pushToast('dual', 'COVENANT SUMMON!', `${pA.name} & ${pB.name}`);
    this.emitChange();
    return { ok: true, data: payload };
  }

  public hostAddBotPair(
    name: string,
    pAName: string,
    pBName: string,
    sharedAvatar: HeroAvatarId,
    emblem: GuildCrestId
  ): void {
    const pairId = genId('pair');
    const pAId = genId('bot');
    const pBId = genId('bot');
    const sA = randomSpawn();
    const sB = { x: clamp(sA.x + (Math.random() > 0.5 ? 5.5 : -5.5), 6, 94), y: clamp(sA.y + (Math.random() - 0.5) * 7, 12, 88) };
    const pal = getHeroPalette(sharedAvatar);
    this.players[pAId] = {
      id: pAId, token: crypto.randomBytes(8).toString('hex'), name: pAName, avatar: sharedAvatar,
      x: sA.x, y: sA.y, emote: null, pairId, slot: 'A', inSoloPool: false, connected: true, isBot: true, joinedAt: Date.now(),
    };
    this.players[pBId] = {
      id: pBId, token: crypto.randomBytes(8).toString('hex'), name: pBName, avatar: sharedAvatar,
      x: sB.x, y: sB.y, emote: null, pairId, slot: 'B', inSoloPool: false, connected: true, isBot: true, joinedAt: Date.now(),
    };
    this.pairs[pairId] = {
      id: pairId, name, avatar: sharedAvatar, emblem, color: pal.color,
      faction: null, score: 0, memberIds: [pAId, pBId], stats: this.emptyStats(), createdByHost: true, isBot: true,
    };
    this.pairChat[pairId] = [];
  }

  public hostDismissSummon(): void { this.lastSummon = null; this.emitChange(); }

  public hostDeletePair(pairId: string): AckResult {
    const pair = this.pairs[pairId];
    if (!pair) return { ok: false, error: 'Không thấy cặp.' };
    for (const id of pair.memberIds) {
      if (this.players[id]?.isBot) delete this.players[id];
      else if (this.players[id]) { this.players[id].pairId = null; this.players[id].slot = null; }
    }
    delete this.pairs[pairId]; delete this.pairChat[pairId];

    // Clean up dangling references in active round states
    const remainingPairs = Object.keys(this.pairs);
    if (this.bombPass.bombs?.length) {
      this.bombPass.bombs = this.bombPass.bombs.filter((b) => {
        if (b.holderPairId !== pairId) return true;
        this.clearBombTargetTimer(b.id);
        const fallback = remainingPairs.find((pid) => !this.bombPass.bombs.some((x) => x.holderPairId === pid)) ?? remainingPairs[0];
        if (fallback) {
          b.holderPairId = fallback;
          b.locksCleared = [];
          b.targetSelectEndsAt = null;
          b.targetSelectBy = null;
          return true;
        }
        return false;
      });
      this.syncBombLegacyFields();
    }
    if (this.survivalCircle.circlePairIds.includes(pairId)) {
      this.survivalCircle.circlePairIds = this.survivalCircle.circlePairIds.filter((id) => id !== pairId);
      this.survivalCircle.alivePairIds = this.survivalCircle.alivePairIds.filter((id) => id !== pairId);
      if (this.survivalCircle.currentTurnPairId === pairId) {
        this.survivalCircle.currentTurnPairId = this.survivalCircle.alivePairIds[0] ?? null;
      }
    }
    if (this.glassBridge.alivePairIds.includes(pairId)) {
      this.glassBridge.alivePairIds = this.glassBridge.alivePairIds.filter((id) => id !== pairId);
    }
    if (this.soulburnFinale.activePairId === pairId) {
      this.soulburnFinale.activePairId = null;
    }
    if (this.splitSteal.championPairId === pairId) {
      this.splitSteal.championPairId = this.getSortedPairs()[0]?.id ?? null;
    }

    this.emitChange();
    return { ok: true };
  }

  private pushUndoSnapshot(label: string): void {
    const pairScores: Record<string, { score: number; soulburnWins?: number }> = {};
    for (const [id, p] of Object.entries(this.pairs)) {
      pairScores[id] = { score: p.score, soulburnWins: p.stats.soulburnWins };
    }
    this.undoStack.push({
      label,
      pairScores,
      soulburnFinale: JSON.parse(JSON.stringify(this.soulburnFinale)) as SoulburnRuntimeState,
    });
    if (this.undoStack.length > 30) {
      this.undoStack.shift();
    }
  }

  public hostUndo(): AckResult<{ undoneLabel: string }> {
    const snap = this.undoStack.pop();
    if (!snap) return { ok: false, error: 'Không có thao tác nào để hoàn tác.' };
    const prevSbPhase = this.soulburnFinale.phase;
    for (const [id, saved] of Object.entries(snap.pairScores)) {
      if (this.pairs[id]) {
        this.pairs[id].score = saved.score;
        this.pairs[id].stats.soulburnWins = saved.soulburnWins;
      }
    }
    this.soulburnFinale = snap.soulburnFinale;
    const now = Date.now();
    if (this.soulburnFinale.endsAt && this.soulburnFinale.endsAt <= now) {
      this.soulburnFinale.endsAt = null;
    }
    if (this.soulburnFinale.stealEndsAt && this.soulburnFinale.stealEndsAt <= now) {
      this.soulburnFinale.stealEndsAt = null;
    }
    // Only adjust the active timer if we're in SOULBURN_FINALE and the phase/deadline changed
    if (this.round === 'SOULBURN_FINALE' && prevSbPhase !== this.soulburnFinale.phase) {
      this.clearRoundTimer();
      if (this.soulburnFinale.phase === 'QUESTION_OPEN' && this.soulburnFinale.endsAt && this.soulburnFinale.endsAt > now) {
        this.scheduleRoundTimeout(this.soulburnFinale.endsAt - now, () => {
          this.hostSoulburnLockQuestion();
        });
      } else if (this.soulburnFinale.phase === 'STEAL' && this.soulburnFinale.stealEndsAt && this.soulburnFinale.stealEndsAt > now) {
        this.scheduleRoundTimeout(this.soulburnFinale.stealEndsAt - now, () => {
          this.hostSoulburnCloseSteal();
        });
      }
    }
    this.pushToast('info', `↶ ĐÃ HOÀN TÁC: ${snap.label}`);
    this.emitChange();
    return { ok: true, data: { undoneLabel: snap.label } };
  }

  public hostAdjustScore(pairId: string, delta: number, absolute = false): AckResult {
    const pair = this.pairs[pairId];
    if (!pair) return { ok: false, error: 'Không thấy cặp.' };
    const prev = pair.score;
    const nextScore = absolute ? Math.round(delta) : Math.round(pair.score + delta);
    const diff = nextScore - prev;
    if (diff !== 0) {
      this.pushUndoSnapshot(
        absolute
          ? `Đặt điểm ${pair.name} = ${nextScore} SS`
          : `${pair.name} ${diff > 0 ? `+${diff}` : diff} SS`
      );
      pair.score = nextScore;
      this.pushToast(
        diff > 0 ? 'success' : 'warning',
        `${pair.name} ${diff > 0 ? `+${diff}` : diff} SS`,
        undefined,
        diff > 0 ? 'correct' : 'wrong'
      );
    }
    this.emitChange();
    return { ok: true };
  }

  public hostAssignFactions(mode: 'snake' | 'random'): AckResult {
    const list = Object.values(this.pairs);
    if (list.length === 0) return { ok: false, error: 'Chưa có cặp.' };
    if (mode === 'snake') {
      list.sort((a, b) => b.score - a.score);
      list.forEach((pair, idx) => {
        const block = Math.floor(idx / 2);
        const first = idx % 2 === 0;
        pair.faction = (block % 2 === 0 ? first : !first) ? 'covenant' : 'moonlight';
      });
    } else {
      [...list].sort(() => Math.random() - 0.5).forEach((pair, idx) => {
        pair.faction = idx % 2 === 0 ? 'covenant' : 'moonlight';
      });
    }
    this.pushToast('info', 'CHIA 2 PHE', 'COVENANT VS MOONLIGHT', 'start');
    this.emitChange();
    return { ok: true };
  }

  public hostSetPairFaction(pairId: string, faction: FactionId | null): AckResult {
    const pair = this.pairs[pairId];
    if (!pair) return { ok: false, error: 'Không thấy cặp.' };
    pair.faction = faction; this.emitChange(); return { ok: true };
  }

  public sendPairChat(playerId: string, text: string): AckResult<ChatMessage> {
    const player = this.players[playerId];
    if (!player?.pairId) return { ok: false, error: 'Cần vào cặp.' };
    const clean = text.trim().slice(0, 240);
    if (!clean) return { ok: false, error: 'Trống.' };
    const msg: ChatMessage = { id: genId('msg'), pairId: player.pairId, senderId: player.id, senderName: player.name, text: clean, timestamp: Date.now() };
    if (!this.pairChat[player.pairId]) this.pairChat[player.pairId] = [];
    this.pairChat[player.pairId].push(msg);
    if (this.pairChat[player.pairId].length > 80) this.pairChat[player.pairId] = this.pairChat[player.pairId].slice(-80);
    this.emitChange();
    return { ok: true, data: msg };
  }

  public sendAllChat(playerId: string, text: string): AckResult<AllChatMessage> {
    const player = this.players[playerId];
    if (!player) return { ok: false, error: 'Chưa vào phòng.' };
    const clean = text.trim().slice(0, 140);
    if (!clean) return { ok: false, error: 'Tin nhắn trống.' };
    const pair = player.pairId ? this.pairs[player.pairId] : null;
    const pal = getHeroPalette(pair?.avatar ?? player.avatar);
    const msg: AllChatMessage = {
      id: genId('all'),
      senderId: player.id,
      senderName: player.name,
      avatar: pair?.avatar ?? player.avatar,
      color: pair?.color ?? pal.color,
      pairName: pair?.name ?? null,
      text: clean,
      timestamp: Date.now(),
    };
    this.allChat.push(msg);
    if (this.allChat.length > 60) this.allChat = this.allChat.slice(-60);
    // Also pop a real-time speech bubble above the player's avatar in Lobby & Split/Steal!
    const bubbleText = clean.length > 44 ? `${clean.slice(0, 41)}...` : clean;
    const expiresAt = Date.now() + 5500;
    player.emote = { text: bubbleText, expiresAt };
    setTimeout(() => {
      const cur = this.players[playerId];
      if (cur?.emote && cur.emote.expiresAt <= Date.now()) {
        cur.emote = null;
        this.emitChange(false);
      }
    }, 5700);
    this.emitChange(false);
    return { ok: true, data: msg };
  }

  private clearPause(): void {
    this.paused = false;
    this.pausedAt = null;
    this.pausedRoundCb = null;
    this.pausedRoundRemainingMs = null;
    this.pausedTerritoryRemainingMs = null;
    this.pausedBombRemainingMs = null;
    this.pausedBombTargetRemainingMs.clear();
  }

  public hostSetRound(round: RoundType): AckResult {
    this.clearTerritoryTimer();
    this.clearBombTimer();
    this.clearRoundTimer();
    this.clearPause();
    if (this.round !== round) {
      this.recentToast = null;
    }
    this.round = round;
    if (round === 'TERRITORY' && !Object.values(this.pairs).some((p) => p.faction) && Object.keys(this.pairs).length > 0) {
      this.hostAssignFactions('snake');
    }
    if (round === 'GLASS_BRIDGE' && this.survivalCircle.circlePairIds.length === 0 && Object.keys(this.pairs).length > 0) {
      this.initSurvivalCircleForTopic(this.survivalCircle.topicIndex);
    }
    if (round === 'SPLIT_STEAL' && (this.splitSteal.status === 'SETUP' || !this.splitSteal.championPairId || !this.pairs[this.splitSteal.championPairId])) {
      const top = this.getSortedPairs()[0];
      if (top) this.splitSteal.championPairId = top.id;
    }
    if (round === 'FINISHED') {
      const top = this.getSortedPairs()[0];
      this.pushToast(
        'dual',
        '🏆 CÔNG BỐ TRAO GIẢI!',
        top ? `Chúc mừng Nhà Vô Địch ${top.name} (${top.score.toLocaleString()} SS)!` : 'Chúc mừng tất cả các đội chơi!',
        'victory'
      );
    }
    this.emitChange();
    return { ok: true };
  }

  public hostSetPaused(paused: boolean): void {
    if (paused === this.paused) return;
    const now = Date.now();
    this.paused = paused;
    if (paused) {
      this.pausedAt = now;
      if (this.roundTimer && this.roundTimerCb && this.roundTimerEndsAt) {
        this.pausedRoundRemainingMs = Math.max(500, this.roundTimerEndsAt - now);
        this.pausedRoundCb = this.roundTimerCb;
        clearTimeout(this.roundTimer);
        this.roundTimer = null;
        this.roundTimerCb = null;
        this.roundTimerEndsAt = null;
      }
      if (this.territoryEndTimer && this.territory.phase === 'BLITZ' && this.territory.endsAt) {
        this.pausedTerritoryRemainingMs = Math.max(500, this.territory.endsAt - now);
        clearTimeout(this.territoryEndTimer);
        this.territoryEndTimer = null;
      }
      if (this.bombEndTimer && this.bombPass.phase === 'ACTIVE' && this.bombPass.endsAt) {
        this.pausedBombRemainingMs = Math.max(500, this.bombPass.endsAt - now);
        clearTimeout(this.bombEndTimer);
        this.bombEndTimer = null;
      }
      if (this.bombPass.phase === 'ACTIVE') {
        this.pausedBombTargetRemainingMs.clear();
        for (const [bombId, t] of this.bombTargetTimers.entries()) {
          const b = this.bombPass.bombs.find((x) => x.id === bombId);
          if (b && b.targetSelectEndsAt) {
            this.pausedBombTargetRemainingMs.set(bombId, {
              fromPairId: b.holderPairId,
              remainingMs: Math.max(300, b.targetSelectEndsAt - now),
            });
          }
          clearTimeout(t);
        }
        this.bombTargetTimers.clear();
      }
      this.pushToast('warning', '⏸️ MC ĐÃ TẠM DỪNG', 'Đang tạm khóa đồng hồ vòng chơi.', 'lock');
    } else {
      const delta = this.pausedAt ? Math.max(0, now - this.pausedAt) : 0;
      this.pausedAt = null;
      if (delta > 0) {
        if (this.quiz.status === 'OPEN' && this.quiz.endsAt) { this.quiz.endsAt += delta; if (this.quiz.startedAt) this.quiz.startedAt += delta; }
        if (this.obstacle.activeRowIndex !== null && this.obstacle.endsAt) { this.obstacle.endsAt += delta; if (this.obstacle.startedAt) this.obstacle.startedAt += delta; }
        if (this.territory.phase === 'BLITZ' && this.territory.endsAt) { this.territory.endsAt += delta; if (this.territory.startedAt) this.territory.startedAt += delta; }
        if (this.videoRush.status === 'PLAYING' && this.videoRush.endsAt) { this.videoRush.endsAt += delta; if (this.videoRush.startedAt) this.videoRush.startedAt += delta; }
        if (this.bombPass.phase === 'ACTIVE') {
          if (this.bombPass.endsAt) this.bombPass.endsAt += delta;
          if (this.bombPass.startedAt) this.bombPass.startedAt += delta;
          for (const b of this.bombPass.bombs) {
            if (b.holdExpiresAt) b.holdExpiresAt += delta;
            if (b.heldSince) b.heldSince += delta;
            if (b.targetSelectEndsAt) b.targetSelectEndsAt += delta;
          }
          this.syncBombLegacyFields();
        }
        if (this.greedFeast.endsAt) { this.greedFeast.endsAt += delta; if (this.greedFeast.startedAt) this.greedFeast.startedAt += delta; }
        if (this.survivalCircle.phase === 'RUNNING' && this.survivalCircle.turnEndsAt) { this.survivalCircle.turnEndsAt += delta; if (this.survivalCircle.turnStartedAt) this.survivalCircle.turnStartedAt += delta; }
        if (this.soulburnFinale.phase === 'QUESTION_OPEN' && this.soulburnFinale.endsAt) { this.soulburnFinale.endsAt += delta; if (this.soulburnFinale.startedAt) this.soulburnFinale.startedAt += delta; }
        if (this.soulburnFinale.phase === 'STEAL' && this.soulburnFinale.stealEndsAt) { this.soulburnFinale.stealEndsAt += delta; }
        if (this.splitSteal.status === 'DEBATING' && this.splitSteal.endsAt) { this.splitSteal.endsAt += delta; if (this.splitSteal.startedAt) this.splitSteal.startedAt += delta; }
      }
      if (this.pausedRoundCb && this.pausedRoundRemainingMs !== null) {
        const cb = this.pausedRoundCb;
        const rem = this.pausedRoundRemainingMs;
        this.pausedRoundCb = null;
        this.pausedRoundRemainingMs = null;
        this.scheduleRoundTimeout(rem, cb);
      }
      if (this.pausedTerritoryRemainingMs !== null) {
        const rem = this.pausedTerritoryRemainingMs;
        this.pausedTerritoryRemainingMs = null;
        if (this.round === 'TERRITORY' && this.territory.phase === 'BLITZ') {
          this.territoryEndTimer = setTimeout(() => { if (this.territory.phase === 'BLITZ') this.hostTerritoryFinishBlitz(); }, rem + 250);
        }
      }
      if (this.pausedBombRemainingMs !== null) {
        const rem = this.pausedBombRemainingMs;
        this.pausedBombRemainingMs = null;
        if (this.round === 'BOMB_PASS' && this.bombPass.phase === 'ACTIVE') {
          this.bombEndTimer = setTimeout(() => { if (this.round === 'BOMB_PASS' && this.bombPass.phase === 'ACTIVE') this.hostBombFinish(); }, rem + 250);
        }
      }
      if (this.pausedBombTargetRemainingMs.size > 0) {
        for (const [bombId, info] of this.pausedBombTargetRemainingMs.entries()) {
          const t = setTimeout(() => {
            this.bombTargetTimers.delete(bombId);
            this.finalizeBombPass(bombId, info.fromPairId, null);
          }, info.remainingMs);
          this.bombTargetTimers.set(bombId, t);
        }
        this.pausedBombTargetRemainingMs.clear();
      }
      this.pushToast('success', '▶️ TIẾP TỤC TRÒ CHƠI', undefined, 'start');
    }
    this.emitChange();
  }

  public hostSetRoomConfig(roomCode?: string, webhookUrl?: string): AckResult {
    if (roomCode !== undefined) {
      const clean = roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
      if (clean.length < 3) return { ok: false, error: 'Tối thiểu 3 ký tự.' };
      this.roomCode = clean;
    }
    if (webhookUrl !== undefined) this.webhookUrl = webhookUrl.trim();
    this.emitChange();
    return { ok: true };
  }

  public hostResetGame(keepPlayersAndPairs: boolean): AckResult {
    this.round = 'LOBBY'; this.clearPause();
    this.lastSummon = null; this.recentToast = null; this.cheers = []; this.undoStack = [];
    if (keepPlayersAndPairs) {
      for (const pair of Object.values(this.pairs)) { pair.score = 0; pair.faction = null; pair.stats = this.emptyStats(); }
      this.pairChat = {};
      this.initRoundStates();
      this.emitChange();
    } else {
      if (this.saveTimer) { clearTimeout(this.saveTimer); this.saveTimer = null; }
      this.players = {}; this.pairs = {}; this.pairChat = {}; this.allChat = [];
      if (this.enablePersistence) clearSnapshot();
      this.initRoundStates();
      this.emitChange(false);
    }
    return { ok: true };
  }

  // ==========================================
  // R1: QUIZ (Run-to-Zone + Dual Attack + 15% ER + Auto Countdown)
  // ==========================================

  public hostQuizSelect(index: number): AckResult {
    if (!this.content.quizQuestions[index]) return { ok: false, error: 'Sai index.' };
    this.clearRoundTimer();
    this.round = 'QUIZ';
    this.quiz = { questionIndex: index, status: 'IDLE', startedAt: null, endsAt: null, submissions: {}, results: [], optionCounts: [0, 0, 0, 0] };
    return this.hostQuizOpen();
  }

  public hostQuizOpen(): AckResult {
    const q = this.content.quizQuestions[this.quiz.questionIndex];
    if (!q) return { ok: false, error: 'Không có câu.' };
    const now = Date.now();
    const durMs = Math.max(5, q.timeLimitSec) * 1000;
    this.clearPause();
    this.round = 'QUIZ'; this.quiz.status = 'OPEN'; this.quiz.startedAt = now;
    this.quiz.endsAt = now + durMs; this.quiz.submissions = {}; this.quiz.results = []; this.quiz.optionCounts = [0, 0, 0, 0];
    this.pushToast('info', `CÂU #${this.quiz.questionIndex + 1} BẮT ĐẦU!`, `Chạy vào ô A / B / C / D trong ${q.timeLimitSec}s!`, 'start');
    this.scheduleRoundTimeout(durMs + 200, () => {
      if (this.round === 'QUIZ' && this.quiz.status === 'OPEN') {
        this.hostQuizReveal();
      }
    });
    this.emitChange(); return { ok: true };
  }

  public hostQuizLock(): AckResult {
    this.clearRoundTimer();
    this.quiz.status = 'LOCKED'; this.quiz.endsAt = null; this.emitChange(); return { ok: true };
  }

  public playerSubmitQuiz(playerId: string, optionIndex: number): AckResult {
    if (this.paused) return { ok: false, error: 'Trò chơi đang tạm dừng.' };
    if (this.round !== 'QUIZ' || this.quiz.status !== 'OPEN') return { ok: false, error: 'Chưa mở câu.' };
    if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3) return { ok: false, error: 'Đáp án không hợp lệ.' };
    const player = this.players[playerId];
    if (!player?.pairId) return { ok: false, error: 'Chưa có cặp.' };
    const pos = quadrantCenter(optionIndex);
    player.x = pos.x; player.y = pos.y;
    this.quiz.submissions[playerId] = { playerId, pairId: player.pairId, optionIndex, submittedAt: Date.now() };
    this.emitChange(false);
    return { ok: true };
  }

  public hostQuizReveal(): AckResult {
    this.clearRoundTimer();
    const q = this.content.quizQuestions[this.quiz.questionIndex];
    if (!q || this.quiz.status === 'REVEALED') return { ok: true };
    const counts: [number, number, number, number] = [0, 0, 0, 0];
    for (const s of Object.values(this.quiz.submissions)) if (s.optionIndex >= 0 && s.optionIndex <= 3) counts[s.optionIndex]++;
    const dur = Math.max(1000, q.timeLimitSec * 1000);
    const start = this.quiz.startedAt ?? Date.now() - dur;
    const results: QuizPairResult[] = [];

    for (const pair of Object.values(this.pairs)) {
      const members = pair.memberIds.map((id) => this.players[id]).filter(Boolean);
      const mA = members.find((m) => m.slot === 'A') ?? members[0];
      const mB = members.find((m) => m.slot === 'B') ?? (members[1] !== mA ? members[1] : undefined);
      const sA = mA ? this.quiz.submissions[mA.id] : undefined;
      const sB = mB ? this.quiz.submissions[mB.id] : undefined;
      const okA = sA?.optionIndex === q.correctIndex;
      const okB = sB?.optionIndex === q.correctIndex;
      const wrongA = Boolean(sA && !okA);
      const wrongB = Boolean(sB && !okB);
      const correctCount = (okA ? 1 : 0) + (okB ? 1 : 0);
      const dualAttack = okA && okB;
      // 1 trả lời đúng + 1 trả lời sai -> trừ 50% điểm câu đó!
      const oneRightOneWrong = correctCount === 1 && (wrongA || wrongB);
      const fifteenPercentER = oneRightOneWrong;
      const speedBonus = 0;
      const pointsAwarded =
        correctCount === 0
          ? 0
          : oneRightOneWrong
          ? Math.round(q.points * 0.5)
          : q.points;
      if (dualAttack) pair.stats.dualAttacks = (pair.stats.dualAttacks ?? 0) + 1;
      if (fifteenPercentER) pair.stats.fifteenPercentER = (pair.stats.fifteenPercentER ?? 0) + 1;
      pair.score += pointsAwarded;
      results.push({ pairId: pair.id, pairName: pair.name, correctCount, dualAttack, fifteenPercentER, pointsAwarded, speedBonus, chosenByA: sA?.optionIndex, chosenByB: sB?.optionIndex });
    }
    results.sort((a, b) => b.pointsAwarded - a.pointsAwarded);
    this.quiz.optionCounts = counts; this.quiz.results = results; this.quiz.status = 'REVEALED'; this.quiz.endsAt = null;
    const correctPairs = results.filter((r) => r.pointsAwarded > 0);
    const topStr = correctPairs.length > 0 ? ` • ${correctPairs.length} đội đúng` : ' • 0 đội đúng';
    this.pushToast(
      correctPairs.length > 0 ? 'success' : 'warning',
      'KẾT QUẢ',
      `Đáp án đúng: ${['A', 'B', 'C', 'D'][q.correctIndex]} — ${q.options[q.correctIndex]}${topStr}`,
      correctPairs.length > 0 ? 'correct' : 'wrong'
    );
    this.emitChange(); return { ok: true };
  }

  // ==========================================
  // R2: OLYMPIA — VƯỢT CHƯỚNG NGẠI VẬT (Crossword Rows + 4-Piece Picture + Central Keyword)
  // ==========================================

  private getCurrentObstacleBonus(): number {
    const p = this.content.obstacles[this.obstacle.puzzleIndex];
    if (!p) return 0;
    const revealedCount = this.obstacle.rows.filter((r) => r.status === 'REVEALED').length;
    return Math.max(150, p.mainBonusPoints - revealedCount * 50);
  }

  private getActivePartner(player: Player): Player | null {
    if (!player.pairId) return null;
    const pair = this.pairs[player.pairId];
    if (!pair) return null;
    const partnerId = pair.memberIds.find((id) => id !== player.id);
    const partner = partnerId ? this.players[partnerId] : undefined;
    return partner && partner.connected ? partner : null;
  }

  private assignBombPairCursors(pairId: string): void {
    const pair = this.pairs[pairId];
    if (!pair) return;
    if (!this.bombPass.playerCursors) this.bombPass.playerCursors = {};
    const members = pair.memberIds
      .map((id) => this.players[id])
      .filter((p): p is Player => Boolean(p))
      .sort((a, b) => (a.slot === 'A' ? -1 : b.slot === 'A' ? 1 : 0));
    const qLen = Math.max(1, this.content.bombPass.questions.length);
    members.forEach((m, idx) => {
      this.bombPass.playerCursors![m.id] = (this.bombPass.questionCursor + idx) % qLen;
    });
    this.bombPass.questionCursor = (this.bombPass.questionCursor + Math.max(1, members.length)) % qLen;
  }

  public hostObstacleSelect(puzzleIndex: number): AckResult {
    const p = this.content.obstacles[puzzleIndex]; if (!p) return { ok: false, error: 'Sai index.' };
    this.clearRoundTimer();
    this.round = 'OBSTACLE';
    this.obstacle = {
      puzzleIndex, activeRowIndex: null, startedAt: null, endsAt: null, durationSec: null,
      rows: p.rows.map((_, idx) => ({ rowIndex: idx, status: 'HIDDEN', submissions: {}, drafts: {}, fastestPairId: null })),
      activeBuzz: null, pendingBuzzes: {}, lockedBuzzPairIds: [], keywordSolvedByPairId: null, keywordSolvedText: null, keywordRevealed: false,
    };
    this.emitChange(); return { ok: true };
  }

  public hostObstacleOpenRow(rowIndex: number): AckResult {
    const rc = this.content.obstacles[this.obstacle.puzzleIndex]?.rows[rowIndex];
    const rs = this.obstacle.rows[rowIndex];
    if (!rc || !rs) return { ok: false, error: 'Hàng lỗi.' };
    const now = Date.now();
    const limitSec = rc.timeLimitSec ?? 25;
    const durMs = limitSec * 1000;
    this.clearPause();
    this.round = 'OBSTACLE';
    this.obstacle.activeRowIndex = rowIndex;
    rs.status = 'OPEN';
    this.obstacle.startedAt = now;
    this.obstacle.durationSec = limitSec;
    this.obstacle.endsAt = now + durMs;
    this.pushToast('info', `HÀNG NGANG #${rowIndex + 1}`, `${rc.answer.replace(/\s+/g, '').length} chữ cái • ${limitSec} giây!`, 'start');
    this.scheduleRoundTimeout(durMs + 200, () => {
      if (this.round === 'OBSTACLE' && this.obstacle.activeRowIndex === rowIndex && this.obstacle.rows[rowIndex]?.status === 'OPEN') {
        this.hostObstacleRevealRow(rowIndex);
      }
    });
    this.emitChange(); return { ok: true };
  }

  public hostObstacleLockRow(rowIndex: number): AckResult {
    this.clearRoundTimer();
    const rs = this.obstacle.rows[rowIndex]; if (!rs) return { ok: false, error: 'Hàng lỗi.' };
    if (rs.status === 'OPEN') rs.status = 'LOCKED';
    this.obstacle.endsAt = null;
    this.emitChange(); return { ok: true };
  }

  public playerSubmitObstacleRow(playerId: string, rowIndex: number, text: string): AckResult {
    const player = this.players[playerId];
    const rc = this.content.obstacles[this.obstacle.puzzleIndex]?.rows[rowIndex];
    const rs = this.obstacle.rows[rowIndex];
    if (this.round !== 'OBSTACLE' || !player?.pairId || !rc || !rs || rs.status !== 'OPEN') return { ok: false, error: 'Hàng chưa mở.' };
    if (this.paused) return { ok: false, error: 'Trò chơi đang tạm dừng.' };
    if (rs.submissions[player.pairId]) return { ok: false, error: 'Đội bạn đã chốt đáp án hàng này rồi!' };
    const clean = text.trim().slice(0, 80); if (!clean) return { ok: false, error: 'Nhập đáp án!' };
    const now = Date.now();
    if (!rs.drafts) rs.drafts = {};
    rs.drafts[playerId] = { text: clean, updatedAt: now, name: player.name };

    const partner = this.getActivePartner(player);
    const partnerDraft = partner ? rs.drafts[partner.id] : undefined;
    const agreed = !partner || (Boolean(partnerDraft) && normalizeText(clean) === normalizeText(partnerDraft!.text));

    if (agreed) {
      rs.submissions[player.pairId] = {
        pairId: player.pairId,
        text: clean,
        submittedAt: now,
        submittedBy: partner ? `${player.name} & ${partner.name}` : player.name,
        autoMatched: isAnswerMatch(clean, rc.acceptedAnswers, rc.answer),
        verdict: 'PENDING',
        pointsAwarded: 0,
      };
      player.emote = { text: partner ? 'ĐỒNG LÒNG CHỐT!' : 'ĐÃ CHỐT!', expiresAt: now + 2200 };
    } else {
      player.emote = {
        text: partnerDraft ? 'LỆCH ĐÁP ÁN!' : 'CHỜ ĐỒNG ĐỘI...',
        expiresAt: now + 2000,
      };
    }
    this.emitChange();
    return { ok: true };
  }

  public hostObstacleGradeSubmission(rowIndex: number, pairId: string, correct: boolean): AckResult {
    const rc = this.content.obstacles[this.obstacle.puzzleIndex]?.rows[rowIndex];
    const rs = this.obstacle.rows[rowIndex];
    const sub = rs?.submissions[pairId];
    const pair = this.pairs[pairId];
    if (!rc || !rs || !sub || !pair) return { ok: false, error: 'Không thấy.' };
    if (sub.pointsAwarded) { pair.score -= sub.pointsAwarded; sub.pointsAwarded = 0; }
    sub.verdict = correct ? 'CORRECT' : 'WRONG';
    if (correct) { sub.pointsAwarded = rc.points; pair.score += rc.points; }
    // Recalculate +30 SS fastest-pair bonus cleanly if row is already revealed
    if (rs.status === 'REVEALED') {
      const prevFastest = rs.fastestPairId;
      if (prevFastest && rs.submissions[prevFastest] && this.pairs[prevFastest] && rs.submissions[prevFastest].pointsAwarded > rc.points) {
        rs.submissions[prevFastest].pointsAwarded -= 30;
        this.pairs[prevFastest].score -= 30;
      }
      const nextFastest = Object.entries(rs.submissions)
        .filter(([, s]) => s.verdict === 'CORRECT')
        .sort((a, b) => a[1].submittedAt - b[1].submittedAt)[0]?.[0] ?? null;
      rs.fastestPairId = nextFastest;
      if (nextFastest && rs.submissions[nextFastest] && this.pairs[nextFastest]) {
        rs.submissions[nextFastest].pointsAwarded += 30;
        this.pairs[nextFastest].score += 30;
      }
    }
    this.pushToast(
      correct ? 'success' : 'warning',
      correct ? `✓ ${pair.name} +${rc.points} SS` : `✗ ${pair.name} SAI`,
      `Hàng ngang #${rowIndex + 1}`,
      correct ? 'correct' : 'wrong'
    );
    this.emitChange(); return { ok: true };
  }

  public hostObstacleRevealRow(rowIndex: number): AckResult {
    this.clearRoundTimer();
    const rc = this.content.obstacles[this.obstacle.puzzleIndex]?.rows[rowIndex];
    const rs = this.obstacle.rows[rowIndex];
    if (!rc || !rs) return { ok: false, error: 'Hàng lỗi.' };

    const correctSubs = Object.entries(rs.submissions)
      .filter(([, sub]) => (sub.verdict === 'PENDING' ? sub.autoMatched : sub.verdict === 'CORRECT'))
      .sort((a, b) => a[1].submittedAt - b[1].submittedAt);

    const fastestPairId = correctSubs[0]?.[0] ?? null;
    rs.fastestPairId = fastestPairId;

    for (const [pairId, sub] of Object.entries(rs.submissions)) {
      if (sub.verdict === 'PENDING') {
        const pair = this.pairs[pairId];
        if (sub.autoMatched && pair) {
          const speedBonus = pairId === fastestPairId ? 30 : 0;
          sub.verdict = 'CORRECT';
          sub.pointsAwarded = rc.points + speedBonus;
          pair.score += sub.pointsAwarded;
        } else {
          sub.verdict = 'WRONG';
          sub.pointsAwarded = 0;
        }
      }
    }
    rs.status = 'REVEALED';
    rs.revealedAnswer = rc.answer;
    this.obstacle.endsAt = null;
    const fastName = fastestPairId ? this.pairs[fastestPairId]?.name : null;
    this.pushToast(
      correctSubs.length > 0 ? 'success' : 'warning',
      `LẬT HÀNG #${rowIndex + 1}: ${rc.answer.toUpperCase()}`,
      fastName ? `Nhanh nhất: ${fastName} (+30 SS) • Đã mở mảnh ảnh #${rowIndex + 1}!` : `Đã mở mảnh ảnh gợi ý #${rowIndex + 1}!`,
      correctSubs.length > 0 ? 'correct' : 'wrong'
    );
    this.emitChange(); return { ok: true };
  }

  public playerBuzzObstacleKeyword(playerId: string, guessText?: string): AckResult {
    if (this.paused) return { ok: false, error: 'Trò chơi đang tạm dừng.' };
    const p = this.content.obstacles[this.obstacle.puzzleIndex];
    if (this.round !== 'OBSTACLE' || !p || this.obstacle.keywordRevealed) return { ok: false, error: 'Đã khóa.' };
    const player = this.players[playerId]; const pair = player?.pairId ? this.pairs[player.pairId] : null;
    if (!player || !pair || this.obstacle.lockedBuzzPairIds.includes(pair.id) || this.obstacle.activeBuzz) return { ok: false, error: 'Không bấm được.' };
    const cleanGuess = guessText?.trim().slice(0, 80) || undefined;
    const now = Date.now();
    const partner = this.getActivePartner(player);
    if (!this.obstacle.pendingBuzzes) this.obstacle.pendingBuzzes = {};
    const pending = this.obstacle.pendingBuzzes[pair.id];

    if (partner && (!pending || pending.playerId === player.id)) {
      this.obstacle.pendingBuzzes[pair.id] = {
        playerId: player.id,
        playerName: player.name,
        guessText: cleanGuess,
        requestedAt: now,
      };
      player.emote = { text: 'CHỜ BẤM CHUÔNG!', expiresAt: now + 3500 };
      this.emitChange();
      return { ok: true };
    }

    const finalGuess = cleanGuess || pending?.guessText;
    delete this.obstacle.pendingBuzzes[pair.id];
    const autoMatched = finalGuess ? isAnswerMatch(finalGuess, p.acceptedKeywords, p.mainKeyword) : false;
    this.obstacle.activeBuzz = {
      pairId: pair.id,
      pairName: pair.name,
      playerName: partner ? `${pending?.playerName ?? partner.name} & ${player.name}` : player.name,
      buzzedAt: now,
      answerText: finalGuess,
      autoMatched,
    };
    player.emote = { text: 'CHUÔNG CNV!', expiresAt: now + 3500 };
    this.pushToast('warning', '🔔 TÍN HIỆU TRẢ LỜI CHƯỚNG NGẠI VẬT!', `${pair.name}${finalGuess ? `: "${finalGuess}"` : ''}`, 'buzz');
    this.emitChange(); return { ok: true };
  }

  public playerObstacleBuzzDraft(playerId: string, guessText: string): void {
    if (this.paused) return;
    const p = this.content.obstacles[this.obstacle.puzzleIndex];
    const buzz = this.obstacle.activeBuzz;
    if (this.round !== 'OBSTACLE' || !p || this.obstacle.keywordRevealed || !buzz) return;
    const player = this.players[playerId];
    if (!player?.pairId || player.pairId !== buzz.pairId) return;
    const cleaned = String(guessText ?? '').slice(0, 80);
    const nextText = cleaned.trim().length > 0 ? cleaned : undefined;
    if (buzz.answerText !== nextText) {
      buzz.answerText = nextText;
      buzz.autoMatched = nextText ? isAnswerMatch(nextText.trim(), p.acceptedKeywords, p.mainKeyword) : false;
      this.emitChange(false);
    }
  }

  public playerSubmitObstacleKeywordAnswer(playerId: string, guessText: string): AckResult {
    if (this.paused) return { ok: false, error: 'Trò chơi đang tạm dừng.' };
    const p = this.content.obstacles[this.obstacle.puzzleIndex];
    const buzz = this.obstacle.activeBuzz;
    if (this.round !== 'OBSTACLE' || !p || this.obstacle.keywordRevealed || !buzz) {
      return { ok: false, error: 'Hiện không ở lượt trả lời CNV.' };
    }
    const player = this.players[playerId];
    if (!player?.pairId || player.pairId !== buzz.pairId) {
      return { ok: false, error: 'Không phải lượt đội bạn.' };
    }
    const cleanGuess = String(guessText ?? '').trim().slice(0, 80);
    if (!cleanGuess) return { ok: false, error: 'Vui lòng nhập từ khóa trước khi gửi!' };
    buzz.answerText = cleanGuess;
    buzz.autoMatched = isAnswerMatch(cleanGuess, p.acceptedKeywords, p.mainKeyword);
    this.emitChange();
    return { ok: true };
  }

  public hostObstacleJudgeKeywordBuzz(correct: boolean): AckResult {
    const p = this.content.obstacles[this.obstacle.puzzleIndex];
    const buzz = this.obstacle.activeBuzz;
    if (!p || !buzz) return { ok: false, error: 'Không ai bấm.' };
    const pair = this.pairs[buzz.pairId];
    if (correct && pair) {
      this.clearRoundTimer();
      const bonus = this.getCurrentObstacleBonus();
      pair.score += bonus; pair.stats.buzzWins++;
      this.obstacle.keywordSolvedByPairId = pair.id;
      this.obstacle.keywordSolvedText = p.mainKeyword;
      this.obstacle.keywordRevealed = true;
      this.obstacle.activeBuzz = null;
      this.obstacle.endsAt = null;
      this.obstacle.rows.forEach((r, i) => { r.status = 'REVEALED'; r.revealedAnswer = p.rows[i]?.answer; });
      this.pushToast('dual', '🎉 VƯỢT CHƯỚNG NGẠI VẬT THÀNH CÔNG!', `${pair.name} +${bonus} SS — "${p.mainKeyword}"`, 'victory');
    } else {
      this.obstacle.lockedBuzzPairIds.push(buzz.pairId);
      this.obstacle.activeBuzz = null;
      this.pushToast('er', 'SAI CHƯỚNG NGẠI VẬT!', `${buzz.pairName} bị khóa quyền bấm chuông câu này!`, 'wrong');
    }
    this.emitChange(); return { ok: true };
  }

  public hostObstacleRevealKeyword(): AckResult {
    this.clearRoundTimer();
    const p = this.content.obstacles[this.obstacle.puzzleIndex]; if (!p) return { ok: false, error: 'Lỗi.' };
    this.obstacle.keywordRevealed = true; this.obstacle.keywordSolvedText = p.mainKeyword; this.obstacle.activeBuzz = null; this.obstacle.endsAt = null;
    this.obstacle.rows.forEach((r, i) => { r.status = 'REVEALED'; r.revealedAnswer = p.rows[i]?.answer; });
    this.pushToast('info', 'CHƯỚNG NGẠI VẬT:', p.mainKeyword, 'correct');
    this.emitChange(); return { ok: true };
  }

  // ==========================================
  // R3: CONTINUOUS AUTO-PAINT TERRITORY BLITZ (14x8 = 112 Tiles for ~30 Players!)
  // ==========================================

  private autoSelectTerritoryTile(
    faction: FactionId,
    allowSteal: boolean,
    anchorX?: number,
    anchorY?: number
  ): TerritoryTile | null {
    const grid = this.territory.grid;
    const cols = this.content.territory.cols;
    const rows = this.content.territory.rows;
    const owned = grid.filter((t) => t.ownerFaction === faction);

    // If faction somehow owns 0 tiles, re-anchor at its home edge near the vertical center
    if (owned.length === 0) {
      const homeX = faction === 'covenant' ? 0 : cols - 1;
      const midY = (rows - 1) / 2;
      const edgeTiles = grid.filter((t) => t.x === homeX && t.ownerFaction !== faction);
      if (edgeTiles.length > 0) {
        edgeTiles.sort((a, b) => Math.abs(a.y - midY) - Math.abs(b.y - midY));
        return edgeTiles[0];
      }
    }

    // Strictly expand via orthogonally adjacent frontier tiles (distance === 1)
    const ownedSet = new Set(owned.map((o) => `${o.x},${o.y}`));
    const isAdjacentToOwned = (t: TerritoryTile) =>
      ownedSet.has(`${t.x - 1},${t.y}`) ||
      ownedSet.has(`${t.x + 1},${t.y}`) ||
      ownedSet.has(`${t.x},${t.y - 1}`) ||
      ownedSet.has(`${t.x},${t.y + 1}`);

    const adjNeutral = grid.filter((t) => t.ownerFaction === null && isAdjacentToOwned(t));
    const adjEnemy = grid.filter((t) => t.ownerFaction !== null && t.ownerFaction !== faction && isAdjacentToOwned(t));

    // Nếu giáp đất đối thủ thì tô đè cướp thẳng luôn (không cần tích chuỗi!)
    const pool =
      adjEnemy.length > 0 && (adjNeutral.length === 0 || Math.random() < 0.72)
        ? adjEnemy
        : adjNeutral.length > 0
        ? adjNeutral
        : adjEnemy;

    if (pool.length === 0) return null;

    const score = (t: TerritoryTile) => {
      let s = t.special === 'FORTRESS' ? 24 : t.special === 'SHRINE' ? 16 : t.special === 'PINE' ? 10 : 0;
      // Prefer expanding near the player's current position so avatars advance smoothly step-by-step
      if (anchorX !== undefined && anchorY !== undefined) {
        const dist = Math.abs(t.x - anchorX) + Math.abs(t.y - anchorY);
        s += Math.max(0, 26 - dist * 4);
      }
      // Slight preference for compact expansion (more owned neighbors = cleaner wavefront)
      let adjOwnedCount = 0;
      if (ownedSet.has(`${t.x - 1},${t.y}`)) adjOwnedCount++;
      if (ownedSet.has(`${t.x + 1},${t.y}`)) adjOwnedCount++;
      if (ownedSet.has(`${t.x},${t.y - 1}`)) adjOwnedCount++;
      if (ownedSet.has(`${t.x},${t.y + 1}`)) adjOwnedCount++;
      s += adjOwnedCount * 6;
      return s + Math.random() * 14;
    };

    pool.sort((a, b) => score(b) - score(a));
    return pool[0];
  }

  public hostTerritoryStartBlitz(): AckResult {
    this.clearTerritoryTimer();
    this.clearRoundTimer();
    this.clearPause();
    this.round = 'TERRITORY';
    if (!Object.values(this.pairs).some((p) => p.faction) && Object.keys(this.pairs).length > 0) this.hostAssignFactions('snake');
    const now = Date.now();
    const durMs = Math.max(10, this.content.territory.blitzDurationSec) * 1000;
    this.territory = {
      phase: 'BLITZ', startedAt: now, endsAt: now + durMs,
      grid: createTerritoryGrid(this.content.territory.cols, this.content.territory.rows),
      playerProgress: {}, feed: [], summary: null, scored: false,
    };
    this.pushToast('dual', 'BLITZ TÔ ĐỊA HÌNH 112 Ô!', `${this.content.territory.blitzDurationSec}s KHÔNG DỪNG — 20s CUỐI X2 Ô!`, 'start');
    this.territoryEndTimer = setTimeout(() => { if (this.territory.phase === 'BLITZ') this.hostTerritoryFinishBlitz(); }, durMs + 250);
    this.emitChange(); return { ok: true };
  }

  private getTerritorySeedOffset(playerId: string, qLen: number): number {
    if (qLen <= 0) return 0;
    return Math.abs(playerId.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)) % qLen;
  }

  private normalizeRound8MediaUrl(mf?: string): string | undefined {
    if (!mf) return undefined;
    const clean = mf.trim().replace(/^\/+/, '');
    if (!clean) return undefined;
    if (clean.startsWith('http://') || clean.startsWith('https://')) return clean;
    const v = getMediaFileMtimeMs(clean);
    return v > 0 ? `/${clean}?v=${v}` : `/${clean}`;
  }

  public getSoulburnQuestionPreviewList() {
    const sbCfg = this.getSoulburnConfig();
    const usedSet = new Set(this.soulburnFinale.usedQuestionIds);
    return sbCfg.questions.map((q) => ({
      id: q.id,
      tier: q.tier,
      category: q.category ?? '',
      prompt: q.prompt,
      answer: q.answer,
      acceptedAnswers: q.acceptedAnswers ?? [],
      hint: q.hint ?? '',
      hostNote: q.hostNote ?? '',
      mediaType: q.mediaType ?? 'none',
      mediaUrl: this.normalizeRound8MediaUrl(q.mediaFile),
      revealUrl: this.normalizeRound8MediaUrl(q.revealFile),
      timeLimitSec: q.timeLimitSec ?? sbCfg.tierTimeLimitSec[q.tier] ?? 15,
      needsHostReview: Boolean(q.needsHostReview),
      used: usedSet.has(q.id),
    }));
  }

  public playerAnswerTerritoryBlitz(
    playerId: string,
    optionIndex: number
  ): AckResult<{ correct: boolean; tilesPainted: number; streak: number; stolen: boolean }> {
    if (this.paused) return { ok: false, error: 'Trò chơi đang tạm dừng.' };
    if (this.round !== 'TERRITORY' || this.territory.phase !== 'BLITZ') return { ok: false, error: 'Chưa mở.' };
    const player = this.players[playerId]; const pair = player?.pairId ? this.pairs[player.pairId] : null;
    if (!player || !pair?.faction) return { ok: false, error: 'Chưa có phe.' };
    const qs = this.content.territory.questions; if (!qs.length) return { ok: false, error: 'Thiếu câu hỏi.' };
    const now = Date.now();
    if (!this.territory.playerProgress[playerId]) {
      const seedOffset = this.getTerritorySeedOffset(playerId, qs.length);
      this.territory.playerProgress[playerId] = { questionCursor: seedOffset, streak: 0, correctCount: 0, wrongCount: 0, cooldownUntil: 0 };
    }
    const prog: TerritoryPlayerProgress = this.territory.playerProgress[playerId];
    if (now < prog.cooldownUntil) return { ok: false, error: 'Đang hồi chiêu 1.5s!' };
    const q = qs[prog.questionCursor % qs.length];
    prog.questionCursor++;

    if (optionIndex === q.correctIndex) {
      prog.streak++; prog.correctCount++;
      const isFrenzy = Boolean(this.territory.endsAt && this.territory.endsAt - now <= 20000);
      const tilesToPaint = 1 + (isFrenzy ? 1 : 0);
      let lastTile: TerritoryTile | null = null; let anyStolen = false;
      let actualPainted = 0;
      let anchorX = Math.floor((player.x / 100) * this.content.territory.cols);
      let anchorY = Math.floor((player.y / 100) * this.content.territory.rows);
      for (let i = 0; i < tilesToPaint; i++) {
        const target = this.autoSelectTerritoryTile(pair.faction, true, anchorX, anchorY);
        if (!target) break;
        if (target.ownerFaction && target.ownerFaction !== pair.faction) anyStolen = true;
        target.ownerFaction = pair.faction; target.paintedByPairId = pair.id; target.lastPaintedAt = now;
        pair.stats.tilesPainted++; actualPainted++; lastTile = target;
        anchorX = target.x; anchorY = target.y;
      }
      if (lastTile && actualPainted > 0) {
        pair.score += TERRITORY_TILE_SCORE * actualPainted;
        player.x = ((lastTile.x + 0.5) / this.content.territory.cols) * 100;
        player.y = ((lastTile.y + 0.5) / this.content.territory.rows) * 100;
        player.emote = { text: anyStolen ? `⚔️ TÔ ĐÈ +${actualPainted}!` : isFrenzy ? `FRENZY +${actualPainted}!` : `+${actualPainted} Ô!`, expiresAt: now + 1800 };
        const evt: TerritoryFeedEvent = {
          id: genId('tf'), timestamp: now, playerName: player.name, pairName: pair.name,
          faction: pair.faction, tilesPainted: actualPainted, tileIndex: lastTile.index,
          special: lastTile.special, stolen: anyStolen, streak: prog.streak,
        };
        this.territory.feed = [evt, ...this.territory.feed].slice(0, 12);
      }
      this.emitChange(false);
      return { ok: true, data: { correct: true, tilesPainted: actualPainted, streak: prog.streak, stolen: anyStolen } };
    } else {
      prog.streak = 0; prog.wrongCount++; prog.cooldownUntil = now + 1500;
      player.emote = { text: 'SAI RỒI!', expiresAt: now + 1500 };
      this.emitChange(false);
      return { ok: true, data: { correct: false, tilesPainted: 0, streak: 0, stolen: false } };
    }
  }

  public hostTerritoryFinishBlitz(): AckResult {
    this.clearTerritoryTimer();
    let covS = 0, moonS = 0, covT = 0, moonT = 0;
    const pts = this.content.territory.tilePoints;
    for (const tile of this.territory.grid) {
      if (tile.ownerFaction === 'covenant') { covT++; covS += pts[tile.special]; }
      else if (tile.ownerFaction === 'moonlight') { moonT++; moonS += pts[tile.special]; }
    }
    const win: FactionId | 'TIE' = covS > moonS ? 'covenant' : moonS > covS ? 'moonlight' : 'TIE';
    const bonuses: Record<string, number> = {};
    if (!this.territory.scored) {
      for (const pair of Object.values(this.pairs)) {
        const b = (win !== 'TIE' && pair.faction === win ? this.content.territory.winningFactionBonus : 0);
        pair.score += b; bonuses[pair.id] = b;
      }
      this.territory.scored = true;
    }
    this.territory.summary = { covenantScore: covS, moonlightScore: moonS, covenantTiles: covT, moonlightTiles: moonT, winningFaction: win, pairBonuses: bonuses };
    this.territory.phase = 'FINISHED'; this.territory.endsAt = null;
    this.pushToast(
      'dual',
      'TỔNG KẾT ĐỊA HÌNH',
      win === 'TIE'
        ? `HÒA ${covS}-${moonS} (Không thưởng phe)`
        : `${win.toUpperCase()} THẮNG ${covS} - ${moonS}! Toàn phe nhận +${this.content.territory.winningFactionBonus} SS/đội!`,
      'victory'
    );
    this.emitChange(); return { ok: true };
  }

  // ==========================================
  // R4: VIDEO RUSH (Auto Countdown Lock)
  // ==========================================

  public hostVideoSelect(index: number): AckResult {
    if (!this.content.videoRush[index]) return { ok: false, error: 'Sai index.' };
    this.clearRoundTimer();
    this.round = 'VIDEO_RUSH';
    this.videoRush = { itemIndex: index, status: 'IDLE', startedAt: null, endsAt: null, submissions: {}, drafts: {}, rankedResults: [] };
    return this.hostVideoStart();
  }

  public hostVideoStart(): AckResult {
    const item = this.content.videoRush[this.videoRush.itemIndex]; if (!item) return { ok: false, error: 'Lỗi.' };
    const now = Date.now();
    const durMs = Math.max(5, item.durationSec) * 1000;
    this.clearPause();
    this.round = 'VIDEO_RUSH'; this.videoRush.status = 'PLAYING'; this.videoRush.startedAt = now;
    this.videoRush.endsAt = now + durMs; this.videoRush.submissions = {}; this.videoRush.drafts = {}; this.videoRush.rankedResults = []; this.videoRush.revealedAnswer = undefined;
    this.pushToast('info', `TĂNG TỐC #${this.videoRush.itemIndex + 1}!`, `${item.durationSec}s — Nhập nhanh đáp án để về đích sớm!`, 'start');
    this.scheduleRoundTimeout(durMs + 250, () => {
      if (this.round === 'VIDEO_RUSH' && this.videoRush.status === 'PLAYING') {
        this.hostVideoReveal();
      }
    });
    this.emitChange(); return { ok: true };
  }

  public hostVideoLock(): AckResult {
    this.clearRoundTimer();
    this.videoRush.status = 'LOCKED'; this.videoRush.endsAt = null; this.emitChange(); return { ok: true };
  }

  public playerSubmitVideoAnswer(playerId: string, text: string): AckResult {
    const item = this.content.videoRush[this.videoRush.itemIndex]; const player = this.players[playerId];
    if (this.round !== 'VIDEO_RUSH' || this.videoRush.status !== 'PLAYING' || !item || !player?.pairId) return { ok: false, error: 'Chưa mở.' };
    const clean = text.trim().slice(0, 80); if (!clean) return { ok: false, error: 'Nhập đáp án!' };
    const now = Date.now();
    if (this.paused) return { ok: false, error: 'Trò chơi đang tạm dừng.' };
    if (this.videoRush.submissions[player.pairId]) return { ok: false, error: 'Đội bạn đã chốt đáp án rồi!' };
    if (!this.videoRush.drafts) this.videoRush.drafts = {};
    this.videoRush.drafts[playerId] = { text: clean, updatedAt: now, name: player.name };

    const partner = this.getActivePartner(player);
    const partnerDraft = partner ? this.videoRush.drafts[partner.id] : undefined;
    const agreed = !partner || (Boolean(partnerDraft) && normalizeText(clean) === normalizeText(partnerDraft!.text));

    if (agreed) {
      this.videoRush.submissions[player.pairId] = {
        pairId: player.pairId,
        text: clean,
        submittedAt: now,
        elapsedMs: Math.max(0, now - (this.videoRush.startedAt ?? now)),
        submittedBy: partner ? `${player.name} & ${partner.name}` : player.name,
        autoMatched: isAnswerMatch(clean, item.acceptedAnswers, item.answer),
        verdict: 'PENDING',
        speedRank: null,
        pointsAwarded: 0,
      };
      player.emote = { text: partner ? 'ĐỒNG LÒNG CHỐT!' : 'ĐÃ NỘP!', expiresAt: now + 2000 };
      const subPair = this.pairs[player.pairId];
      const subCount = Object.keys(this.videoRush.submissions).length;
      if (subPair) {
        this.pushToast('info', `⚡ ${subPair.name} ĐÃ CHỐT (#${subCount})`, undefined, 'lock');
      }
    } else {
      player.emote = {
        text: partnerDraft ? 'LỆCH ĐÁP ÁN!' : 'CHỜ ĐỒNG ĐỘI...',
        expiresAt: now + 2000,
      };
    }
    this.emitChange(); return { ok: true };
  }

  public hostVideoGrade(pairId: string, correct: boolean): AckResult {
    const s = this.videoRush.submissions[pairId]; if (!s) return { ok: false, error: 'Không thấy.' };
    const pair = this.pairs[pairId];
    s.verdict = correct ? 'CORRECT' : 'WRONG';
    if (pair) {
      this.pushToast(
        correct ? 'success' : 'warning',
        correct ? `✓ ${pair.name} ĐÚNG` : `✗ ${pair.name} SAI`,
        undefined,
        correct ? 'correct' : 'wrong'
      );
    }
    this.emitChange(); return { ok: true };
  }

  public hostVideoReveal(): AckResult {
    this.clearRoundTimer();
    const item = this.content.videoRush[this.videoRush.itemIndex];
    if (!item || this.videoRush.status === 'REVEALED') return { ok: true };
    const all = Object.values(this.videoRush.submissions);
    for (const s of all) if (s.verdict === 'PENDING') s.verdict = s.autoMatched ? 'CORRECT' : 'WRONG';
    const okList = all.filter((s) => s.verdict === 'CORRECT').sort((a, b) => a.elapsedMs - b.elapsedMs);
    okList.forEach((s, idx) => {
      const pts = idx < item.tierPoints.length ? item.tierPoints[idx] : item.tierPoints[item.tierPoints.length - 1];
      s.speedRank = idx + 1; s.pointsAwarded = pts;
      const pair = this.pairs[s.pairId]; if (pair) { pair.score += pts; if (idx === 0) pair.stats.videoWins++; }
    });
    this.videoRush.rankedResults = [...okList, ...all.filter((s) => s.verdict !== 'CORRECT').sort((a, b) => a.elapsedMs - b.elapsedMs)];
    this.videoRush.revealedAnswer = item.answer; this.videoRush.status = 'REVEALED'; this.videoRush.endsAt = null;
    if (okList[0]) this.pushToast('dual', `SPEED #1: ${this.pairs[okList[0].pairId]?.name ?? ''}`, `+${okList[0].pointsAwarded} SS (${(okList[0].elapsedMs / 1000).toFixed(2)}s)`, 'dual');
    else this.pushToast('warning', `ĐÁP ÁN: ${item.answer.toUpperCase()}`, 'Chưa đội nào trả lời đúng câu này!', 'wrong');
    this.emitChange(); return { ok: true };
  }

  // ==========================================
  // R5: BOM QUÀ GIÁNG SINH (5-Wave Multi-Bomb Hot Potato + Surprise Random Events!)
  // ==========================================

  private syncBombLegacyFields(): void {
    const primary = this.bombPass.bombs.find((b) => b.kind === 'BOMB') ?? this.bombPass.bombs[0] ?? null;
    this.bombPass.holderPairId = primary?.holderPairId ?? null;
    const selecting = this.bombPass.bombs.find((b) => Boolean(b.targetSelectEndsAt)) ?? null;
    this.bombPass.targetSelectPairId = selecting?.holderPairId ?? null;
    this.bombPass.targetSelectEndsAt = selecting?.targetSelectEndsAt ?? null;
    this.bombPass.targetSelectBy = selecting?.targetSelectBy ?? null;
  }

  public hostBombStart(): AckResult {
    this.clearBombTimer();
    this.clearRoundTimer();
    this.clearPause();
    const pairList = Object.values(this.pairs);
    if (!pairList.length) return { ok: false, error: 'Chưa có cặp đôi nào!' };
    const cfg = this.content.bombPass;
    const now = Date.now();

    const prevWave = this.bombPass.currentWave ?? 0;
    const prevType = this.bombPass.activeEvent?.type ?? null;
    const nextWave = prevWave >= BOMB_TOTAL_WAVES ? 1 : prevWave + 1;
    const waveEvent = buildBombWaveEvent(nextWave, pairList.length, prevType);
    const durMs = Math.max(15, waveEvent.durationSec || cfg.durationSec) * 1000;

    // Shuffle pairs to assign distinct initial bomb holders (all start as bombs; in GOLDEN_GIFT 1 starts golden & any bomb can randomly morph/revert!)
    const shuffled = [...pairList].sort(() => Math.random() - 0.5);
    const bombs: ActiveBomb[] = [];
    const holdLimitMs = Math.max(5, waveEvent.maxHoldSec || BOMB_MAX_HOLD_SEC) * 1000;

    for (let i = 0; i < waveEvent.bombCount; i++) {
      const holder = shuffled[i % shuffled.length];
      const isGold = Boolean(waveEvent.hasGoldenGift && i === 0);
      bombs.push({
        id: genId('bomb'),
        kind: isGold ? 'GOLDEN' : 'BOMB',
        holderPairId: holder.id,
        passCount: 0,
        locksCleared: [],
        heldSince: now,
        holdExpiresAt: isGold ? null : now + holdLimitMs,
        targetSelectEndsAt: null,
        targetSelectBy: null,
        explodedPairId: null,
      });
    }

    this.round = 'BOMB_PASS';
    const prevPasses = nextWave === 1 ? {} : { ...(this.bombPass.passesByPair ?? {}) };
    this.bombPass = {
      phase: 'ACTIVE',
      currentWave: nextWave,
      totalWaves: BOMB_TOTAL_WAVES,
      activeEvent: waveEvent,
      bombs,
      explodedPairIds: [],
      goldenWinnerPairId: null,
      startedAt: now,
      endsAt: now + durMs,
      holderPairId: bombs[0]?.holderPairId ?? null,
      passCount: 0,
      questionCursor: Math.floor(Math.random() * Math.max(1, cfg.questions.length)),
      playerCursors: {},
      locksClearedByPair: {},
      pendingTargetByPair: {},
      playerStunUntil: {},
      stunUntilByPair: {},
      passesByPair: prevPasses,
      history: [],
      explodedPairId: null,
      summaryText: null,
      scored: false,
    };
    for (const b of bombs) {
      this.bombPass.locksClearedByPair![b.holderPairId] = [];
      this.assignBombPairCursors(b.holderPairId);
    }
    this.syncBombLegacyFields();

    const holderNames = bombs
      .filter((b) => b.kind === 'BOMB')
      .map((b) => this.pairs[b.holderPairId]?.name ?? '?')
      .slice(0, 3)
      .join(', ');
    this.pushToast(
      nextWave > 1 ? 'dual' : 'warning',
      `💣 ${waveEvent.title} (${nextWave}/${BOMB_TOTAL_WAVES})`,
      `${waveEvent.subtitle} (${holderNames}${waveEvent.bombCount > 3 ? '...' : ''})`,
      nextWave > 1 ? 'bomb_event' : 'start'
    );
    this.bombEndTimer = setTimeout(() => {
      if (this.round === 'BOMB_PASS' && this.bombPass.phase === 'ACTIVE') this.hostBombFinish();
    }, durMs + 250);

    // Random Golden Gift Box morphing & reverting tick (bombs can turn Golden AND Golden can revert back to Bomb!)
    const isGoldenWave = Boolean(waveEvent.hasGoldenGift);
    this.bombMorphTimer = setInterval(() => {
      if (this.round !== 'BOMB_PASS' || this.bombPass.phase !== 'ACTIVE') return;
      const tickNow = Date.now();
      let changed = false;
      for (const b of this.bombPass.bombs) {
        if (b.targetSelectEndsAt) continue;
        if (b.kind === 'BOMB') {
          const toGoldChance = isGoldenWave ? 0.24 : 0.08;
          if (Math.random() < toGoldChance) {
            b.kind = 'GOLDEN';
            b.holdExpiresAt = null;
            changed = true;
            const holderName = this.pairs[b.holderPairId]?.name ?? '1 đội';
            this.pushToast('dual', '✨ BOM BIẾN HÓA HOÀNG KIM!', `Quả bom trên tay ${holderName} vừa hóa Hộp Quà Vàng (+400 SS)!`, 'golden_morph');
          }
        } else {
          const toBombChance = isGoldenWave ? 0.32 : 0.42;
          if (Math.random() < toBombChance) {
            b.kind = 'BOMB';
            b.heldSince = tickNow;
            b.holdExpiresAt = tickNow + holdLimitMs;
            changed = true;
            const holderName = this.pairs[b.holderPairId]?.name ?? '1 đội';
            this.pushToast('warning', '💣 HỘP VÀNG BIẾN LẠI THÀNH BOM!', `Hộp Quà trên tay ${holderName} vừa biến ngược lại thành Bom thường (${waveEvent.maxHoldSec}s)!`, 'wrong');
          }
        }
      }
      if (changed) {
        this.syncBombLegacyFields();
        this.emitChange(false);
      }
    }, 4200);

    // Anti-camping hold-limit detector: if any pair holds a normal bomb longer than maxHoldSec, it detonates immediately!
    const holdLimitSec = Math.max(5, waveEvent.maxHoldSec || BOMB_MAX_HOLD_SEC);
    const holdPenalty = Math.round(Math.abs(cfg.explodePenalty) * (waveEvent.explodePenaltyMultiplier ?? 1));
    this.bombHoldTimer = setInterval(() => {
      if (this.paused || this.round !== 'BOMB_PASS' || this.bombPass.phase !== 'ACTIVE') return;
      const tickNow = Date.now();
      let explodedAny = false;
      for (const b of this.bombPass.bombs) {
        if (b.kind !== 'BOMB' || b.targetSelectEndsAt || !b.holdExpiresAt) continue;
        if (tickNow < b.holdExpiresAt) continue;

        const holder = this.pairs[b.holderPairId];
        if (!holder) continue;
        holder.score -= holdPenalty;
        if (!this.bombPass.explodedPairIds.includes(holder.id)) {
          this.bombPass.explodedPairIds.push(holder.id);
        }

        // Reassign the bomb immediately to another pair so the wave stays active
        const busyIds = new Set(this.bombPass.bombs.map((x) => x.holderPairId));
        const others = Object.values(this.pairs).filter((p) => p.id !== holder.id);
        const freeOthers = others.filter((p) => !busyIds.has(p.id));
        const pool = freeOthers.length > 0 ? freeOthers : others;
        const nextHolder = pool[Math.floor(Math.random() * pool.length)] || holder;

        b.holderPairId = nextHolder.id;
        b.locksCleared = [];
        b.heldSince = tickNow;
        b.holdExpiresAt = tickNow + holdLimitMs;
        if (!this.bombPass.locksClearedByPair) this.bombPass.locksClearedByPair = {};
        this.bombPass.locksClearedByPair[nextHolder.id] = [];
        this.assignBombPairCursors(nextHolder.id);

        this.pushToast(
          'danger',
          `💥 QUÁ HẠN ${holdLimitSec}S! ${holder.name} BỊ NỔ BOM!`,
          `Cầm bom quá ${holdLimitSec}s (-${holdPenalty} SS, mất thưởng sống sót)! Bom văng sang ${nextHolder.name}!`,
          'boom'
        );
        explodedAny = true;
      }
      if (explodedAny) {
        this.syncBombLegacyFields();
        this.emitChange(false);
      }
    }, 450);

    this.emitChange();
    return { ok: true };
  }

  public playerAnswerBomb(
    playerId: string,
    optionIndex: number,
    targetPairId?: string
  ): AckResult<{ correct: boolean; passedTo?: string; lockCleared?: boolean; locksDone?: number; locksRequired?: number; selectingTarget?: boolean }> {
    if (this.paused) return { ok: false, error: 'Trò chơi đang tạm dừng.' };
    if (this.round !== 'BOMB_PASS' || this.bombPass.phase !== 'ACTIVE') return { ok: false, error: 'Bom chưa kích hoạt.' };
    const player = this.players[playerId];
    const pair = player?.pairId ? this.pairs[player.pairId] : null;
    if (!player || !pair) return { ok: false, error: 'Chưa vào cặp.' };

    const bomb = this.bombPass.bombs.find((b) => b.holderPairId === pair.id && b.kind === 'BOMB');
    if (!bomb) return { ok: false, error: 'Đội bạn không giữ bom (Hộp Quà Vàng không cần ném đi)!' };
    if (bomb.targetSelectEndsAt) return { ok: false, error: 'Đang chọn đội nhận bom!' };

    const now = Date.now();
    if (!this.bombPass.playerStunUntil) this.bombPass.playerStunUntil = {};
    if (!this.bombPass.playerCursors) this.bombPass.playerCursors = {};
    if (!this.bombPass.locksClearedByPair) this.bombPass.locksClearedByPair = {};
    if (!this.bombPass.pendingTargetByPair) this.bombPass.pendingTargetByPair = {};

    if ((this.bombPass.playerStunUntil[playerId] ?? 0) > now) return { ok: false, error: 'Bạn đang bị choáng 1.5s!' };

    const partner = this.getActivePartner(player);
    const cleared = bomb.locksCleared;
    if (partner && cleared.includes(playerId)) {
      if (targetPairId) this.bombPass.pendingTargetByPair[pair.id] = targetPairId;
      return { ok: true, data: { correct: true, lockCleared: true, locksDone: cleared.length, locksRequired: 2 } };
    }

    const cfg = this.content.bombPass;
    const qLen = Math.max(1, cfg.questions.length);
    const cur = this.bombPass.playerCursors[playerId] ?? this.bombPass.questionCursor;
    const q = cfg.questions[cur % qLen];
    if (!q) return { ok: false, error: 'Thiếu câu hỏi.' };

    if (targetPairId) {
      this.bombPass.pendingTargetByPair[pair.id] = targetPairId;
    }

    if (optionIndex === q.correctIndex) {
      if (!cleared.includes(playerId)) cleared.push(playerId);
      this.bombPass.locksClearedByPair[pair.id] = [...cleared];
      this.bombPass.playerCursors[playerId] = (cur + 1) % qLen;

      const locksRequired = partner ? 2 : 1;
      const done = !partner || cleared.includes(partner.id);
      if (!done) {
        player.emote = { text: 'CHỐT 1/2 XONG!', expiresAt: now + 2200 };
        this.emitChange(false);
        return { ok: true, data: { correct: true, lockCleared: true, locksDone: cleared.length, locksRequired } };
      }

      // Chọn mục tiêu: 3s để bấm chọn đội nhận bom, hết giờ tự ném ngẫu nhiên.
      const lastBy = partner ? `${partner.name} & ${player.name}` : player.name;
      bomb.targetSelectEndsAt = now + 3000;
      bomb.targetSelectBy = lastBy;
      this.syncBombLegacyFields();
      this.clearBombTargetTimer(bomb.id);
      const t = setTimeout(() => {
        this.bombTargetTimers.delete(bomb.id);
        this.finalizeBombPass(bomb.id, pair.id, null);
      }, 3000);
      this.bombTargetTimers.set(bomb.id, t);
      player.emote = { text: 'CHỌN ĐỘI NHẬN BOM!', expiresAt: now + 3000 };
      this.emitChange(false);
      return { ok: true, data: { correct: true, lockCleared: true, locksDone: locksRequired, locksRequired, selectingTarget: true } };
    } else {
      this.bombPass.playerStunUntil[playerId] = now + 1500;
      this.bombPass.playerCursors[playerId] = (cur + 1) % qLen;
      player.emote = { text: 'TRƯỢT CHỐT 1.5s!', expiresAt: now + 1500 };
      this.pushToast('warning', `✗ ${player.name} (${pair.name}) TRƯỢT!`, 'Choáng cá nhân 1.5s', 'wrong');
      this.emitChange(false);
      return { ok: true, data: { correct: false } };
    }
  }

  /** Đội giữ bom chọn mục tiêu trong cửa sổ 3s sau khi gỡ xong chốt. */
  public playerSelectBombTarget(playerId: string, targetPairId: string): AckResult<{ passedTo: string }> {
    if (this.paused) return { ok: false, error: 'Trò chơi đang tạm dừng.' };
    if (this.round !== 'BOMB_PASS' || this.bombPass.phase !== 'ACTIVE') return { ok: false, error: 'Bom chưa kích hoạt.' };
    const player = this.players[playerId];
    const pair = player?.pairId ? this.pairs[player.pairId] : null;
    if (!player || !pair) return { ok: false, error: 'Chưa vào cặp.' };
    const bomb = this.bombPass.bombs.find((b) => b.holderPairId === pair.id && Boolean(b.targetSelectEndsAt));
    if (!bomb) return { ok: false, error: 'Chưa đến lúc chọn mục tiêu!' };
    if (targetPairId === pair.id || !this.pairs[targetPairId]) return { ok: false, error: 'Mục tiêu không hợp lệ.' };
    const next = this.finalizeBombPass(bomb.id, pair.id, targetPairId);
    return next ? { ok: true, data: { passedTo: next.name } } : { ok: false, error: 'Không thể ném bom.' };
  }

  private finalizeBombPass(bombId: string, fromPairId: string, targetPairId: string | null): Pair | null {
    this.clearBombTargetTimer(bombId);
    if (this.round !== 'BOMB_PASS' || this.bombPass.phase !== 'ACTIVE') return null;
    const bomb = this.bombPass.bombs.find((b) => b.id === bombId && b.holderPairId === fromPairId);
    if (!bomb) return null;
    const pair = this.pairs[fromPairId];
    if (!pair) return null;
    const cfg = this.content.bombPass;
    const evMult = this.bombPass.activeEvent?.passRewardMultiplier ?? 1;
    const passReward = Math.round(cfg.passReward * evMult);
    const now = Date.now();
    const busyIds = new Set(this.bombPass.bombs.map((b) => b.holderPairId));
    const others = Object.values(this.pairs).filter((p) => p.id !== pair.id);
    const freeOthers = others.filter((p) => !busyIds.has(p.id));
    const pool = freeOthers.length > 0 ? freeOthers : others;
    const nextHolder =
      (targetPairId && others.find((p) => p.id === targetPairId)) ||
      pool[Math.floor(Math.random() * pool.length)] ||
      pair;
    const by = bomb.targetSelectBy ?? pair.name;
    const holdLimitMs = Math.max(5, this.bombPass.activeEvent?.maxHoldSec || BOMB_MAX_HOLD_SEC) * 1000;
    bomb.targetSelectEndsAt = null;
    bomb.targetSelectBy = null;
    bomb.holderPairId = nextHolder.id;
    bomb.passCount++;
    bomb.locksCleared = [];
    bomb.heldSince = now;

    // Also allow random Golden <-> Bomb morphing upon passing!
    const isGoldenWave = Boolean(this.bombPass.activeEvent?.hasGoldenGift);
    if (bomb.kind === 'BOMB' && Math.random() < (isGoldenWave ? 0.28 : 0.1)) {
      bomb.kind = 'GOLDEN';
    } else if (bomb.kind === 'GOLDEN' && Math.random() < (isGoldenWave ? 0.35 : 0.45)) {
      bomb.kind = 'BOMB';
    }
    bomb.holdExpiresAt = bomb.kind === 'BOMB' ? now + holdLimitMs : null;

    pair.score += passReward;
    pair.stats.bombPasses++;
    this.bombPass.passesByPair[pair.id] = (this.bombPass.passesByPair[pair.id] ?? 0) + 1;
    this.bombPass.passCount++;
    if (this.bombPass.pendingTargetByPair) delete this.bombPass.pendingTargetByPair[pair.id];
    if (!this.bombPass.locksClearedByPair) this.bombPass.locksClearedByPair = {};
    this.bombPass.locksClearedByPair[nextHolder.id] = [];
    this.assignBombPairCursors(nextHolder.id);
    this.syncBombLegacyFields();

    const ev: BombPassEvent = {
      id: genId('bp'),
      timestamp: now,
      fromPairId: pair.id,
      fromPairName: pair.name,
      toPairId: nextHolder.id,
      toPairName: nextHolder.name,
      playerName: by,
      passCount: this.bombPass.passCount,
      bombId: bomb.id,
      kind: bomb.kind,
    };
    this.bombPass.history = [ev, ...this.bombPass.history].slice(0, 14);
    this.pushToast(
      bomb.kind === 'GOLDEN' ? 'dual' : 'warning',
      `${bomb.kind === 'GOLDEN' ? '🎁' : '💣'} ${pair.name} → ${nextHolder.name}`,
      `+${passReward} SS`,
      'bomb_pass'
    );
    this.emitChange(false);
    return nextHolder;
  }

  public hostBombFinish(): AckResult {
    this.clearBombTimer();
    const cfg = this.content.bombPass;
    const ev = this.bombPass.activeEvent;
    const penalty = Math.round(Math.abs(cfg.explodePenalty) * (ev?.explodePenaltyMultiplier ?? 1));
    const survBonus = Math.round(cfg.survivorBonus * (ev?.survivorBonusMultiplier ?? 1));

    const earlyVictimSet = new Set<string>(this.bombPass.explodedPairIds ?? []);
    const endVictimSet = new Set<string>();
    const goldenWinnerIds = new Set<string>();
    let goldenWinnerId: string | null = null;
    for (const b of this.bombPass.bombs) {
      b.targetSelectEndsAt = null;
      b.targetSelectBy = null;
      b.holdExpiresAt = null;
      if (b.kind === 'GOLDEN') {
        goldenWinnerIds.add(b.holderPairId);
        goldenWinnerId = b.holderPairId;
      } else {
        b.explodedPairId = b.holderPairId;
        endVictimSet.add(b.holderPairId);
      }
    }

    const allVictimSet = new Set<string>([...earlyVictimSet, ...endVictimSet]);
    if (!this.bombPass.scored) {
      for (const p of Object.values(this.pairs)) {
        if (endVictimSet.has(p.id)) {
          p.score -= penalty;
        } else if (!earlyVictimSet.has(p.id)) {
          p.score += survBonus;
        }
        if (goldenWinnerIds.has(p.id)) {
          p.score += 400;
        }
      }
      this.bombPass.scored = true;
    }

    const victimIds = [...allVictimSet];
    const victimNames = victimIds.map((id) => this.pairs[id]?.name ?? '?');
    const goldenWinnerNames = [...goldenWinnerIds].map((id) => this.pairs[id]?.name ?? '?');

    this.bombPass.phase = 'EXPLODED';
    this.bombPass.targetSelectPairId = null;
    this.bombPass.targetSelectEndsAt = null;
    this.bombPass.targetSelectBy = null;
    this.bombPass.endsAt = null;
    this.bombPass.explodedPairIds = victimIds;
    this.bombPass.explodedPairId = victimIds[0] ?? null;
    this.bombPass.goldenWinnerPairId = goldenWinnerId;

    const waveStr = `Đợt ${this.bombPass.currentWave}/${this.bombPass.totalWaves}`;
    this.bombPass.summaryText =
      victimNames.length > 0
        ? `💥 ${waveStr}: Bom nổ trên tay ${victimNames.join(', ')} (-${penalty} SS)! Sống sót +${survBonus} SS!${goldenWinnerNames.length > 0 ? ` 🎁 ${goldenWinnerNames.join(', ')} ôm Hộp Vàng +400 SS!` : ''}`
        : `${waveStr} đã kết thúc!`;
    this.pushToast('danger', `💥 BÙM!! ${victimNames.length} BOM PHÁT NỔ!`, this.bombPass.summaryText, 'boom');
    this.emitChange();
    return { ok: true };
  }

  // ==========================================
  // R6: BÀN TIỆC THAM LAM (GREED FEAST — 4 Hiệp: DISCUSS 45s -> LOCK 10s -> REVEAL 15s)
  // ==========================================

  private openGreedDiscussRound(roundIndex: number): AckResult {
    this.clearRoundTimer();
    this.clearPause();
    const cfg = this.getGreedFeastConfig();
    const rCfg = cfg.rounds[roundIndex] ?? cfg.rounds[cfg.rounds.length - 1] ?? DEFAULT_GREED_FEAST_CONFIG.rounds[0];
    const now = Date.now();
    const durSec = Math.max(5, cfg.discussDurationSec);
    const durMs = durSec * 1000;
    const totalPairs = Object.keys(this.pairs).length;
    const explodeThreshold = this.computeGreedExplodeThreshold(totalPairs);
    const isFinalRound = roundIndex === cfg.totalRounds - 1;
    const balancedPot = this.computeGreedBalancedPot(totalPairs, isFinalRound);

    this.round = 'GREED_FEAST';
    this.greedFeast.phase = 'DISCUSS';
    this.greedFeast.currentRound = roundIndex;
    this.greedFeast.startedAt = now;
    this.greedFeast.endsAt = now + durMs;
    this.greedFeast.durationSec = durSec;
    this.greedFeast.pot = balancedPot;
    this.greedFeast.safeReward = rCfg.safeReward;
    this.greedFeast.grinchReward = rCfg.grinchReward;
    this.greedFeast.explodeThreshold = explodeThreshold;
    this.greedFeast.choices = {};
    this.greedFeast.memberChoices = {};
    this.greedFeast.lastPickerByPair = {};
    this.greedFeast.summaryText = null;

    this.pushToast(
      isFinalRound ? 'dual' : 'info',
      `🍗 HIỆP ${roundIndex + 1}/${cfg.totalRounds}${isFinalRound ? ' • ĐÊM TIỆC CUỐI!' : ''}`,
      `Nồi ${balancedPot} SS • Nổ nếu ≥ ${explodeThreshold} đội Ăn Tham! Thương lượng ${durSec}s!`,
      'start'
    );

    this.scheduleRoundTimeout(durMs + 250, () => {
      if (this.round === 'GREED_FEAST' && this.greedFeast.phase === 'DISCUSS' && this.greedFeast.currentRound === roundIndex) {
        this.hostGreedLock();
      }
    });

    this.emitChange();
    return { ok: true };
  }

  public hostGreedStart(): AckResult {
    this.clearRoundTimer();
    if (Object.keys(this.pairs).length === 0) {
      return { ok: false, error: 'Chưa có cặp đôi nào!' };
    }
    const cfg = this.getGreedFeastConfig();
    const r0 = cfg.rounds[0] ?? DEFAULT_GREED_FEAST_CONFIG.rounds[0];
    this.greedFeast = {
      phase: 'IDLE',
      currentRound: 0,
      startedAt: null,
      endsAt: null,
      durationSec: null,
      pot: r0.pot,
      safeReward: r0.safeReward,
      grinchReward: r0.grinchReward,
      explodeThreshold: this.computeGreedExplodeThreshold(Object.keys(this.pairs).length),
      choices: {},
      memberChoices: {},
      lastPickerByPair: {},
      history: [],
      lastResult: null,
      summaryText: null,
    };
    return this.openGreedDiscussRound(0);
  }

  public hostGreedLock(): AckResult {
    if (this.round !== 'GREED_FEAST' || this.greedFeast.phase !== 'DISCUSS') {
      return { ok: false, error: 'Chỉ có thể chốt thẻ từ pha Thương lượng (DISCUSS).' };
    }
    this.clearRoundTimer();
    this.clearPause();
    const cfg = this.getGreedFeastConfig();
    const now = Date.now();
    const durSec = Math.max(3, cfg.lockDurationSec);
    const durMs = durSec * 1000;
    const roundIdx = this.greedFeast.currentRound;

    this.greedFeast.phase = 'LOCK';
    this.greedFeast.startedAt = now;
    this.greedFeast.endsAt = now + durMs;
    this.greedFeast.durationSec = durSec;
    this.greedFeast.explodeThreshold = this.computeGreedExplodeThreshold(Object.keys(this.pairs).length);

    this.pushToast(
      'warning',
      `⏳ CHỐT THẺ HIỆP ${roundIdx + 1}/${cfg.totalRounds} (${durSec}S)!`,
      'Chọn hoặc đổi thẻ lần cuối! Hết giờ chưa chọn mặc định ĂN CHẮC.',
      'lock'
    );

    this.scheduleRoundTimeout(durMs + 250, () => {
      if (this.round === 'GREED_FEAST' && this.greedFeast.phase === 'LOCK' && this.greedFeast.currentRound === roundIdx) {
        this.hostGreedReveal();
      }
    });

    this.emitChange();
    return { ok: true };
  }

  public playerChooseGreedFeast(playerId: string, choice: GreedFeastChoice): AckResult<{ choice: GreedFeastChoice }> {
    if (this.paused) return { ok: false, error: 'Trò chơi đang tạm dừng.' };
    if (this.round !== 'GREED_FEAST' || (this.greedFeast.phase !== 'DISCUSS' && this.greedFeast.phase !== 'LOCK')) {
      return { ok: false, error: 'Hiện không thể chọn thẻ Bàn Tiệc.' };
    }
    if (choice !== 'SAFE' && choice !== 'GREED' && choice !== 'GRINCH') {
      return { ok: false, error: 'Lựa chọn không hợp lệ.' };
    }
    const player = this.players[playerId];
    const pair = player?.pairId ? this.pairs[player.pairId] : null;
    if (!player || !pair) return { ok: false, error: 'Chưa vào cặp.' };

    const now = Date.now();
    if (!this.greedFeast.memberChoices) this.greedFeast.memberChoices = {};
    this.greedFeast.memberChoices[playerId] = choice;
    this.greedFeast.lastPickerByPair[pair.id] = { playerId, playerName: player.name, at: now };

    const partner = this.getActivePartner(player);
    const partnerChoice = partner ? this.greedFeast.memberChoices[partner.id] : undefined;
    const agreed = !partner || partnerChoice === choice;

    if (agreed) {
      this.greedFeast.choices[pair.id] = choice;
      // Neutral emote so stage does NOT leak the team's secret card choice
      player.emote = { text: partner ? '🤝 ĐÃ ĐỒNG THUẬN!' : '🃏 ĐÃ CHỌN!', expiresAt: now + 1800 };
    } else {
      // Lệch hoặc chờ đồng đội -> chưa chốt thẻ của đội!
      delete this.greedFeast.choices[pair.id];
      player.emote = {
        text: partnerChoice ? '⚠️ LỆCH THẺ!' : '⏳ CHỜ ĐỒNG ĐỘI...',
        expiresAt: now + 1800,
      };
    }

    this.emitChange(false);
    return { ok: true, data: { choice } };
  }

  public hostGreedReveal(): AckResult<GreedFeastRoundResult> {
    if (this.round !== 'GREED_FEAST' || (this.greedFeast.phase !== 'DISCUSS' && this.greedFeast.phase !== 'LOCK')) {
      return { ok: false, error: 'Không ở pha chọn thẻ để lật kết quả.' };
    }
    this.clearRoundTimer();
    this.clearPause();
    const cfg = this.getGreedFeastConfig();
    const now = Date.now();
    const roundIdx = this.greedFeast.currentRound;
    const pairList = Object.values(this.pairs);
    const totalPairs = pairList.length;
    const explodeThreshold = this.computeGreedExplodeThreshold(totalPairs);

    const finalizedChoices: Record<string, GreedFeastChoice> = {};
    let greedCount = 0;
    for (const pair of pairList) {
      const picked: GreedFeastChoice = this.greedFeast.choices[pair.id] ?? 'SAFE';
      finalizedChoices[pair.id] = picked;
      if (picked === 'GREED') greedCount++;
    }
    this.greedFeast.choices = finalizedChoices;

    const exploded = greedCount >= explodeThreshold;
    const greedShare = !exploded && greedCount > 0 ? Math.floor(this.greedFeast.pot / greedCount) : 0;

    const pairResults: GreedFeastPairResult[] = pairList.map((pair) => {
      const choice = finalizedChoices[pair.id] ?? 'SAFE';
      let pointsAwarded = 0;
      if (choice === 'SAFE') {
        pointsAwarded = this.greedFeast.safeReward;
      } else if (choice === 'GREED') {
        pointsAwarded = exploded ? 0 : greedShare;
      } else {
        pointsAwarded = exploded ? this.greedFeast.grinchReward : 0;
      }
      pair.score += pointsAwarded;
      pair.stats.greedFeastPoints = (pair.stats.greedFeastPoints ?? 0) + pointsAwarded;
      return {
        pairId: pair.id,
        pairName: pair.name,
        choice,
        pointsAwarded,
      };
    });

    pairResults.sort((a, b) => b.pointsAwarded - a.pointsAwarded || a.pairName.localeCompare(b.pairName, 'vi'));

    const roundResult: GreedFeastRoundResult = {
      roundNumber: roundIdx + 1,
      pot: this.greedFeast.pot,
      safeReward: this.greedFeast.safeReward,
      grinchReward: this.greedFeast.grinchReward,
      totalPairs,
      greedCount,
      explodeThreshold,
      exploded,
      greedShare,
      pairResults,
    };

    const durSec = Math.max(5, cfg.revealDurationSec);
    const durMs = durSec * 1000;

    this.greedFeast.phase = 'REVEAL';
    this.greedFeast.startedAt = now;
    this.greedFeast.endsAt = now + durMs;
    this.greedFeast.durationSec = durSec;
    this.greedFeast.explodeThreshold = explodeThreshold;
    this.greedFeast.lastResult = roundResult;
    this.greedFeast.history = [...this.greedFeast.history, roundResult];
    this.greedFeast.summaryText = exploded
      ? `💥 NỔ BÀN TIỆC! ${greedCount}/${explodeThreshold} đội Ăn Tham — PHÁ ĐÁM nhận +${this.greedFeast.grinchReward} SS, ĂN THAM trắng tay!`
      : greedCount > 0
      ? `🎉 CHIA NỒI THÀNH CÔNG! ${greedCount} đội Ăn Tham chia ${this.greedFeast.pot} SS (+${greedShare} SS/đội)!`
      : `🛡️ KHÔNG AI ĂN THAM! Các đội Ăn Chắc nhận +${this.greedFeast.safeReward} SS!`;

    this.pushToast(
      exploded ? 'danger' : 'dual',
      exploded ? '💥 NỔ BÀN TIỆC!!' : '🎉 CHIA NỒI THÀNH CÔNG!',
      this.greedFeast.summaryText,
      exploded ? 'feast_boom' : 'feast_safe'
    );

    this.scheduleRoundTimeout(durMs + 250, () => {
      if (this.round === 'GREED_FEAST' && this.greedFeast.phase === 'REVEAL' && this.greedFeast.currentRound === roundIdx) {
        this.hostGreedNext();
      }
    });

    this.emitChange();
    return { ok: true, data: roundResult };
  }

  public hostGreedNext(): AckResult {
    this.clearRoundTimer();
    this.clearPause();
    const cfg = this.getGreedFeastConfig();
    if (this.round !== 'GREED_FEAST' || this.greedFeast.phase === 'IDLE') {
      return this.hostGreedStart();
    }
    if (this.greedFeast.phase === 'DISCUSS') {
      return this.hostGreedLock();
    }
    if (this.greedFeast.phase === 'LOCK') {
      const rev = this.hostGreedReveal();
      return rev.ok ? { ok: true } : { ok: false, error: rev.error };
    }
    if (this.greedFeast.phase === 'REVEAL') {
      const nextRound = this.greedFeast.currentRound + 1;
      if (nextRound < cfg.totalRounds) {
        return this.openGreedDiscussRound(nextRound);
      }
      this.greedFeast.phase = 'FINISHED';
      this.greedFeast.startedAt = null;
      this.greedFeast.endsAt = null;
      this.greedFeast.durationSec = null;
      const topFeast = [...Object.values(this.pairs)].sort((a, b) => (b.stats.greedFeastPoints ?? 0) - (a.stats.greedFeastPoints ?? 0))[0];
      this.greedFeast.summaryText = topFeast
        ? `🏆 KẾT THÚC 4 HIỆP BÀN TIỆC THAM LAM! Vua Tiệc Tùng: ${topFeast.name} (+${topFeast.stats.greedFeastPoints ?? 0} SS)!`
        : '🏆 KẾT THÚC 4 HIỆP BÀN TIỆC THAM LAM!';
      this.pushToast('dual', '🏆 XONG VÒNG 6 • BÀN TIỆC THAM LAM!', this.greedFeast.summaryText, 'victory');
      this.emitChange();
      return { ok: true };
    }
    return { ok: false, error: 'Bàn Tiệc Tham Lam đã kết thúc! Bấm Bắt Đầu Lại để chơi mới.' };
  }

  // ==========================================
  // R7: CẦU BĂNG TỬ THẦN (Glass Bridge Survival — Squid Game x Beast Games!)
  // ==========================================

  public hostBridgeStart(): AckResult {
    this.clearRoundTimer();
    const pairIds = Object.keys(this.pairs);
    if (!pairIds.length) return { ok: false, error: 'Chưa có cặp đôi nào!' };
    const cfg = this.content.glassBridge;
    const safeSides: (0 | 1)[] = Array.from({ length: cfg.totalSteps }, () => (Math.random() < 0.5 ? 0 : 1));
    const allMemberIds: string[] = [];
    for (const pid of pairIds) {
      for (const mid of this.pairs[pid].memberIds) {
        if (this.players[mid]) allMemberIds.push(mid);
      }
    }
    this.round = 'GLASS_BRIDGE';
    this.glassBridge = {
      phase: 'IDLE',
      currentStep: 0,
      safeSides,
      startedAt: null,
      endsAt: null,
      alivePairIds: [...pairIds],
      eliminatedPairIds: [],
      alivePlayerIds: allMemberIds,
      eliminatedPlayerIds: [],
      choices: {},
      memberChoices: {},
      stepHistory: [],
      summaryText: null,
    };
    return this.hostBridgeOpenStep();
  }

  public hostBridgeOpenStep(): AckResult {
    const cfg = this.content.glassBridge;
    if (this.glassBridge.safeSides.length === 0) this.hostBridgeStart();
    if (this.glassBridge.phase === 'FINISHED' || this.glassBridge.currentStep >= cfg.totalSteps || this.glassBridge.alivePairIds.length === 0) {
      return { ok: false, error: 'Cầu băng đã kết thúc! Bấm Khởi Tạo Lại để chơi ván mới.' };
    }
    const now = Date.now();
    const durMs = Math.max(5, cfg.stepDurationSec) * 1000;
    this.round = 'GLASS_BRIDGE';
    this.glassBridge.phase = 'CHOOSING';
    this.glassBridge.startedAt = now;
    this.glassBridge.endsAt = now + durMs;
    this.glassBridge.choices = {};
    this.glassBridge.memberChoices = {};
    this.pushToast('info', `❄️ BẬC #${this.glassBridge.currentStep + 1} MỞ!`, 'Nhảy TRÁI ❄️ hoặc PHẢI 🔥 trước khi hết giờ!', 'start');
    this.scheduleRoundTimeout(durMs + 250, () => {
      if (this.round === 'GLASS_BRIDGE' && this.glassBridge.phase === 'CHOOSING') {
        this.hostBridgeRevealStep();
      }
    });
    this.emitChange();
    return { ok: true };
  }

  public playerChooseBridgeSide(playerId: string, side: 0 | 1): AckResult {
    if (this.paused) return { ok: false, error: 'Trò chơi đang tạm dừng.' };
    if (this.round !== 'GLASS_BRIDGE' || this.glassBridge.phase !== 'CHOOSING') return { ok: false, error: 'Chưa mở bước nhảy.' };
    const p = this.players[playerId];
    if (!p?.pairId) return { ok: false, error: 'Chưa vào cặp.' };
    if (!this.glassBridge.alivePairIds.includes(p.pairId)) return { ok: false, error: 'Đội bạn đã rơi xuống hồ tuyết rồi!' };
    if (this.glassBridge.alivePlayerIds && !this.glassBridge.alivePlayerIds.includes(playerId)) {
      return { ok: false, error: 'Bạn đã rớt xuống hồ tuyết ở bậc trước rồi! Hãy cổ vũ đồng đội còn sống!' };
    }
    this.glassBridge.choices[p.pairId] = side === 1 ? 1 : 0;
    if (!this.glassBridge.memberChoices) this.glassBridge.memberChoices = {};
    this.glassBridge.memberChoices[playerId] = side === 1 ? 1 : 0;
    p.emote = { text: side === 0 ? '❄️ NHẢY TRÁI!' : '🔥 NHẢY PHẢI!', expiresAt: Date.now() + 2000 };
    this.emitChange(false);
    return { ok: true };
  }

  public hostBridgeRevealStep(): AckResult {
    this.clearRoundTimer();
    const cfg = this.content.glassBridge;
    const step = this.glassBridge.currentStep;
    if (step >= cfg.totalSteps) return { ok: false, error: 'Đã hết bậc.' };
    const safeSide = this.glassBridge.safeSides[step] ?? 0;
    const reward = cfg.stepRewards[step] ?? 100;

    const survived: string[] = [];
    const eliminated: string[] = [];
    const splitPairIds: string[] = [];
    const halfPairIds: string[] = [];
    const halfReward = Math.round(reward / 2);
    const memberChoices = this.glassBridge.memberChoices ?? {};

    // Ensure alivePlayerIds is initialized even on migrated snapshots
    if (!this.glassBridge.alivePlayerIds) {
      this.glassBridge.alivePlayerIds = this.glassBridge.alivePairIds.flatMap((pid) => this.pairs[pid]?.memberIds ?? []);
    }
    if (!this.glassBridge.eliminatedPlayerIds) {
      this.glassBridge.eliminatedPlayerIds = [];
    }

    const alivePlayerSet = new Set(this.glassBridge.alivePlayerIds);
    const newlyFallenPlayers: string[] = [];

    for (const pairId of this.glassBridge.alivePairIds) {
      const pair = this.pairs[pairId];
      if (!pair) { eliminated.push(pairId); continue; }

      const aliveMembers = pair.memberIds.filter((mid) => alivePlayerSet.has(mid));
      if (aliveMembers.length === 0) {
        eliminated.push(pairId);
        continue;
      }

      const survivingMembers: string[] = [];
      const fallenHere: string[] = [];
      for (const mid of aliveMembers) {
        // Individual choice (falls back to pair choice only if single-member bot/fallback)
        const mChoice = memberChoices[mid] !== undefined
          ? memberChoices[mid]
          : aliveMembers.length === 1
          ? this.glassBridge.choices[pairId]
          : undefined;
        if (mChoice === safeSide) {
          survivingMembers.push(mid);
        } else {
          fallenHere.push(mid);
          alivePlayerSet.delete(mid);
          newlyFallenPlayers.push(mid);
        }
      }

      if (survivingMembers.length === 0) {
        eliminated.push(pairId);
      } else {
        survived.push(pairId);
        const totalMembersInPair = Math.max(1, pair.memberIds.length);
        const fullTeamSurvived = survivingMembers.length >= totalMembersInPair;
        if (fullTeamSurvived) {
          pair.score += reward;
        } else {
          // Only 1 of 2 survived (the other fell now or earlier) -> 50% step reward!
          halfPairIds.push(pairId);
          if (fallenHere.length > 0) splitPairIds.push(pairId);
          pair.score += halfReward;
        }
        pair.stats.bridgeSteps++;
      }
    }

    this.glassBridge.alivePlayerIds = [...alivePlayerSet];
    this.glassBridge.eliminatedPlayerIds = [...this.glassBridge.eliminatedPlayerIds, ...newlyFallenPlayers];
    this.glassBridge.stepHistory.push({
      stepIndex: step,
      safeSide,
      survivedPairIds: survived,
      eliminatedPairIds: eliminated,
      splitPairIds,
      halfPairIds,
    });
    this.glassBridge.alivePairIds = survived;
    this.glassBridge.eliminatedPairIds = [...this.glassBridge.eliminatedPairIds, ...eliminated];
    this.glassBridge.currentStep = step + 1;
    this.glassBridge.endsAt = null;

    const done = this.glassBridge.currentStep >= cfg.totalSteps || survived.length === 0;
    this.glassBridge.phase = done ? 'FINISHED' : 'REVEALED';
    if (done) {
      this.glassBridge.summaryText =
        survived.length > 0
          ? `🏆 ${survived.length} ĐỘI (${this.glassBridge.alivePlayerIds.length} NGƯỜI) VƯỢT THÀNH CÔNG CẢ ${cfg.totalSteps} BẬC CẦU BĂNG!`
          : `💥 TOÀN BỘ NGƯỜI CHƠI ĐÃ RƠI XUỐNG HỒ TUYẾT Ở BẬC #${step + 1}!`;
    }

    this.pushToast(
      survived.length > 0 ? 'dual' : 'danger',
      `BẬC #${step + 1}: Ô ${safeSide === 0 ? 'TRÁI ❄️' : 'PHẢI 🔥'} AN TOÀN!`,
      `${survived.length} đội đi tiếp (${this.glassBridge.alivePlayerIds.length} người sống) • ${newlyFallenPlayers.length} người rơi hồ tuyết!`,
      newlyFallenPlayers.length > 0 ? 'shatter' : 'correct'
    );
    this.emitChange();
    return { ok: true };
  }

  // ==========================================
  // VÒNG TRÒN SINH TỒN (Survival Circle — 1 Life Elimination, 12s Turn, Auto-Grading)
  // ==========================================

  private initSurvivalCircleForTopic(topicIndex: number): void {
    const safeIdx = ((topicIndex % KRILLION_TOPICS.length) + KRILLION_TOPICS.length) % KRILLION_TOPICS.length;
    const pairIds = Object.keys(this.pairs);
    this.survivalCircle = {
      phase: 'IDLE',
      topicIndex: safeIdx,
      circlePairIds: [...pairIds],
      alivePairIds: [...pairIds],
      eliminatedPairIds: [],
      currentTurnPairId: pairIds[0] ?? null,
      turnDurationSec: 12,
      turnStartedAt: null,
      turnEndsAt: null,
      remainingMsOnPause: null,
      calledItems: [],
      lastAttempt: null,
      liveDraft: '',
      winnerPairIds: [],
      rewardPoints: 300,
      summaryText: null,
    };
  }

  private getNextAliveSurvivalPairId(fromPairId: string | null): string | null {
    const { circlePairIds, alivePairIds } = this.survivalCircle;
    if (alivePairIds.length === 0 || circlePairIds.length === 0) return null;
    const aliveSet = new Set(alivePairIds);
    const startIdx = fromPairId ? circlePairIds.indexOf(fromPairId) : -1;
    for (let offset = 1; offset <= circlePairIds.length; offset++) {
      const candidate = circlePairIds[(startIdx + offset + circlePairIds.length) % circlePairIds.length];
      if (aliveSet.has(candidate)) return candidate;
    }
    return alivePairIds[0] ?? null;
  }

  private startSurvivalTurnTimer(durationMs: number): void {
    this.clearRoundTimer();
    const now = Date.now();
    this.survivalCircle.turnStartedAt = now;
    this.survivalCircle.turnEndsAt = now + durationMs;
    this.survivalCircle.remainingMsOnPause = null;
    const activeAtStart = this.survivalCircle.currentTurnPairId;
    this.scheduleRoundTimeout(durationMs + 150, () => {
      if (
        this.round === 'GLASS_BRIDGE' &&
        this.survivalCircle.phase === 'RUNNING' &&
        this.survivalCircle.currentTurnPairId === activeAtStart
      ) {
        this.handleSurvivalTimeout();
      }
    });
  }

  private finishSurvivalTopic(winnerIds: string[], reasonText: string): void {
    this.clearRoundTimer();
    const reward = this.survivalCircle.rewardPoints || 300;
    this.survivalCircle.phase = 'FINISHED';
    this.survivalCircle.turnEndsAt = null;
    this.survivalCircle.remainingMsOnPause = null;
    this.survivalCircle.currentTurnPairId = null;
    this.survivalCircle.liveDraft = '';
    this.survivalCircle.winnerPairIds = [...winnerIds];

    const winnerNames: string[] = [];
    for (const pid of winnerIds) {
      const pair = this.pairs[pid];
      if (!pair) continue;
      pair.score += reward;
      pair.stats.bridgeSteps = (pair.stats.bridgeSteps ?? 0) + 1;
      winnerNames.push(pair.name);
    }

    const runnerUpParts: string[] = [];
    const totalCirclePairs = this.survivalCircle.circlePairIds.length;
    if (totalCirclePairs >= 2) {
      const winnerSet = new Set(winnerIds);
      const elimReversed = [...this.survivalCircle.eliminatedPairIds]
        .reverse()
        .filter((id) => !winnerSet.has(id));
      const secondId = elimReversed[0];
      if (secondId && this.pairs[secondId]) {
        this.pairs[secondId].score += 150;
        runnerUpParts.push(`#2 ${this.pairs[secondId].name} (+150)`);
      }
      if (totalCirclePairs >= 3) {
        const thirdId = elimReversed[1];
        if (thirdId && this.pairs[thirdId]) {
          this.pairs[thirdId].score += 75;
          runnerUpParts.push(`#3 ${this.pairs[thirdId].name} (+75)`);
        }
      }
    }
    const bonusStr = runnerUpParts.length > 0 ? ` • ${runnerUpParts.join(' • ')}` : '';

    this.survivalCircle.summaryText =
      winnerNames.length > 0
        ? `🏆 ${winnerNames.join(', ')} CHIẾN THẮNG (+${reward} SS)${bonusStr}! ${reasonText}`
        : `💥 Chủ đề kết thúc!${bonusStr} ${reasonText}`;

    this.pushToast(
      winnerNames.length > 0 ? 'dual' : 'info',
      winnerNames.length > 0 ? `🏆 ${winnerNames.join(', ')} SỐNG SÓT!` : '🏁 HẾT CHỦ ĐỀ!',
      winnerNames.length > 0 ? `+${reward} Skystone${bonusStr} • ${reasonText}` : reasonText,
      'victory'
    );
    this.emitChange();
  }

  private handleSurvivalTimeout(): void {
    const sc = this.survivalCircle;
    const timedOutPairId = sc.currentTurnPairId;
    if (!timedOutPairId) return;
    const timedOutPair = this.pairs[timedOutPairId];

    sc.alivePairIds = sc.alivePairIds.filter((id) => id !== timedOutPairId);
    if (!sc.eliminatedPairIds.includes(timedOutPairId)) {
      sc.eliminatedPairIds.push(timedOutPairId);
    }
    sc.liveDraft = '';

    this.pushToast(
      'danger',
      `💀 ${timedOutPair?.name ?? 'Đội'} BỊ LOẠI!`,
      'Hết 12 giây chưa trả lời đúng!',
      'shatter'
    );

    if (sc.circlePairIds.length >= 2 && sc.alivePairIds.length <= 1) {
      const winners = [...sc.alivePairIds];
      this.finishSurvivalTopic(
        winners,
        winners.length === 1 ? 'Đội cuối cùng trụ lại vòng tròn!' : 'Không còn đội nào sống sót!'
      );
      return;
    }
    if (sc.alivePairIds.length === 0) {
      this.finishSurvivalTopic([], 'Hết thời gian ở chế độ thử nghiệm.');
      return;
    }

    const nextPairId = this.getNextAliveSurvivalPairId(timedOutPairId);
    sc.currentTurnPairId = nextPairId;
    this.startSurvivalTurnTimer(sc.turnDurationSec * 1000);
    this.emitChange();
  }

  public hostSurvivalSelectTopic(topicIndex: number): AckResult {
    this.clearRoundTimer();
    this.round = 'GLASS_BRIDGE';
    this.initSurvivalCircleForTopic(topicIndex);
    const topic = getKrillionTopicByIndex(this.survivalCircle.topicIndex);
    this.pushToast(
      'info',
      `🎯 CHỦ ĐỀ #${topic?.index ?? 1} ĐÃ SẴN SÀNG!`,
      'Chủ đề bí mật sẽ lộ diện ngay khi MC bấm BẮT ĐẦU!',
      'start'
    );
    this.emitChange();
    return { ok: true };
  }

  public hostSurvivalNextTopic(): AckResult {
    const nextIdx = (this.survivalCircle.topicIndex + 1) % KRILLION_TOPICS.length;
    return this.hostSurvivalSelectTopic(nextIdx);
  }

  public hostSurvivalReset(): AckResult {
    return this.hostSurvivalSelectTopic(this.survivalCircle.topicIndex);
  }

  public hostSurvivalStartOrPause(): AckResult {
    this.round = 'GLASS_BRIDGE';
    const sc = this.survivalCircle;
    if (sc.phase === 'RUNNING') {
      this.clearRoundTimer();
      const rem = Math.max(1000, (sc.turnEndsAt ?? Date.now()) - Date.now());
      sc.phase = 'PAUSED';
      sc.turnEndsAt = null;
      sc.remainingMsOnPause = rem;
      this.emitChange();
      return { ok: true };
    }

    if (sc.phase === 'PAUSED') {
      if (!sc.currentTurnPairId || !sc.alivePairIds.includes(sc.currentTurnPairId)) {
        sc.currentTurnPairId = sc.alivePairIds[0] ?? null;
      }
      if (!sc.currentTurnPairId) return { ok: false, error: 'Không có đội nào để tiếp tục!' };
      sc.phase = 'RUNNING';
      this.startSurvivalTurnTimer(sc.remainingMsOnPause ?? sc.turnDurationSec * 1000);
      this.emitChange();
      return { ok: true };
    }

    if (sc.phase === 'FINISHED' || sc.circlePairIds.length === 0) {
      this.initSurvivalCircleForTopic(sc.topicIndex);
    }
    const fresh = this.survivalCircle;
    if (fresh.alivePairIds.length === 0) {
      return { ok: false, error: 'Chưa có đội nào tham gia!' };
    }
    if (!fresh.currentTurnPairId || !fresh.alivePairIds.includes(fresh.currentTurnPairId)) {
      fresh.currentTurnPairId = fresh.alivePairIds[0];
    }
    fresh.phase = 'RUNNING';
    this.startSurvivalTurnTimer(fresh.turnDurationSec * 1000);
    const activePair = this.pairs[fresh.currentTurnPairId];
    const topic = getKrillionTopicByIndex(fresh.topicIndex);
    this.pushToast(
      'info',
      `⚡ CHỦ ĐỀ #${topic?.index ?? 1}: ${topic?.title ?? 'VÒNG TRÒN SINH TỒN'}`,
      `Lượt đầu: ${activePair?.name ?? 'Đội 1'} (12 giây) • Gõ tên tướng!`,
      'start'
    );
    this.emitChange();
    return { ok: true };
  }

  public hostSurvivalOverride(customLabel?: string): AckResult {
    const sc = this.survivalCircle;
    if (this.round !== 'GLASS_BRIDGE' || (sc.phase !== 'RUNNING' && sc.phase !== 'PAUSED')) {
      return { ok: false, error: 'Vòng chưa chạy để duyệt tay.' };
    }
    const activePairId = sc.currentTurnPairId;
    if (!activePairId) return { ok: false, error: 'Không có đội đang tới lượt.' };

    const label =
      (customLabel ?? '').trim() ||
      sc.liveDraft.trim() ||
      (sc.lastAttempt && sc.lastAttempt.pairId === activePairId ? sc.lastAttempt.rawInput.trim() : '');
    if (!label) {
      return { ok: false, error: 'Chưa có đáp án đang gõ để duyệt tay! Hãy nhập tên hoặc chờ đội gõ.' };
    }

    const pair = this.pairs[activePairId];
    const now = Date.now();
    sc.calledItems.push({
      itemId: `override_${genId('ov')}`,
      canonicalName: label,
      rawInput: label,
      pairId: activePairId,
      pairName: pair?.name ?? 'Đội',
      playerName: 'Host Override',
      at: now,
      isOverride: true,
    });
    sc.lastAttempt = {
      rawInput: label,
      pairId: activePairId,
      pairName: pair?.name ?? 'Đội',
      playerName: 'Host Override',
      status: 'OVERRIDE',
      canonicalName: label,
      message: `Host duyệt tay: ${label}`,
      at: now,
    };
    sc.liveDraft = '';

    const nextPairId = this.getNextAliveSurvivalPairId(activePairId);
    sc.currentTurnPairId = nextPairId;
    if (sc.phase === 'RUNNING') {
      this.startSurvivalTurnTimer(sc.turnDurationSec * 1000);
    } else {
      sc.remainingMsOnPause = sc.turnDurationSec * 1000;
    }

    this.pushToast('success', `✅ HOST DUYỆT: ${label}`, `Chuyển lượt sang ${nextPairId ? this.pairs[nextPairId]?.name : ''}`, 'correct');
    this.emitChange();
    return { ok: true };
  }

  public playerSurvivalDraft(playerId: string, text: string): void {
    if (this.paused) return;
    if (this.round !== 'GLASS_BRIDGE' || this.survivalCircle.phase !== 'RUNNING') return;
    const p = this.players[playerId];
    if (!p?.pairId || p.pairId !== this.survivalCircle.currentTurnPairId) return;
    const cleaned = String(text ?? '').slice(0, 60);
    if (this.survivalCircle.liveDraft !== cleaned) {
      this.survivalCircle.liveDraft = cleaned;
      this.emitChange(false);
    }
  }

  public playerSurvivalSubmit(playerId: string, rawInput: string): AckResult<{ code: 'ACCEPTED' | 'DUPLICATE' | 'INVALID'; canonicalName?: string }> {
    if (this.paused) return { ok: false, error: 'Trò chơi đang tạm dừng.' };
    const sc = this.survivalCircle;
    if (this.round !== 'GLASS_BRIDGE' || sc.phase !== 'RUNNING') {
      return { ok: false, error: 'Chưa tới thời gian nhập đáp án.' };
    }
    const p = this.players[playerId];
    if (!p?.pairId) return { ok: false, error: 'Bạn chưa vào đội.' };
    if (p.pairId !== sc.currentTurnPairId) {
      return { ok: false, error: 'Chưa tới lượt đội của bạn!' };
    }
    const trimmed = String(rawInput ?? '').trim();
    if (!trimmed) return { ok: false, error: 'Hãy nhập tên tướng!' };

    const pair = this.pairs[p.pairId];
    const topic = getKrillionTopicByIndex(sc.topicIndex);
    if (!topic) return { ok: false, error: 'Chủ đề không hợp lệ.' };

    const now = Date.now();
    const matched = matchKrillionAnswer(sc.topicIndex, trimmed);
    if (!matched) {
      // Check if it duplicates a Host-overridden entry using shared normalizer
      const normTrim = normalizeKrillionText(trimmed);
      const dupOverride = sc.calledItems.find(
        (c) => normalizeKrillionText(c.canonicalName) === normTrim
      );
      if (dupOverride) {
        sc.lastAttempt = {
          rawInput: trimmed,
          pairId: p.pairId,
          pairName: pair?.name ?? 'Đội',
          playerName: p.name,
          status: 'DUPLICATE',
          canonicalName: dupOverride.canonicalName,
          message: 'Bị trùng! Đã có đội gọi rồi!',
          at: now,
        };
        this.emitChange(false);
        return { ok: false, error: 'Bị trùng! Đã có đội gọi rồi!', data: { code: 'DUPLICATE', canonicalName: dupOverride.canonicalName } };
      }
      sc.lastAttempt = {
        rawInput: trimmed,
        pairId: p.pairId,
        pairName: pair?.name ?? 'Đội',
        playerName: p.name,
        status: 'INVALID',
        message: 'Không hợp lệ!',
        at: now,
      };
      this.emitChange(false);
      return { ok: false, error: 'Không hợp lệ!', data: { code: 'INVALID' } };
    }

    const alreadyCalled = sc.calledItems.some((c) => c.itemId === matched.id);
    if (alreadyCalled) {
      sc.lastAttempt = {
        rawInput: trimmed,
        pairId: p.pairId,
        pairName: pair?.name ?? 'Đội',
        playerName: p.name,
        status: 'DUPLICATE',
        canonicalName: matched.name,
        message: 'Bị trùng! Đã có đội gọi rồi!',
        at: now,
      };
      this.emitChange(false);
      return { ok: false, error: 'Bị trùng! Đã có đội gọi rồi!', data: { code: 'DUPLICATE', canonicalName: matched.name } };
    }

    sc.calledItems.push({
      itemId: matched.id,
      canonicalName: matched.name,
      rawInput: trimmed,
      pairId: p.pairId,
      pairName: pair?.name ?? 'Đội',
      playerName: p.name,
      at: now,
    });
    sc.lastAttempt = {
      rawInput: trimmed,
      pairId: p.pairId,
      pairName: pair?.name ?? 'Đội',
      playerName: p.name,
      status: 'ACCEPTED',
      canonicalName: matched.name,
      message: `${matched.name} — CHÍNH XÁC!`,
      at: now,
    };
    sc.liveDraft = '';
    p.emote = { text: `✅ ${matched.name}!`, expiresAt: now + 2200 };

    const distinctOfficialCount = sc.calledItems.filter((c) => !c.isOverride).length;
    if (distinctOfficialCount >= topic.items.length) {
      this.finishSurvivalTopic([...sc.alivePairIds], `Đã gọi sạch toàn bộ ${topic.items.length} đáp án của chủ đề!`);
      return { ok: true, data: { code: 'ACCEPTED', canonicalName: matched.name } };
    }

    const nextPairId = this.getNextAliveSurvivalPairId(p.pairId);
    sc.currentTurnPairId = nextPairId;
    this.startSurvivalTurnTimer(sc.turnDurationSec * 1000);
    this.emitChange();
    return { ok: true, data: { code: 'ACCEPTED', canonicalName: matched.name } };
  }

  // ==========================================
  // R8: VỀ ĐÍCH — KHẮC ẤN SOULBURN (Soulburn +200% / -50% + Host Steal +50% / -50%)
  // ==========================================

  private getSoulburnConfig(): SoulburnConfigContent {
    const now = Date.now();
    if (now - this.round8LastStatAt > 2000) {
      this.round8LastStatAt = now;
      const mtime = getRound8MtimeMs();
      if (mtime > 0 && mtime !== this.round8LoadedMtimeMs) {
        const fresh = loadRound8SoulburnQuestions();
        if (fresh && fresh.length > 0) {
          this.content.soulburnFinale = {
            questionsPerPair: this.content.soulburnFinale?.questionsPerPair ?? 3,
            tierTimeLimitSec: { 200: 12, 400: 15, 600: 18 },
            questions: fresh,
          };
          this.round8LoadedMtimeMs = mtime;
        }
      }
    }
    const cfg = this.content.soulburnFinale;
    if (cfg && Array.isArray(cfg.questions)) return cfg;
    return {
      questionsPerPair: 3,
      tierTimeLimitSec: { 200: 12, 400: 15, 600: 18 },
      questions: [],
    };
  }

  public hostSoulburnSelectPair(pairId: string): AckResult {
    const pair = this.pairs[pairId];
    if (!pair) return { ok: false, error: 'Không tìm thấy đội.' };
    this.pushUndoSnapshot(`Mời ${pair.name} lên sàn`);
    const cfg = this.getSoulburnConfig();
    this.clearRoundTimer();
    this.round = 'SOULBURN_FINALE';
    const defaultPack: SoulburnTier[] = Array.from({ length: cfg.questionsPerPair }, (_, i) =>
      i === 0 ? 200 : i === 1 ? 400 : 600
    );
    const usedMap = { ...(this.soulburnFinale.soulburnUsedByPair ?? {}) };
    this.soulburnFinale = {
      ...this.soulburnFinale,
      phase: 'PACK_SELECT',
      activePairId: pair.id,
      pack: defaultPack,
      packApprovedBy: [],
      soulburnVoteBy: [],
      currentSlotIndex: 0,
      currentQuestionId: null,
      soulburnArmed: false,
      soulburnUsed: Boolean(usedMap[pair.id]),
      soulburnUsedByPair: usedMap,
      answerRevealed: false,
      startedAt: null,
      endsAt: null,
      durationSec: null,
      submittedText: null,
      submittedBy: null,
      autoMatched: false,
      memberSubmissions: {},
      answerConflict: false,
      stealEndsAt: null,
      stealBuzzPairId: null,
      stealBuzzBy: null,
      stealResult: null,
      slotResults: [],
      summaryText: null,
    };
    this.pushToast('info', `🔥 ${pair.name.toUpperCase()} LÊN SÀN VỀ ĐÍCH!`, 'Chọn gói 3 câu hỏi (200 / 400 / 600 SS)!', 'start');
    this.emitChange();
    return { ok: true };
  }

  public setSoulburnPack(pack: SoulburnTier[], confirm = false, byPlayerId?: string): AckResult {
    if (this.round !== 'SOULBURN_FINALE' || this.soulburnFinale.phase !== 'PACK_SELECT') {
      return { ok: false, error: 'Không ở bước chọn gói.' };
    }
    if (byPlayerId) {
      const p = this.players[byPlayerId];
      if (!p?.pairId || p.pairId !== this.soulburnFinale.activePairId) {
        return { ok: false, error: 'Chỉ đội đang lên sàn mới chọn được gói.' };
      }
    }
    const cfg = this.getSoulburnConfig();
    if (!Array.isArray(pack) || pack.length !== cfg.questionsPerPair) {
      return { ok: false, error: `Gói phải có đúng ${cfg.questionsPerPair} câu.` };
    }
    const valid = pack.every((t) => t === 200 || t === 400 || t === 600);
    if (!valid) return { ok: false, error: 'Mức điểm chỉ nhận 200, 400 hoặc 600.' };

    const packChanged =
      pack.length !== this.soulburnFinale.pack.length ||
      pack.some((t, i) => this.soulburnFinale.pack[i] !== t);

    this.soulburnFinale.pack = [...pack];
    if (packChanged) {
      this.soulburnFinale.packApprovedBy = [];
    }

    if (confirm) {
      // Nếu là người chơi chốt gói và có đồng đội online -> bắt buộc CẢ 2 ĐỒNG THUẬN (2/2)!
      if (byPlayerId) {
        const player = this.players[byPlayerId];
        const partner = player ? this.getActivePartner(player) : null;
        if (partner) {
          const approved = new Set(this.soulburnFinale.packApprovedBy ?? []);
          approved.add(byPlayerId);
          this.soulburnFinale.packApprovedBy = [...approved];
          if (!approved.has(partner.id)) {
            this.pushToast(
              'info',
              `🤝 ${player?.name ?? 'Thành viên'} ĐỀ XUẤT GÓI ${pack.join(' – ')} SS (1/2)`,
              `Chờ ${partner.name} bấm ĐỒNG Ý CHỐT GÓI để xác nhận!`
            );
            this.emitChange();
            return { ok: true };
          }
        }
      }

      this.soulburnFinale.packApprovedBy = [];
      this.soulburnFinale.soulburnVoteBy = [];
      this.soulburnFinale.phase = 'READY';
      this.soulburnFinale.currentSlotIndex = 0;
      this.soulburnFinale.soulburnArmed = false;
      const activeId = this.soulburnFinale.activePairId;
      this.soulburnFinale.soulburnUsed = Boolean(activeId && this.soulburnFinale.soulburnUsedByPair?.[activeId]);
      this.soulburnFinale.answerRevealed = false;
      this.soulburnFinale.slotResults = pack.map((tier, idx) => ({
        slotIndex: idx,
        tier,
        questionId: null,
        soulburn: false,
        verdict: 'PENDING',
        pointsDelta: 0,
      }));
      const activePair = activeId ? this.pairs[activeId] : null;
      this.pushToast(
        'success',
        `CHỐT GÓI: ${pack.join(' – ')} SS!`,
        `${activePair?.name ?? 'Đội thi'} có thể đồng thuận bật 🔥 SOULBURN trước khi mở câu!`,
        'lock'
      );
    }
    this.emitChange();
    return { ok: true };
  }

  public toggleSoulburnArm(armed: boolean, byPlayerId?: string): AckResult {
    if (this.round !== 'SOULBURN_FINALE' || this.soulburnFinale.phase !== 'READY') {
      return { ok: false, error: 'Chỉ bật/tắt Soulburn trước khi mở câu hỏi.' };
    }
    if (this.soulburnFinale.soulburnUsed) {
      return { ok: false, error: 'Đội đã dùng Soulburn trong Vòng 8 rồi!' };
    }
    if (byPlayerId) {
      const p = this.players[byPlayerId];
      if (!p?.pairId || p.pairId !== this.soulburnFinale.activePairId) {
        return { ok: false, error: 'Chỉ đội đang lên sàn mới bật được Soulburn.' };
      }
      const partner = this.getActivePartner(p);
      if (partner && armed && !this.soulburnFinale.soulburnArmed) {
        const votes = new Set(this.soulburnFinale.soulburnVoteBy ?? []);
        votes.add(byPlayerId);
        this.soulburnFinale.soulburnVoteBy = [...votes];
        if (!votes.has(partner.id)) {
          this.pushToast(
            'info',
            `🔥 ${p.name} ĐỀ XUẤT BẬT SOULBURN (1/2)`,
            `Chờ ${partner.name} bấm ĐỒNG Ý BẬT SOULBURN để kích hoạt!`
          );
          this.emitChange();
          return { ok: true };
        }
      }
    }
    this.pushUndoSnapshot(armed ? 'Bật Soulburn' : 'Tắt Soulburn');
    this.soulburnFinale.soulburnArmed = armed;
    this.soulburnFinale.soulburnVoteBy = [];
    const tier = this.soulburnFinale.pack[this.soulburnFinale.currentSlotIndex] ?? 400;
    const half = Math.round(tier / 2);
    const activePair = this.soulburnFinale.activePairId ? this.pairs[this.soulburnFinale.activePairId] : null;
    if (armed) {
      this.pushToast(
        'dual',
        `🔥 ${activePair?.name ?? 'ĐỘI THI'} KHẮC ẤN SOULBURN!`,
        `Câu #${this.soulburnFinale.currentSlotIndex + 1} (${tier} SS): Đúng +${tier * 2} SS • Sai -${half} SS!`,
        'soulburn'
      );
    } else {
      this.pushToast('info', 'Đã hủy chọn Soulburn', 'Vẫn còn 1 lượt Soulburn cho các câu sau.');
    }
    this.emitChange();
    return { ok: true };
  }

  public hostSoulburnResetUse(pairId?: string): AckResult {
    const targetId = pairId || this.soulburnFinale.activePairId;
    if (!targetId || !this.pairs[targetId]) {
      return { ok: false, error: 'Chưa chọn đội để reset lượt Soulburn.' };
    }
    const pair = this.pairs[targetId];
    this.pushUndoSnapshot(`Reset lượt Soulburn (${pair.name})`);
    if (!this.soulburnFinale.soulburnUsedByPair) {
      this.soulburnFinale.soulburnUsedByPair = {};
    }
    this.soulburnFinale.soulburnUsedByPair[targetId] = false;
    if (targetId === this.soulburnFinale.activePairId) {
      this.soulburnFinale.soulburnUsed = false;
      this.soulburnFinale.soulburnArmed = false;
      this.soulburnFinale.soulburnVoteBy = [];
    }
    this.pushToast('info', `🔄 ĐÃ RESET LƯỢT SOULBURN`, `${pair.name} có lại 1 lượt Soulburn.`);
    this.emitChange();
    return { ok: true };
  }

  private getSoulburnQuestionGroup(q: { id: string; category?: string; mediaType?: string }): string {
    const cat = (q.category ?? '').trim().toLowerCase();
    if (!cat) return q.mediaType && q.mediaType !== 'none' ? q.mediaType : q.id;
    if (cat.includes('toán')) return 'math';
    if (cat.includes('lore')) return 'lore';
    if (cat.includes('pixel')) return 'image_pixel';
    if (cat.includes('silhouette') || cat.includes('bóng')) return 'image_silhouette';
    if (cat.includes('artifact')) return 'zoom_artifact';
    if (cat.includes('zoom') && cat.includes('hero')) return 'zoom_hero';
    if (cat.includes('độc quyền (ee)') || cat.includes('(ee)')) return 'ee';
    if (cat.includes('icon skill')) return 'skill_icon';
    if (cat.includes('audio s3')) return 'audio_s3';
    if (cat.includes('ost')) return 'audio_ost';
    if (cat.includes('tên s3')) return 's3_name';
    if (cat.includes('thoại s3')) return 's3_quote';
    if (cat.includes('buff')) return 'buff';
    if (cat.includes('hệ thống') || cat.includes('kỷ lục')) return 'system';
    return cat;
  }

  private pickSoulburnQuestionForSlot(
    cfg: SoulburnConfigContent,
    tier: SoulburnTier,
    usedTurnGroups: Set<string>
  ) {
    const pool = cfg.questions.filter((q) => q.tier === tier);
    const usedIds = new Set(this.soulburnFinale.usedQuestionIds);
    const unused = pool.filter((q) => !usedIds.has(q.id));
    const unusedDiffGroup = unused.filter((q) => !usedTurnGroups.has(this.getSoulburnQuestionGroup(q)));
    const poolDiffGroup = pool.filter((q) => !usedTurnGroups.has(this.getSoulburnQuestionGroup(q)));

    const candidates =
      unusedDiffGroup.length > 0
        ? unusedDiffGroup
        : poolDiffGroup.length > 0
          ? poolDiffGroup
          : unused.length > 0
            ? unused
            : pool;

    if (candidates.length === 0) return undefined;

    // Pick uniformly among distinct groups first so large categories don't dominate every turn
    const byGroup = new Map<string, typeof candidates>();
    for (const q of candidates) {
      const grp = this.getSoulburnQuestionGroup(q);
      const arr = byGroup.get(grp);
      if (arr) arr.push(q);
      else byGroup.set(grp, [q]);
    }
    const groups = [...byGroup.values()];
    const chosenGroup = groups[Math.floor(Math.random() * groups.length)];
    return chosenGroup[Math.floor(Math.random() * chosenGroup.length)];
  }

  public hostSoulburnOpenQuestion(questionId?: string): AckResult {
    if (this.round !== 'SOULBURN_FINALE' || this.soulburnFinale.phase !== 'READY') {
      return { ok: false, error: 'Chưa sẵn sàng mở câu hỏi.' };
    }
    const cfg = this.getSoulburnConfig();
    const slot = this.soulburnFinale.currentSlotIndex;
    const tier = this.soulburnFinale.pack[slot] ?? 400;
    const usedTurnGroups = new Set<string>();
    for (const sr of this.soulburnFinale.slotResults) {
      if (!sr.questionId) continue;
      const prevQ = cfg.questions.find((item) => item.id === sr.questionId);
      if (prevQ) usedTurnGroups.add(this.getSoulburnQuestionGroup(prevQ));
    }
    const explicit = questionId ? cfg.questions.find((q) => q.id === questionId) : undefined;
    const chosen = explicit ?? this.pickSoulburnQuestionForSlot(cfg, tier, usedTurnGroups) ?? cfg.questions[0];
    if (!chosen) return { ok: false, error: 'Thiếu câu hỏi Về Đích trong content.json!' };

    this.pushUndoSnapshot(`Mở câu #${slot + 1} (${tier} SS)`);

    if (!this.soulburnFinale.usedQuestionIds.includes(chosen.id)) {
      this.soulburnFinale.usedQuestionIds.push(chosen.id);
    }
    const limitSec = chosen.timeLimitSec ?? cfg.tierTimeLimitSec[tier] ?? 12;
    const now = Date.now();
    const durMs = Math.max(5, limitSec) * 1000;
    this.clearPause();
    const isSb = this.soulburnFinale.soulburnArmed;
    if (isSb) {
      this.soulburnFinale.soulburnUsed = true;
      if (this.soulburnFinale.activePairId) {
        if (!this.soulburnFinale.soulburnUsedByPair) this.soulburnFinale.soulburnUsedByPair = {};
        this.soulburnFinale.soulburnUsedByPair[this.soulburnFinale.activePairId] = true;
      }
    }

    this.soulburnFinale.currentQuestionId = chosen.id;
    this.soulburnFinale.phase = 'QUESTION_OPEN';
    this.soulburnFinale.answerRevealed = false;
    this.soulburnFinale.startedAt = now;
    this.soulburnFinale.durationSec = limitSec;
    this.soulburnFinale.endsAt = now + durMs;
    this.soulburnFinale.submittedText = null;
    this.soulburnFinale.submittedBy = null;
    this.soulburnFinale.autoMatched = false;
    this.soulburnFinale.memberSubmissions = {};
    this.soulburnFinale.answerConflict = false;
    this.soulburnFinale.soulburnVoteBy = [];
    this.soulburnFinale.stealEndsAt = null;
    this.soulburnFinale.stealBuzzPairId = null;
    this.soulburnFinale.stealBuzzBy = null;
    this.soulburnFinale.stealResult = null;
    if (this.soulburnFinale.slotResults[slot]) {
      this.soulburnFinale.slotResults[slot].questionId = chosen.id;
      this.soulburnFinale.slotResults[slot].prompt = chosen.prompt;
      this.soulburnFinale.slotResults[slot].soulburn = isSb;
    }

    this.pushToast(
      isSb ? 'dual' : 'info',
      isSb ? `🔥 CÂU #${slot + 1} (${tier} SS × 2 SOULBURN)!` : `CÂU #${slot + 1} (${tier} SS)`,
      `Trả lời trong ${limitSec} giây!`,
      isSb ? 'soulburn' : 'start'
    );
    this.scheduleRoundTimeout(durMs + 200, () => {
      if (this.round === 'SOULBURN_FINALE' && this.soulburnFinale.phase === 'QUESTION_OPEN') {
        this.pushToast('warning', '⏱️ HẾT GIỜ!', 'MC bấm ĐÚNG hoặc SAI để chấm điểm!', 'timeup');
        this.hostSoulburnLockQuestion();
      }
    });
    this.emitChange();
    return { ok: true };
  }

  public playerSubmitSoulburnAnswer(playerId: string, text: string): AckResult {
    if (this.paused) return { ok: false, error: 'Trò chơi đang tạm dừng.' };
    if (this.round !== 'SOULBURN_FINALE') return { ok: false, error: 'Câu hỏi chưa mở.' };
    const isStealAnswer = this.soulburnFinale.phase === 'STEAL' && Boolean(this.soulburnFinale.stealBuzzPairId);
    if (this.soulburnFinale.phase !== 'QUESTION_OPEN' && !isStealAnswer) {
      return { ok: false, error: 'Câu hỏi chưa mở.' };
    }
    const player = this.players[playerId];
    const answeringPairId = isStealAnswer ? this.soulburnFinale.stealBuzzPairId : this.soulburnFinale.activePairId;
    if (!player?.pairId || player.pairId !== answeringPairId) {
      return { ok: false, error: 'Chưa tới lượt đội bạn.' };
    }
    const clean = text.trim().slice(0, 100);
    if (!clean) return { ok: false, error: 'Nhập đáp án!' };
    const cfg = this.getSoulburnConfig();
    const q = cfg.questions.find((item) => item.id === this.soulburnFinale.currentQuestionId);
    const matched = q ? isAnswerMatch(clean, q.acceptedAnswers, q.answer) : false;

    if (!this.soulburnFinale.memberSubmissions) this.soulburnFinale.memberSubmissions = {};
    this.soulburnFinale.memberSubmissions[playerId] = {
      playerId,
      playerName: player.name,
      text: clean,
      autoMatched: matched,
      submittedAt: Date.now(),
    };

    const subs = Object.values(this.soulburnFinale.memberSubmissions);
    const anyRight = subs.some((s) => s.autoMatched);
    const anyWrong = subs.some((s) => !s.autoMatched);
    const conflict = subs.length >= 2 && anyRight && anyWrong;

    this.soulburnFinale.answerConflict = conflict;
    this.soulburnFinale.autoMatched = anyRight;
    this.soulburnFinale.submittedText = subs.length >= 2
      ? subs.map((s) => `${s.playerName}: ${s.text}`).join(' | ')
      : clean;
    this.soulburnFinale.submittedBy = subs.map((s) => s.playerName).join(' & ');

    player.emote = { text: conflict ? '⚠️ LỆCH ĐÁP ÁN!' : 'ĐÃ TRẢ LỜI!', expiresAt: Date.now() + 2500 };
    const activePair = this.pairs[player.pairId];
    if (activePair) {
      this.pushToast(
        conflict ? 'warning' : 'info',
        conflict ? `⚠️ ${activePair.name} LỆCH ĐÁP ÁN (1 ĐÚNG 1 SAI)!` : `📨 ${activePair.name} ĐÃ CHỐT`,
        `"${clean}"`,
        'lock'
      );
    }
    this.emitChange(false);
    return { ok: true };
  }

  public hostSoulburnLockQuestion(): AckResult {
    this.clearRoundTimer();
    if (this.soulburnFinale.phase === 'QUESTION_OPEN') {
      this.soulburnFinale.phase = 'LOCKED';
      this.soulburnFinale.endsAt = null;
      this.emitChange();
    }
    return { ok: true };
  }

  public hostSoulburnJudge(correct: boolean): AckResult {
    if (this.round !== 'SOULBURN_FINALE' || (this.soulburnFinale.phase !== 'QUESTION_OPEN' && this.soulburnFinale.phase !== 'LOCKED')) {
      return { ok: false, error: 'Không có câu hỏi để chấm.' };
    }
    this.clearRoundTimer();
    const pair = this.soulburnFinale.activePairId ? this.pairs[this.soulburnFinale.activePairId] : null;
    if (!pair) return { ok: false, error: 'Thiếu đội đang thi.' };

    const slot = this.soulburnFinale.currentSlotIndex;
    const tier = this.soulburnFinale.pack[slot] ?? 400;
    const half = Math.round(tier / 2);
    const isSb = this.soulburnFinale.soulburnArmed;
    const hasConflict = Boolean(this.soulburnFinale.answerConflict);
    const conflictPenalty = correct && hasConflict ? Math.round(tier * 0.25) : 0;
    const delta = correct ? (isSb ? tier * 2 : tier) - conflictPenalty : (isSb ? -half : 0);

    this.pushUndoSnapshot(
      `Chấm ${correct ? 'ĐÚNG' : 'SAI'} (${pair.name} ${delta >= 0 ? `+${delta}` : delta} SS)`
    );

    pair.score += delta;
    if (correct && isSb) {
      pair.stats.soulburnWins = (pair.stats.soulburnWins ?? 0) + 1;
    }

    const cfg = this.getSoulburnConfig();
    const q = cfg.questions.find((item) => item.id === this.soulburnFinale.currentQuestionId);
    if (this.soulburnFinale.slotResults[slot]) {
      this.soulburnFinale.slotResults[slot] = {
        ...this.soulburnFinale.slotResults[slot],
        verdict: correct ? 'CORRECT' : 'WRONG',
        pointsDelta: delta,
        answer: q?.answer,
        submittedText: this.soulburnFinale.submittedText,
        submittedBy: this.soulburnFinale.submittedBy,
      };
    }

    const logEntry: SoulburnLogEntry = {
      timestamp: Date.now(),
      pairId: pair.id,
      pairName: pair.name,
      slotIndex: slot,
      questionId: q?.id ?? this.soulburnFinale.currentQuestionId ?? 'UNKNOWN',
      tier,
      category: q?.category,
      soulburn: isSb,
      verdict: correct ? 'CORRECT' : 'WRONG',
      pointsDelta: delta,
      submittedText: this.soulburnFinale.submittedText,
      submittedBy: this.soulburnFinale.submittedBy,
      answer: q?.answer,
    };
    if (!this.soulburnFinale.sessionLog) this.soulburnFinale.sessionLog = [];
    this.soulburnFinale.sessionLog.push(logEntry);
    if (this.enablePersistence) appendRound8Log(logEntry);

    const canSteal = !correct && Object.keys(this.pairs).length > 1;
    this.soulburnFinale.phase = 'JUDGED';
    this.soulburnFinale.answerRevealed = !canSteal;
    this.soulburnFinale.endsAt = null;
    this.soulburnFinale.stealEndsAt = null;
    this.soulburnFinale.stealBuzzPairId = null;
    this.soulburnFinale.stealBuzzBy = null;
    this.soulburnFinale.stealResult = null;
    const signStr = delta > 0 ? `+${delta} SS` : delta < 0 ? `${delta} SS` : '0 SS';
    this.pushToast(
      correct ? (isSb ? 'dual' : 'success') : (isSb ? 'danger' : 'er'),
      correct ? (isSb ? `🔥 SOULBURN THÀNH CÔNG! (${signStr})` : `✅ CHÍNH XÁC! (${signStr})`) : (isSb ? `💥 SOULBURN THẤT BẠI! (${signStr})` : '❌ CHƯA CHÍNH XÁC! (0 SS)'),
      !canSteal && q ? `Đáp án: ${q.answer}` : canSteal ? 'MC có thể bấm "Mở Cướp Điểm" (5s) hoặc "Mở Đáp Án"!' : undefined,
      correct ? (isSb ? 'r8_soulburn_hit' : 'r8_correct') : (isSb ? 'r8_soulburn_fail' : 'r8_wrong')
    );
    this.emitChange();
    return { ok: true };
  }

  /** Host bấm nút "Mở Cướp Điểm" sau khi đội chính trả lời sai (đếm ngược 5 giây). */
  public hostSoulburnOpenSteal(): AckResult {
    if (this.round !== 'SOULBURN_FINALE' || this.soulburnFinale.phase !== 'JUDGED') {
      return { ok: false, error: 'Chỉ mở cướp điểm sau khi đội chính trả lời sai.' };
    }
    const slot = this.soulburnFinale.currentSlotIndex;
    const slotRes = this.soulburnFinale.slotResults[slot];
    if (!slotRes || slotRes.verdict !== 'WRONG') {
      return { ok: false, error: 'Chỉ mở cướp điểm khi đội chính trả lời sai.' };
    }
    if (slotRes.steal) {
      return { ok: false, error: 'Câu này đã chấm cướp điểm rồi.' };
    }
    if (Object.keys(this.pairs).length < 2) {
      return { ok: false, error: 'Cần ít nhất 2 đội để mở cướp điểm.' };
    }

    this.pushUndoSnapshot('Mở Cướp Điểm (5s)');
    this.clearRoundTimer();
    const tier = this.soulburnFinale.pack[slot] ?? 400;
    const half = Math.round(tier / 2);
    const stealMs = 5000;
    const now = Date.now();
    this.soulburnFinale.phase = 'STEAL';
    this.soulburnFinale.answerRevealed = false;
    this.soulburnFinale.startedAt = now;
    this.soulburnFinale.durationSec = 5;
    this.soulburnFinale.endsAt = now + stealMs;
    this.soulburnFinale.stealEndsAt = now + stealMs;
    this.soulburnFinale.stealBuzzPairId = null;
    this.soulburnFinale.stealBuzzBy = null;
    this.soulburnFinale.stealResult = null;
    this.soulburnFinale.submittedText = null;
    this.soulburnFinale.submittedBy = null;
    this.soulburnFinale.autoMatched = false;
    this.soulburnFinale.memberSubmissions = {};
    this.soulburnFinale.answerConflict = false;
    this.soulburnFinale.soulburnVoteBy = [];

    this.pushToast('warning', '🔔 MỞ CƯỚP ĐIỂM 5 GIÂY!', `Cướp đúng +${half} SS • Cướp sai -${half} SS!`, 'start');
    this.scheduleRoundTimeout(stealMs + 150, () => {
      if (this.round === 'SOULBURN_FINALE' && this.soulburnFinale.phase === 'STEAL' && !this.soulburnFinale.stealBuzzPairId) {
        this.soulburnFinale.endsAt = null;
        this.soulburnFinale.stealEndsAt = null;
        this.pushToast('info', '⏱️ HẾT 5 GIÂY CƯỚP ĐIỂM!', 'MC chọn đội cướp hoặc bấm Đóng Cướp Điểm.', 'timeup');
        this.emitChange();
      }
    });
    this.emitChange();
    return { ok: true };
  }

  /** Host chọn đội giành quyền cướp điểm. */
  public hostSoulburnSelectStealer(pairId: string): AckResult {
    if (this.round !== 'SOULBURN_FINALE' || this.soulburnFinale.phase !== 'STEAL') {
      return { ok: false, error: 'Không ở pha cướp điểm.' };
    }
    const pair = this.pairs[pairId];
    if (!pair) return { ok: false, error: 'Không tìm thấy đội.' };
    if (pair.id === this.soulburnFinale.activePairId) {
      return { ok: false, error: 'Đội chính không thể tự cướp điểm.' };
    }
    this.clearRoundTimer();
    this.soulburnFinale.stealBuzzPairId = pair.id;
    this.soulburnFinale.stealBuzzBy = 'MC chọn';
    this.soulburnFinale.endsAt = null;
    this.soulburnFinale.stealEndsAt = null;
    this.pushToast('dual', `🔔 ${pair.name} GIÀNH QUYỀN CƯỚP ĐIỂM!`, 'MC chấm ĐÚNG hoặc SAI.');
    this.emitChange();
    return { ok: true };
  }

  /** Host đóng pha cướp điểm (không ai cướp) và hiện đáp án. */
  public hostSoulburnCloseSteal(): AckResult {
    if (this.round !== 'SOULBURN_FINALE' || this.soulburnFinale.phase !== 'STEAL') {
      return { ok: false, error: 'Không ở pha cướp điểm.' };
    }
    this.pushUndoSnapshot('Đóng pha Cướp Điểm');
    this.clearRoundTimer();
    this.soulburnFinale.phase = 'JUDGED';
    this.soulburnFinale.answerRevealed = true;
    this.soulburnFinale.endsAt = null;
    this.soulburnFinale.stealEndsAt = null;
    this.soulburnFinale.stealBuzzPairId = null;
    this.soulburnFinale.stealBuzzBy = null;
    this.pushToast('info', '⏭️ KẾT THÚC PHA CƯỚP ĐIỂM', 'Không có đội nào cướp điểm.');
    this.emitChange();
    return { ok: true };
  }

  public hostSoulburnRevealAnswer(): AckResult {
    if (
      this.round !== 'SOULBURN_FINALE' ||
      (this.soulburnFinale.phase !== 'QUESTION_OPEN' &&
        this.soulburnFinale.phase !== 'LOCKED' &&
        this.soulburnFinale.phase !== 'STEAL' &&
        this.soulburnFinale.phase !== 'JUDGED')
    ) {
      return { ok: false, error: 'Chưa có câu hỏi để mở đáp án.' };
    }
    this.soulburnFinale.answerRevealed = true;
    const cfg = this.getSoulburnConfig();
    const q = cfg.questions.find((item) => item.id === this.soulburnFinale.currentQuestionId);
    this.pushToast('info', '👁️ ĐÃ MỞ ĐÁP ÁN VÒNG 8!', q ? `Đáp án: ${q.answer}` : undefined, 'r8_reveal');
    this.emitChange();
    return { ok: true };
  }

  /** Bấm chuông cướp điểm: đội khác nhanh nhất giành quyền trả lời. */
  public playerSoulburnStealBuzz(playerId: string): AckResult {
    if (this.paused) return { ok: false, error: 'Trò chơi đang tạm dừng.' };
    if (this.round !== 'SOULBURN_FINALE' || this.soulburnFinale.phase !== 'STEAL') {
      return { ok: false, error: 'Chưa đến pha cướp điểm.' };
    }
    const player = this.players[playerId];
    if (!player?.pairId) return { ok: false, error: 'Chưa vào cặp.' };
    if (player.pairId === this.soulburnFinale.activePairId) return { ok: false, error: 'Đội chính không được cướp!' };
    if (this.soulburnFinale.stealBuzzPairId) return { ok: false, error: 'Có đội nhanh tay hơn rồi!' };
    if (this.soulburnFinale.stealEndsAt && Date.now() > this.soulburnFinale.stealEndsAt) return { ok: false, error: 'Hết giờ cướp điểm.' };
    const pair = this.pairs[player.pairId];
    this.clearRoundTimer();
    this.soulburnFinale.stealBuzzPairId = player.pairId;
    this.soulburnFinale.stealBuzzBy = player.name;
    this.soulburnFinale.endsAt = null;
    this.soulburnFinale.stealEndsAt = null;
    player.emote = { text: '🔔 CƯỚP!', expiresAt: Date.now() + 2500 };
    this.pushToast('dual', `🔔 ${pair?.name ?? 'Đội'} BẤM CHUÔNG CƯỚP!`, `${player.name} giành quyền trả lời! MC chấm ĐÚNG/SAI.`, 'lock');
    this.emitChange();
    return { ok: true };
  }

  public hostSoulburnStealJudge(correct: boolean, pairId?: string): AckResult {
    if (this.round !== 'SOULBURN_FINALE' || this.soulburnFinale.phase !== 'STEAL') {
      return { ok: false, error: 'Không ở pha cướp điểm.' };
    }
    if (pairId) {
      if (!this.pairs[pairId] || pairId === this.soulburnFinale.activePairId) {
        return { ok: false, error: 'Đội cướp không hợp lệ.' };
      }
      this.soulburnFinale.stealBuzzPairId = pairId;
      if (!this.soulburnFinale.stealBuzzBy) this.soulburnFinale.stealBuzzBy = 'MC chọn';
    }
    if (!this.soulburnFinale.stealBuzzPairId) {
      return { ok: false, error: 'Hãy chọn đội giành quyền cướp điểm trước.' };
    }
    const stealerName = this.pairs[this.soulburnFinale.stealBuzzPairId]?.name ?? 'Đội cướp';
    this.pushUndoSnapshot(`Cướp điểm ${correct ? 'ĐÚNG' : 'SAI'} (${stealerName})`);
    this.finishSoulburnSteal(correct);
    return { ok: true };
  }

  private finishSoulburnSteal(correct: boolean | null): void {
    this.clearRoundTimer();
    const slot = this.soulburnFinale.currentSlotIndex;
    const tier = this.soulburnFinale.pack[slot] ?? 400;
    const half = Math.round(tier / 2);
    const mainPair = this.soulburnFinale.activePairId ? this.pairs[this.soulburnFinale.activePairId] : null;
    const stealerId = this.soulburnFinale.stealBuzzPairId;
    const stealer = stealerId ? this.pairs[stealerId] : null;
    const result = this.soulburnFinale.slotResults[slot];
    const wasSoulburn = Boolean(result?.soulburn ?? this.soulburnFinale.soulburnArmed);

    if (correct !== null && stealer) {
      let mainPenalty = 0;
      if (correct) {
        stealer.score += half;
        if (!wasSoulburn) {
          mainPenalty = -half;
          if (mainPair) mainPair.score -= half;
          if (result) result.pointsDelta -= half;
        }
      } else {
        stealer.score -= half;
      }
      if (result) {
        result.steal = {
          pairId: stealer.id,
          pairName: stealer.name,
          verdict: correct ? 'CORRECT' : 'WRONG',
          stealerDelta: correct ? half : -half,
          mainPenalty,
        };
      }
      this.soulburnFinale.stealResult = result?.steal ?? null;
      const lastLog = this.soulburnFinale.sessionLog?.[this.soulburnFinale.sessionLog.length - 1];
      if (lastLog && lastLog.slotIndex === slot && lastLog.pairId === this.soulburnFinale.activePairId && result?.steal) {
        lastLog.steal = result.steal;
        lastLog.pointsDelta = result.pointsDelta;
      }
      this.pushToast(
        correct ? 'dual' : 'danger',
        correct ? `🔔 ${stealer.name} CƯỚP THÀNH CÔNG! +${half} SS` : `🔔 ${stealer.name} CƯỚP TRƯỢT! -${half} SS`,
        correct
          ? mainPenalty < 0
            ? `${mainPair?.name ?? 'Đội chính'} bị trừ ${half} SS`
            : `${mainPair?.name ?? 'Đội chính'} giữ nguyên điểm trừ Soulburn (-${half} SS)`
          : undefined,
        correct ? 'r8_steal_ok' : 'r8_steal_fail'
      );
    } else {
      this.pushToast('info', '⏱️ KHÔNG AI CƯỚP!', 'Hết 5 giây cướp điểm.', 'timeup');
    }
    this.soulburnFinale.phase = 'JUDGED';
    this.soulburnFinale.answerRevealed = true;
    this.soulburnFinale.endsAt = null;
    this.soulburnFinale.stealEndsAt = null;
    this.emitChange();
  }

  public hostSoulburnSkip(): AckResult {
    if (this.round === 'SOULBURN_FINALE' && this.soulburnFinale.phase === 'STEAL') {
      return this.hostSoulburnCloseSteal();
    }
    if (
      this.round !== 'SOULBURN_FINALE' ||
      (this.soulburnFinale.phase !== 'QUESTION_OPEN' && this.soulburnFinale.phase !== 'LOCKED')
    ) {
      return { ok: false, error: 'Không có câu hỏi để bỏ qua.' };
    }
    this.pushUndoSnapshot('Bỏ qua câu hỏi');
    this.clearRoundTimer();
    const pair = this.soulburnFinale.activePairId ? this.pairs[this.soulburnFinale.activePairId] : null;
    if (!pair) return { ok: false, error: 'Thiếu đội đang thi.' };
    const slot = this.soulburnFinale.currentSlotIndex;
    const tier = this.soulburnFinale.pack[slot] ?? 400;
    const isSb = this.soulburnFinale.soulburnArmed;
    const cfg = this.getSoulburnConfig();
    const q = cfg.questions.find((item) => item.id === this.soulburnFinale.currentQuestionId);

    if (this.soulburnFinale.slotResults[slot]) {
      this.soulburnFinale.slotResults[slot] = {
        ...this.soulburnFinale.slotResults[slot],
        verdict: 'SKIPPED',
        pointsDelta: 0,
        answer: q?.answer,
        submittedText: this.soulburnFinale.submittedText,
        submittedBy: this.soulburnFinale.submittedBy,
      };
    }
    const logEntry: SoulburnLogEntry = {
      timestamp: Date.now(),
      pairId: pair.id,
      pairName: pair.name,
      slotIndex: slot,
      questionId: q?.id ?? this.soulburnFinale.currentQuestionId ?? 'UNKNOWN',
      tier,
      category: q?.category,
      soulburn: isSb,
      verdict: 'SKIPPED',
      pointsDelta: 0,
      submittedText: this.soulburnFinale.submittedText,
      submittedBy: this.soulburnFinale.submittedBy,
      answer: q?.answer,
    };
    if (!this.soulburnFinale.sessionLog) this.soulburnFinale.sessionLog = [];
    this.soulburnFinale.sessionLog.push(logEntry);
    if (this.enablePersistence) appendRound8Log(logEntry);

    this.soulburnFinale.phase = 'JUDGED';
    this.soulburnFinale.answerRevealed = true;
    this.soulburnFinale.endsAt = null;
    this.soulburnFinale.stealEndsAt = null;
    this.soulburnFinale.stealBuzzPairId = null;
    this.soulburnFinale.stealBuzzBy = null;
    this.soulburnFinale.stealResult = null;
    this.pushToast('warning', '⏭️ ĐÃ BỎ QUA CÂU HỎI (0 SS)', q ? `Đáp án: ${q.answer}` : undefined, 'lock');
    this.emitChange();
    return { ok: true };
  }

  public hostSoulburnNextSlot(): AckResult {
    if (this.round !== 'SOULBURN_FINALE' || this.soulburnFinale.phase !== 'JUDGED') {
      return { ok: false, error: 'Hãy chấm câu hiện tại trước.' };
    }
    this.pushUndoSnapshot('Sang câu tiếp theo');
    this.soulburnFinale.soulburnArmed = false;
    this.soulburnFinale.answerRevealed = false;
    this.soulburnFinale.submittedText = null;
    this.soulburnFinale.submittedBy = null;
    this.soulburnFinale.autoMatched = false;
    this.soulburnFinale.memberSubmissions = {};
    this.soulburnFinale.answerConflict = false;
    this.soulburnFinale.soulburnVoteBy = [];
    this.soulburnFinale.currentQuestionId = null;

    if (this.soulburnFinale.currentSlotIndex + 1 < this.soulburnFinale.pack.length) {
      this.soulburnFinale.currentSlotIndex++;
      this.soulburnFinale.phase = 'READY';
    } else {
      const pair = this.soulburnFinale.activePairId ? this.pairs[this.soulburnFinale.activePairId] : null;
      const totalDelta = this.soulburnFinale.slotResults.reduce((acc, s) => acc + s.pointsDelta, 0);
      const correctCount = this.soulburnFinale.slotResults.filter((s) => s.verdict === 'CORRECT').length;
      const sbSlot = this.soulburnFinale.slotResults.find((s) => s.soulburn);
      if (pair) {
        const record = {
          pairId: pair.id,
          pairName: pair.name,
          pack: [...this.soulburnFinale.pack],
          totalDelta,
          correctCount,
          usedSoulburn: Boolean(sbSlot),
          soulburnHit: Boolean(sbSlot && sbSlot.verdict === 'CORRECT'),
          completedAt: Date.now(),
        };
        this.soulburnFinale.completedTurns = [
          ...this.soulburnFinale.completedTurns.filter((t) => t.pairId !== pair.id),
          record,
        ];
        const sign = totalDelta >= 0 ? `+${totalDelta}` : `${totalDelta}`;
        this.soulburnFinale.summaryText = `🏁 ${pair.name} hoàn thành Về Đích: ${correctCount}/${this.soulburnFinale.pack.length} câu đúng • Tổng ${sign} SS!`;
        this.pushToast(totalDelta > 0 ? 'dual' : 'info', '🏁 HOÀN THÀNH LƯỢT VỀ ĐÍCH!', this.soulburnFinale.summaryText, 'applause');
      }
      this.soulburnFinale.phase = 'TURN_DONE';
    }
    this.emitChange();
    return { ok: true };
  }

  public hostSoulburnResetRound(): AckResult {
    this.pushUndoSnapshot('Reset Vòng 8');
    this.clearRoundTimer();
    this.soulburnFinale = {
      phase: 'IDLE', activePairId: null, pack: [200, 400, 600],
      packApprovedBy: [], soulburnVoteBy: [],
      currentSlotIndex: 0,
      currentQuestionId: null, soulburnArmed: false, soulburnUsed: false,
      soulburnUsedByPair: {}, answerRevealed: false,
      startedAt: null, endsAt: null, durationSec: null,
      submittedText: null, submittedBy: null, autoMatched: false,
      memberSubmissions: {}, answerConflict: false,
      stealEndsAt: null, stealBuzzPairId: null, stealBuzzBy: null, stealResult: null,
      slotResults: [], usedQuestionIds: [], completedTurns: [], sessionLog: [], summaryText: null,
    };
    this.pushToast('info', 'ĐÃ RESET VÒNG VỀ ĐÍCH SOULBURN');
    this.emitChange();
    return { ok: true };
  }

  // ==========================================
  // R9: SPLIT OR STEAL (Auto Debate Countdown)
  // ==========================================

  private recountAudienceVotes(): void {
    const c: Record<AudiencePrediction, number> = { BOTH_SPLIT: 0, ONE_STEAL: 0, BOTH_STEAL: 0 };
    for (const v of Object.values(this.splitSteal.audienceVotes)) c[v]++;
    this.splitSteal.audienceCounts = c;
  }

  public hostSplitStealSelectChampion(pairId: string): AckResult {
    if (!this.pairs[pairId]) return { ok: false, error: 'Không thấy.' };
    this.clearRoundTimer();
    this.round = 'SPLIT_STEAL';
    this.splitSteal = {
      championPairId: pairId, status: 'SETUP', startedAt: null, endsAt: null,
      choices: { A: null, B: null }, lockedSlots: { A: false, B: false },
      audienceVotes: {}, audienceCounts: { BOTH_SPLIT: 0, ONE_STEAL: 0, BOTH_STEAL: 0 },
      outcome: null, winnerText: null,
    };
    this.emitChange(); return { ok: true };
  }

  public hostSplitStealStartDebate(): AckResult {
    if (!this.splitSteal.championPairId || !this.pairs[this.splitSteal.championPairId]) {
      const top = this.getSortedPairs()[0];
      if (!top) return { ok: false, error: 'Chưa có cặp vô địch.' };
      this.splitSteal.championPairId = top.id;
    }
    this.clearRoundTimer();
    this.clearPause();
    const now = Date.now();
    const durMs = Math.max(10, this.content.splitSteal.debateDurationSec) * 1000;
    this.round = 'SPLIT_STEAL';
    this.splitSteal.status = 'DEBATING';
    this.splitSteal.startedAt = now;
    this.splitSteal.endsAt = now + durMs;
    this.splitSteal.choices = { A: null, B: null };
    this.splitSteal.lockedSlots = { A: false, B: false };
    this.splitSteal.outcome = null;
    this.splitSteal.winnerText = null;
    this.pushToast('warning', '⚔️ 60S TRANH LUẬN CHUNG KẾT!', 'Chỉ 2 thành viên cặp Vô Địch thương lượng trước khi chốt SPLIT hoặc STEAL!', 'start');
    this.scheduleRoundTimeout(durMs + 250, () => {
      if (this.round === 'SPLIT_STEAL' && this.splitSteal.status === 'DEBATING') {
        this.splitSteal.status = 'DECIDING';
        this.splitSteal.endsAt = null;
        this.pushToast('warning', '🔒 HẾT GIỜ TRANH LUẬN — CHỐT BÍ MẬT!', 'Hai nhà vô địch bí mật chọn SPLIT hoặc STEAL ngay!', 'timeup');
        this.emitChange();
      }
    });
    this.emitChange(); return { ok: true };
  }

  public hostSplitStealOpenChoice(): AckResult {
    if (!this.splitSteal.championPairId || !this.pairs[this.splitSteal.championPairId]) {
      const top = this.getSortedPairs()[0];
      if (!top) return { ok: false, error: 'Chưa có cặp vô địch.' };
      this.splitSteal.championPairId = top.id;
    }
    this.clearRoundTimer();
    this.round = 'SPLIT_STEAL';
    this.splitSteal.status = 'DECIDING';
    this.splitSteal.endsAt = null;
    if (this.splitSteal.outcome) {
      this.splitSteal.choices = { A: null, B: null };
      this.splitSteal.lockedSlots = { A: false, B: false };
      this.splitSteal.outcome = null;
      this.splitSteal.winnerText = null;
    }
    this.pushToast('warning', '🔒 MỞ CHỐT QUYẾT ĐỊNH BÍ MẬT!', 'Chỉ 2 thành viên cặp Vô Địch được chọn SPLIT hoặc STEAL!', 'lock');
    this.emitChange(); return { ok: true };
  }

  public hostSplitStealReset(): AckResult {
    this.clearRoundTimer();
    const top = this.getSortedPairs()[0];
    this.round = 'SPLIT_STEAL';
    this.splitSteal = {
      championPairId: top?.id ?? this.splitSteal.championPairId,
      status: 'SETUP',
      startedAt: null,
      endsAt: null,
      choices: { A: null, B: null },
      lockedSlots: { A: false, B: false },
      audienceVotes: {},
      audienceCounts: { BOTH_SPLIT: 0, ONE_STEAL: 0, BOTH_STEAL: 0 },
      outcome: null,
      winnerText: null,
    };
    this.emitChange(); return { ok: true };
  }

  public playerSubmitSplitStealChoice(playerId: string, choice: SplitStealChoice): AckResult {
    if (this.paused) return { ok: false, error: 'Trò chơi đang tạm dừng.' };
    if (this.round !== 'SPLIT_STEAL' || this.splitSteal.status !== 'DECIDING') {
      return { ok: false, error: 'Chưa tới lượt chốt quyết định bí mật.' };
    }
    const p = this.players[playerId];
    if (!p || p.pairId !== this.splitSteal.championPairId || !p.slot) {
      return { ok: false, error: 'Chỉ 2 thành viên cặp Vô Địch mới được chọn.' };
    }
    if (this.splitSteal.lockedSlots[p.slot]) {
      return { ok: false, error: 'Bạn đã khóa quyết định bí mật rồi!' };
    }
    this.splitSteal.choices[p.slot] = choice;
    this.splitSteal.lockedSlots[p.slot] = true;
    if (this.splitSteal.lockedSlots.A && this.splitSteal.lockedSlots.B) {
      this.clearRoundTimer();
      this.splitSteal.status = 'LOCKED';
      this.splitSteal.endsAt = null;
      this.pushToast('warning', '🔒 CẢ HAI ĐÃ KHÓA QUYẾT ĐỊNH!', 'MC bấm MỞ HỘP để công bố kết quả Chung Kết!', 'lock');
    }
    this.emitChange(); return { ok: true };
  }

  public playerAudienceVote(playerId: string, prediction: AudiencePrediction): AckResult {
    if (this.round !== 'SPLIT_STEAL' || this.splitSteal.status === 'REVEALED') return { ok: false, error: 'Khóa.' };
    const p = this.players[playerId]; if (!p || p.pairId === this.splitSteal.championPairId) return { ok: false, error: 'Không thể vote.' };
    this.splitSteal.audienceVotes[playerId] = prediction;
    p.x = prediction === 'BOTH_SPLIT' ? 14 + Math.random() * 18 : prediction === 'ONE_STEAL' ? 41 + Math.random() * 18 : 68 + Math.random() * 18;
    p.y = 24 + Math.random() * 54;
    this.recountAudienceVotes();
    this.emitChange(false); return { ok: true };
  }

  public hostSplitStealReveal(): AckResult {
    if (this.round !== 'SPLIT_STEAL' || this.splitSteal.status === 'REVEALED') return { ok: true };
    this.clearRoundTimer();
    const a = this.splitSteal.choices.A; const b = this.splitSteal.choices.B;
    if (!a || !b) return { ok: false, error: 'Cần cả 2 người chốt!' };
    const outcome: SplitStealOutcome = a === 'SPLIT' && b === 'SPLIT' ? 'BOTH_SPLIT' : a === 'STEAL' && b === 'STEAL' ? 'BOTH_STEAL' : 'ONE_STEAL';
    const pair = this.splitSteal.championPairId ? this.pairs[this.splitSteal.championPairId] : null;
    const members = pair ? pair.memberIds.map((id) => this.players[id]).filter(Boolean) : [];
    const pA = members.find((m) => m.slot === 'A'); const pB = members.find((m) => m.slot === 'B');
    const winnerText = outcome === 'BOTH_SPLIT' ? `${pA?.name ?? 'A'} & ${pB?.name ?? 'B'} chia đôi 50/50!`
      : outcome === 'ONE_STEAL' ? `${a === 'STEAL' ? pA?.name ?? 'A' : pB?.name ?? 'B'} STEAL 100%!`
      : `Cả 2 đều STEAL — GIVEAWAY cả server ${this.content.meta.serverName}!`;
    this.splitSteal.outcome = outcome; this.splitSteal.winnerText = winnerText;
    this.splitSteal.status = 'REVEALED'; this.splitSteal.endsAt = null;
    const sfxId = outcome === 'BOTH_SPLIT' ? 'split_both_split' : outcome === 'ONE_STEAL' ? 'split_one_steal' : 'split_both_steal';
    this.pushToast(outcome === 'BOTH_SPLIT' ? 'dual' : 'danger', outcome, winnerText, sfxId);
    this.emitChange(); return { ok: true };
  }

  // ==========================================
  // LEADERBOARD, AWARDS & SANITIZATION
  // ==========================================

  public getSortedPairs(): Pair[] {
    return Object.values(this.pairs).sort((a, b) => b.score !== a.score ? b.score - a.score : b.stats.videoWins - a.stats.videoWins || a.name.localeCompare(b.name, 'vi'));
  }

  public computeAwards(): AwardItem[] {
    const sorted = this.getSortedPairs();
    if (!sorted.length) return [];
    const awards: AwardItem[] = [
      {
        id: 'champ',
        icon: 'legend',
        title: "Legend Outlawyer's Winter",
        subtitle: 'Nhà Vô Địch Toàn Giải',
        pairId: sorted[0].id,
        pairName: sorted[0].name,
        valueLabel: `${sorted[0].score.toLocaleString('vi-VN')} SS`,
        accent: '#ffd166',
      },
    ];
    const topDual = [...sorted].sort((a, b) => (b.stats.dualAttacks ?? 0) - (a.stats.dualAttacks ?? 0))[0];
    if ((topDual?.stats.dualAttacks ?? 0) > 0) {
      awards.push({
        id: 'dual',
        icon: 'warrior',
        title: 'Song Kiếm Hợp Bích',
        subtitle: 'Nhiều Dual Attack nhất V1',
        pairId: topDual.id,
        pairName: topDual.name,
        valueLabel: `${topDual.stats.dualAttacks} pha`,
        accent: '#ffd166',
      });
    }
    const topBuzz = [...sorted].sort((a, b) => (b.stats.buzzWins ?? 0) - (a.stats.buzzWins ?? 0))[0];
    if ((topBuzz?.stats.buzzWins ?? 0) > 0) {
      awards.push({
        id: 'buzz',
        icon: 'light',
        title: 'Bàn Tay Vàng CNV',
        subtitle: 'Giải Chướng Ngại Vật V2',
        pairId: topBuzz.id,
        pairName: topBuzz.name,
        valueLabel: `${topBuzz.stats.buzzWins} CNV`,
        accent: '#00e5ff',
      });
    }
    const topPaint = [...sorted].sort((a, b) => b.stats.tilesPainted - a.stats.tilesPainted)[0];
    if (topPaint?.stats.tilesPainted > 0) {
      awards.push({
        id: 'paint',
        icon: 'fire',
        title: 'Bá Chủ Bản Đồ',
        subtitle: 'Tô nhiều ô nhất V3',
        pairId: topPaint.id,
        pairName: topPaint.name,
        valueLabel: `${topPaint.stats.tilesPainted} ô`,
        accent: '#ff2e74',
      });
    }
    const topVideo = [...sorted].sort((a, b) => b.stats.videoWins - a.stats.videoWins)[0];
    if (topVideo?.stats.videoWins > 0) {
      awards.push({
        id: 'video',
        icon: 'galaxy',
        title: 'Mắt Thần Tốc Độ',
        subtitle: 'Top 1 Tăng Tốc V4',
        pairId: topVideo.id,
        pairName: topVideo.name,
        valueLabel: `${topVideo.stats.videoWins} lần`,
        accent: '#00e5ff',
      });
    }
    const topBomb = [...sorted].sort((a, b) => (b.stats.bombPasses ?? 0) - (a.stats.bombPasses ?? 0))[0];
    if ((topBomb?.stats.bombPasses ?? 0) > 0) {
      awards.push({
        id: 'bomb',
        icon: 'thief',
        title: 'Thần Chuyền Bom',
        subtitle: 'Chuyền bom nhiều nhất V5',
        pairId: topBomb.id,
        pairName: topBomb.name,
        valueLabel: `${topBomb.stats.bombPasses} pha`,
        accent: '#ff2e74',
      });
    }
    const topFeast = [...sorted].sort((a, b) => (b.stats.greedFeastPoints ?? 0) - (a.stats.greedFeastPoints ?? 0))[0];
    if ((topFeast?.stats.greedFeastPoints ?? 0) > 0) {
      awards.push({
        id: 'feast',
        icon: 'skystone',
        title: 'Vua Bàn Tiệc',
        subtitle: 'Ăn nhiều SS nhất V6',
        pairId: topFeast.id,
        pairName: topFeast.name,
        valueLabel: `+${topFeast.stats.greedFeastPoints} SS`,
        accent: '#ffd166',
      });
    }
    const topBridge = [...sorted].sort((a, b) => (b.stats.bridgeSteps ?? 0) - (a.stats.bridgeSteps ?? 0))[0];
    if ((topBridge?.stats.bridgeSteps ?? 0) > 0) {
      awards.push({
        id: 'bridge',
        icon: 'ice',
        title: 'Bậc Thầy Từ Điển Orbis',
        subtitle: 'Thắng nhiều chủ đề nhất V7',
        pairId: topBridge.id,
        pairName: topBridge.name,
        valueLabel: `${topBridge.stats.bridgeSteps} chủ đề`,
        accent: '#38bdf8',
      });
    }
    const topSoulburn = [...sorted].sort((a, b) => (b.stats.soulburnWins ?? 0) - (a.stats.soulburnWins ?? 0))[0];
    if ((topSoulburn?.stats.soulburnWins ?? 0) > 0) {
      awards.push({
        id: 'soulburn',
        icon: 'emperor',
        title: 'Chiến Thần Soulburn',
        subtitle: 'Trả lời chuẩn nhất V8',
        pairId: topSoulburn.id,
        pairName: topSoulburn.name,
        valueLabel: `${topSoulburn.stats.soulburnWins} câu`,
        accent: '#10e58f',
      });
    }
    const topER = [...sorted].sort((a, b) => (b.stats.fifteenPercentER ?? 0) - (a.stats.fifteenPercentER ?? 0))[0];
    if ((topER?.stats.fifteenPercentER ?? 0) > 0) {
      awards.push({
        id: 'er15',
        icon: 'dark',
        title: 'Nạn Nhân 15% ER',
        subtitle: 'Lệch sóng đồng đội nhiều nhất',
        pairId: topER.id,
        pairName: topER.name,
        valueLabel: `${topER.stats.fifteenPercentER} lần`,
        accent: '#c084fc',
      });
    }
    return awards;
  }

  public async hostSendDiscordLeaderboard(customNote?: string) {
    const lines = this.getSortedPairs().slice(0, 15).map((p, i) => {
      const mentions = p.memberIds
        .map((id) => this.players[id])
        .filter(Boolean)
        .map((m) => (m.discordId ? `<@${m.discordId}>` : m.name))
        .join(' & ');
      const suffix = mentions ? ` (${mentions})` : '';
      return `**#${i + 1}** **${p.name}**${suffix} — \`${p.score} SS\``;
    });
    return postDiscordWebhook(this.webhookUrl, { title: `Bảng Xếp Hạng — ${this.content.meta.title} (27.12)`, description: (customNote ? `${customNote}\n\n` : '') + (lines.length ? lines.join('\n') : 'Trống.'), color: 0x00e5ff });
  }

  public sanitizeStateForClient(role: Role, playerId?: string): ClientGameState {
    const isHost = role === 'host';
    const now = Date.now();
    const selfRaw = playerId ? this.players[playerId] ?? null : null;
    const selfPair = selfRaw?.pairId ? this.pairs[selfRaw.pairId] ?? null : null;
    const selfPartnerRaw = selfPair ? selfPair.memberIds.filter((id) => id !== playerId).map((id) => this.players[id]).find(Boolean) ?? null : null;
    const strip = (p: Player | null) => {
      if (!p) return null;
      const { token: _t, ...r } = p;
      return { ...r, emote: r.emote && r.emote.expiresAt > now ? r.emote : null };
    };
    const publicPlayers = Object.values(this.players).map((p) => strip(p)!);

    const zoneCounts: [number, number, number, number] = [0, 0, 0, 0];
    for (const s of Object.values(this.quiz.submissions)) {
      if (s.optionIndex >= 0 && s.optionIndex <= 3) zoneCounts[s.optionIndex]++;
    }

    const qContent = this.content.quizQuestions[this.quiz.questionIndex] ?? null;
    const showQuizAns = isHost || this.quiz.status === 'REVEALED';

    let sanitizedObstacle: SanitizedObstacleState | null = null;
    const obsContent = this.content.obstacles[this.obstacle.puzzleIndex];
    if (obsContent) {
      const sanitizedRows: SanitizedObstacleRow[] = obsContent.rows.map((rc, idx) => {
        const rs = this.obstacle.rows[idx] ?? { rowIndex: idx, status: 'HIDDEN', submissions: {}, fastestPairId: null };
        const showAns = isHost || rs.status === 'REVEALED' || this.obstacle.keywordRevealed;
        const showQ = isHost || rs.status !== 'HIDDEN' || this.obstacle.keywordRevealed;
        const rowOut: SanitizedObstacleRow = {
          id: rc.id, rowIndex: idx, status: rs.status, points: rc.points,
          letterCount: rc.answer.replace(/\s+/g, '').length,
          letterPattern: letterPattern(rc.answer),
          highlightIndex: rc.highlightIndex,
          fastestPairId: rs.status === 'REVEALED' ? rs.fastestPairId ?? null : null,
          submittedPairIds: Object.keys(rs.submissions),
          correctPairIds: Object.values(rs.submissions).filter((s) => s.verdict === 'CORRECT').map((s) => s.pairId),
          wrongPairIds: Object.values(rs.submissions).filter((s) => s.verdict === 'WRONG').map((s) => s.pairId),
        };
        if (showQ) rowOut.question = rc.question || rc.clueA;
        if (isHost || (role === 'player' && selfRaw?.slot === 'A' && rs.status !== 'HIDDEN')) rowOut.clueA = rc.clueA;
        if (isHost || (role === 'player' && selfRaw?.slot === 'B' && rs.status !== 'HIDDEN')) rowOut.clueB = rc.clueB;
        if (showAns) rowOut.answer = rc.answer;
        if (isHost) rowOut.submissions = rs.submissions;
        if (role === 'player' && selfPair) {
          const rawMySub = rs.submissions[selfPair.id];
          rowOut.mySubmission = rawMySub
            ? (showAns ? rawMySub : { ...rawMySub, autoMatched: undefined })
            : null;
          const myDraftEntry = playerId ? rs.drafts?.[playerId] : undefined;
          const partnerDraftEntry = selfPartnerRaw ? rs.drafts?.[selfPartnerRaw.id] : undefined;
          rowOut.myDraft = myDraftEntry?.text ?? null;
          rowOut.partnerDraft = partnerDraftEntry?.text ?? null;
          rowOut.draftConflict = Boolean(
            myDraftEntry && partnerDraftEntry && normalizeText(myDraftEntry.text) !== normalizeText(partnerDraftEntry.text)
          );
          rowOut.needsPartner = Boolean(selfPartnerRaw && selfPartnerRaw.connected);
        }
        return rowOut;
      });
      const revealedPieces = sanitizedRows.map((r) => r.status === 'REVEALED' || this.obstacle.keywordRevealed);
      sanitizedObstacle = {
        puzzleIndex: this.obstacle.puzzleIndex,
        puzzleTitle: obsContent.title,
        imageUrl: obsContent.imageUrl,
        hintCategory: obsContent.hintCategory,
        mainKeywordLength: obsContent.mainKeyword.replace(/\s+/g, '').length,
        mainKeywordMask: maskKeyword(obsContent.mainKeyword),
        mainBonusPoints: obsContent.mainBonusPoints,
        currentBonusPoints: this.getCurrentObstacleBonus(),
        ...(isHost || this.obstacle.keywordRevealed ? { mainKeyword: obsContent.mainKeyword } : {}),
        activeRowIndex: this.obstacle.activeRowIndex,
        startedAt: this.obstacle.startedAt,
        endsAt: this.obstacle.endsAt,
        durationSec: this.obstacle.durationSec,
        revealedPieces,
        rows: sanitizedRows,
        activeBuzz: this.obstacle.activeBuzz
          ? (isHost ? this.obstacle.activeBuzz : { ...this.obstacle.activeBuzz, autoMatched: undefined })
          : null,
        myPairPendingBuzz: role === 'player' && selfPair ? this.obstacle.pendingBuzzes?.[selfPair.id] ?? null : null,
        lockedBuzzPairIds: this.obstacle.lockedBuzzPairIds,
        keywordSolvedByPairId: this.obstacle.keywordSolvedByPairId,
        keywordSolvedText: this.obstacle.keywordSolvedText,
        keywordRevealed: this.obstacle.keywordRevealed,
      };
    }

    let myTerrQ = null;
    const tProg = playerId ? this.territory.playerProgress[playerId] : undefined;
    if (role === 'player' && this.territory.phase === 'BLITZ' && this.content.territory.questions.length > 0) {
      const qLen = this.content.territory.questions.length;
      const initialCursor = playerId ? this.getTerritorySeedOffset(playerId, qLen) : 0;
      const tq = this.content.territory.questions[(tProg?.questionCursor ?? initialCursor) % qLen];
      myTerrQ = { id: tq.id, prompt: tq.prompt, imageUrl: tq.imageUrl, options: tq.options };
    }

    const vContent = this.content.videoRush[this.videoRush.itemIndex] ?? null;
    const showVideoAns = isHost || this.videoRush.status === 'REVEALED';

    const myBomb = selfPair
      ? (this.bombPass.bombs?.find((b) => b.holderPairId === selfPair.id && b.kind === 'BOMB')
        ?? this.bombPass.bombs?.find((b) => b.holderPairId === selfPair.id)
        ?? null)
      : null;

    let bombCurQ = null;
    if (this.bombPass.phase === 'ACTIVE' && this.content.bombPass.questions.length > 0) {
      const qLen = this.content.bombPass.questions.length;
      const curIdx = (playerId && this.bombPass.playerCursors?.[playerId] !== undefined)
        ? this.bombPass.playerCursors[playerId]
        : this.bombPass.questionCursor;
      const bq = this.content.bombPass.questions[curIdx % qLen];
      if (isHost || (role === 'player' && myBomb)) {
        bombCurQ = { id: bq.id, prompt: bq.prompt, options: bq.options };
      }
    }

    const gfCfg = this.getGreedFeastConfig();
    const showGreedChoices = isHost || this.greedFeast.phase === 'REVEAL' || this.greedFeast.phase === 'FINISHED';
    const liveExplodeThreshold = this.computeGreedExplodeThreshold(Object.keys(this.pairs).length);

    const isChamp = Boolean(role === 'player' && selfRaw?.pairId && selfRaw.pairId === this.splitSteal.championPairId && selfRaw.slot);

    const { defaultHostPin: _strippedPin, ...safeMeta } = this.content.meta;
    return {
      role, roomCode: this.roomCode, meta: safeMeta, round: this.round, paused: this.paused,
      botRunning: this.botRunning, serverTime: now, players: publicPlayers, pairs: this.getSortedPairs(),
      cheers: this.cheers.filter((c) => now - c.timestamp < 5000),
      stageCount: this.stageCount, spectatorCount: this.spectatorCount,
      connectedPlayerCount: publicPlayers.filter((p) => p.connected).length,
      webhookConfigured: Boolean(this.webhookUrl.trim()),
      webhookUrlPreview: this.webhookUrl ? `${this.webhookUrl.slice(0, 36)}...` : '',
      contentCounts: {
        quiz: this.content.quizQuestions.length, obstacles: this.content.obstacles.length,
        territoryQuestions: this.content.territory.questions.length, videoRush: this.content.videoRush.length,
        bombPassQuestions: this.content.bombPass.questions.length,
        greedFeastRounds: gfCfg.totalRounds,
        glassBridgeSteps: this.content.glassBridge.totalSteps,
        soulburnQuestions: this.getSoulburnConfig().questions.length,
      },
      ...(isHost ? {
        hostContentLists: {
          quiz: this.content.quizQuestions.map((q) => ({ id: q.id, prompt: q.prompt, points: q.points })),
          obstacles: this.content.obstacles.map((o) => ({ id: o.id, title: o.title, rowCount: o.rows.length, mainBonusPoints: o.mainBonusPoints })),
          videoRush: this.content.videoRush.map((v) => ({ id: v.id, title: v.title, revealMode: v.revealMode, durationSec: v.durationSec })),
        },
      } : {}),
      selfPlayer: strip(selfRaw), selfPair, selfPartner: strip(selfPartnerRaw),
      pairChat: role === 'player' && selfPair ? this.pairChat[selfPair.id] ?? [] : [],
      allChat: this.allChat.slice(-40),
      quiz: {
        runtime: {
          ...this.quiz, submittedPlayerIds: Object.keys(this.quiz.submissions), zoneCounts,
          ...(isHost ? { submissions: this.quiz.submissions } : { submissions: undefined }),
          ...(role === 'player' && playerId ? { myOptionIndex: this.quiz.submissions[playerId]?.optionIndex ?? null } : {}),
        },
        question: qContent ? { id: qContent.id, prompt: qContent.prompt, imageUrl: qContent.imageUrl, relatedImages: qContent.relatedImages, options: qContent.options, points: qContent.points, timeLimitSec: qContent.timeLimitSec, ...(showQuizAns ? { correctIndex: qContent.correctIndex, funFact: qContent.funFact } : {}) } : null,
      },
      obstacle: sanitizedObstacle,
      territory: {
        cols: this.content.territory.cols, rows: this.content.territory.rows,
        blitzDurationSec: this.content.territory.blitzDurationSec,
        winningFactionBonus: this.content.territory.winningFactionBonus,
        tilePoints: this.content.territory.tilePoints,
        runtime: {
          phase: this.territory.phase, startedAt: this.territory.startedAt, endsAt: this.territory.endsAt,
          grid: this.territory.grid, feed: this.territory.feed, summary: this.territory.summary, scored: this.territory.scored,
          ...(role === 'player' ? { currentQuestion: myTerrQ, myStreak: tProg?.streak ?? 0, myCorrectCount: tProg?.correctCount ?? 0, myWrongCount: tProg?.wrongCount ?? 0, myCooldownUntil: tProg?.cooldownUntil ?? 0 } : {}),
        },
      },
      videoRush: {
        runtime: {
          itemIndex: this.videoRush.itemIndex, status: this.videoRush.status, startedAt: this.videoRush.startedAt, endsAt: this.videoRush.endsAt,
          submittedPairIds: Object.keys(this.videoRush.submissions),
          submittedEntries: Object.values(this.videoRush.submissions)
            .map((s) => ({ pairId: s.pairId, elapsedMs: s.elapsedMs }))
            .sort((a, b) => a.elapsedMs - b.elapsedMs),
          rankedResults: showVideoAns ? this.videoRush.rankedResults : [],
          revealedAnswer: showVideoAns ? this.videoRush.revealedAnswer : undefined,
          ...(isHost ? { submissions: this.videoRush.submissions } : {}),
          ...(role === 'player' && selfPair ? (() => {
            const myDraftEntry = playerId ? this.videoRush.drafts?.[playerId] : undefined;
            const partnerDraftEntry = selfPartnerRaw ? this.videoRush.drafts?.[selfPartnerRaw.id] : undefined;
            const rawVideoSub = this.videoRush.submissions[selfPair.id];
            return {
              mySubmission: rawVideoSub
                ? (showVideoAns ? rawVideoSub : { ...rawVideoSub, autoMatched: undefined })
                : null,
              myDraft: myDraftEntry?.text ?? null,
              partnerDraft: partnerDraftEntry?.text ?? null,
              draftConflict: Boolean(
                myDraftEntry && partnerDraftEntry && normalizeText(myDraftEntry.text) !== normalizeText(partnerDraftEntry.text)
              ),
              needsPartner: Boolean(selfPartnerRaw && selfPartnerRaw.connected),
            };
          })() : {}),
        },
        item: vContent ? { id: vContent.id, title: vContent.title, prompt: vContent.prompt, revealMode: vContent.revealMode, videoUrl: vContent.videoUrl, imageUrl: vContent.imageUrl, durationSec: vContent.durationSec, tierPoints: vContent.tierPoints, ...(isHost ? { hint: vContent.hint } : {}), ...(showVideoAns ? { answer: vContent.answer } : {}) } : null,
      },
      bombPass: {
        durationSec: this.bombPass.activeEvent?.durationSec ?? this.content.bombPass.durationSec,
        passReward: Math.round(this.content.bombPass.passReward * (this.bombPass.activeEvent?.passRewardMultiplier ?? 1)),
        explodePenalty: Math.round(this.content.bombPass.explodePenalty * (this.bombPass.activeEvent?.explodePenaltyMultiplier ?? 1)),
        survivorBonus: Math.round(this.content.bombPass.survivorBonus * (this.bombPass.activeEvent?.survivorBonusMultiplier ?? 1)),
        runtime: {
          phase: this.bombPass.phase,
          currentWave: this.bombPass.currentWave ?? 0,
          totalWaves: this.bombPass.totalWaves ?? BOMB_TOTAL_WAVES,
          activeEvent: this.bombPass.activeEvent ?? null,
          bombs: this.bombPass.bombs ?? [],
          explodedPairIds: this.bombPass.explodedPairIds ?? [],
          goldenWinnerPairId: this.bombPass.goldenWinnerPairId ?? null,
          startedAt: this.bombPass.startedAt,
          endsAt: this.bombPass.endsAt,
          holderPairId: this.bombPass.holderPairId,
          passCount: this.bombPass.passCount,
          passesByPair: this.bombPass.passesByPair,
          history: this.bombPass.history,
          explodedPairId: this.bombPass.explodedPairId,
          summaryText: this.bombPass.summaryText,
          scored: this.bombPass.scored,
          currentQuestion: bombCurQ,
          targetSelectEndsAt: myBomb ? (myBomb.targetSelectEndsAt ?? null) : (this.bombPass.targetSelectEndsAt ?? null),
          targetSelectPairId: myBomb ? (myBomb.targetSelectEndsAt ? myBomb.holderPairId : null) : (this.bombPass.targetSelectPairId ?? null),
          myBombId: myBomb?.id ?? null,
          myBombKind: myBomb?.kind ?? null,
          myBombHoldExpiresAt: myBomb?.holdExpiresAt ?? null,
          maxHoldSec: this.bombPass.activeEvent?.maxHoldSec ?? BOMB_MAX_HOLD_SEC,
          ...(role === 'player' && selfPair && playerId ? (() => {
            const cleared = myBomb ? myBomb.locksCleared : (this.bombPass.locksClearedByPair?.[selfPair.id] ?? []);
            const partnerActive = Boolean(selfPartnerRaw && selfPartnerRaw.connected);
            return {
              myStunUntil: this.bombPass.playerStunUntil?.[playerId] ?? 0,
              myLockCleared: cleared.includes(playerId),
              partnerLockCleared: selfPartnerRaw ? cleared.includes(selfPartnerRaw.id) : false,
              locksDone: cleared.length,
              locksRequired: partnerActive ? 2 : 1,
              pendingTargetPairId: this.bombPass.pendingTargetByPair?.[selfPair.id] ?? null,
            };
          })() : {}),
        },
      },
      greedFeast: {
        totalRounds: gfCfg.totalRounds,
        discussDurationSec: gfCfg.discussDurationSec,
        lockDurationSec: gfCfg.lockDurationSec,
        revealDurationSec: gfCfg.revealDurationSec,
        runtime: {
          phase: this.greedFeast.phase,
          currentRound: this.greedFeast.currentRound,
          startedAt: this.greedFeast.startedAt,
          endsAt: this.greedFeast.endsAt,
          durationSec: this.greedFeast.durationSec,
          pot: this.greedFeast.pot,
          safeReward: this.greedFeast.safeReward,
          grinchReward: this.greedFeast.grinchReward,
          explodeThreshold: this.greedFeast.phase === 'REVEAL' || this.greedFeast.phase === 'FINISHED'
            ? this.greedFeast.explodeThreshold
            : liveExplodeThreshold,
          chosenPairIds: Object.keys(this.greedFeast.choices),
          history: this.greedFeast.history,
          lastResult: this.greedFeast.lastResult,
          summaryText: this.greedFeast.summaryText,
          ...(showGreedChoices ? { choices: this.greedFeast.choices } : {}),
          ...(role === 'player' && selfPair ? (() => {
            const myMemberChoice = playerId ? this.greedFeast.memberChoices?.[playerId] ?? null : null;
            const partnerMemberChoice = selfPartnerRaw ? this.greedFeast.memberChoices?.[selfPartnerRaw.id] ?? null : null;
            const needsPartner = Boolean(selfPartnerRaw && selfPartnerRaw.connected);
            const choiceConflict = Boolean(needsPartner && myMemberChoice && partnerMemberChoice && myMemberChoice !== partnerMemberChoice);
            return {
              myChoice: this.greedFeast.choices[selfPair.id] ?? null,
              myMemberChoice,
              partnerMemberChoice,
              needsPartner,
              choiceConflict,
              myLastPickerName: this.greedFeast.lastPickerByPair[selfPair.id]?.playerName ?? null,
            };
          })() : {}),
        },
      },
      glassBridge: {
        totalSteps: this.content.glassBridge.totalSteps,
        stepDurationSec: this.content.glassBridge.stepDurationSec,
        stepRewards: this.content.glassBridge.stepRewards,
        runtime: {
          phase: this.glassBridge.phase,
          currentStep: this.glassBridge.currentStep,
          startedAt: this.glassBridge.startedAt,
          endsAt: this.glassBridge.endsAt,
          alivePairIds: this.glassBridge.alivePairIds,
          eliminatedPairIds: this.glassBridge.eliminatedPairIds,
          alivePlayerIds: this.glassBridge.alivePlayerIds ?? [],
          eliminatedPlayerIds: this.glassBridge.eliminatedPlayerIds ?? [],
          chosenPairIds: Object.keys(this.glassBridge.choices),
          stepHistory: this.glassBridge.stepHistory,
          summaryText: this.glassBridge.summaryText,
          choices: this.glassBridge.choices,
          memberChoices: this.glassBridge.memberChoices ?? {},
          ...(role === 'player' && selfPair ? {
            myChoice: (playerId ? this.glassBridge.memberChoices?.[playerId] : undefined) ?? null,
            partnerChoice: selfPartnerRaw ? this.glassBridge.memberChoices?.[selfPartnerRaw.id] ?? null : null,
            isSelfAlive: playerId ? (this.glassBridge.alivePlayerIds ? this.glassBridge.alivePlayerIds.includes(playerId) : this.glassBridge.alivePairIds.includes(selfPair.id)) : false,
          } : {}),
        },
      },
      survivalCircle: {
        topics: KRILLION_TOPICS.map((t) => {
          const isUnlocked =
            isHost ||
            t.index < this.survivalCircle.topicIndex ||
            (t.index === this.survivalCircle.topicIndex && this.survivalCircle.phase !== 'IDLE');
          return {
            id: t.id,
            index: t.index,
            title: isUnlocked ? t.title : `Chủ đề #${t.index + 1} (Chưa mở)`,
            rule: isUnlocked ? t.rule : 'MC sẽ công bố luật khi bắt đầu lượt!',
            totalItems: t.items.length,
          };
        }),
        runtime: this.survivalCircle,
      },
      soulburnFinale: (() => {
        const sbCfg = this.getSoulburnConfig();
        const usedSet = new Set(this.soulburnFinale.usedQuestionIds);
        const remainingByTier: Record<SoulburnTier, number> = {
          200: sbCfg.questions.filter((q) => q.tier === 200 && !usedSet.has(q.id)).length,
          400: sbCfg.questions.filter((q) => q.tier === 400 && !usedSet.has(q.id)).length,
          600: sbCfg.questions.filter((q) => q.tier === 600 && !usedSet.has(q.id)).length,
        };
        const rawQ = this.soulburnFinale.currentQuestionId
          ? sbCfg.questions.find((q) => q.id === this.soulburnFinale.currentQuestionId) ?? null
          : null;
        const showAns =
          isHost || Boolean(this.soulburnFinale.answerRevealed);
        const currentQuestion: SanitizedSoulburnQuestion | null = rawQ
          ? {
              id: rawQ.id,
              tier: rawQ.tier,
              prompt: rawQ.prompt,
              hint: rawQ.hint,
              timeLimitSec: rawQ.timeLimitSec ?? sbCfg.tierTimeLimitSec[rawQ.tier] ?? 12,
              category: rawQ.category,
              mediaType: rawQ.mediaType ?? 'none',
              mediaUrl: this.normalizeRound8MediaUrl(rawQ.mediaFile),
              ...(showAns
                ? {
                    answer: rawQ.answer,
                    acceptedAnswers: rawQ.acceptedAnswers,
                    revealUrl: this.normalizeRound8MediaUrl(rawQ.revealFile),
                    revealFocus: rawQ.revealFocus,
                  }
                : {}),
              ...(isHost
                ? {
                    hostNote: rawQ.hostNote,
                    needsHostReview: rawQ.needsHostReview,
                    generatedBy: rawQ.generatedBy,
                  }
                : {}),
            }
          : null;
        const safeSoulburnRuntime = isHost
          ? this.soulburnFinale
          : {
              ...this.soulburnFinale,
              autoMatched: undefined,
              answerConflict:
                this.soulburnFinale.phase === 'JUDGED' || this.soulburnFinale.answerRevealed
                  ? this.soulburnFinale.answerConflict
                  : false,
              memberSubmissions: this.soulburnFinale.memberSubmissions
                ? Object.fromEntries(
                    Object.entries(this.soulburnFinale.memberSubmissions).map(([k, v]) => [
                      k,
                      { ...v, autoMatched: undefined },
                    ])
                  )
                : undefined,
              slotResults: this.soulburnFinale.slotResults.map((sr, idx) => {
                const hideSlotAns =
                  idx === this.soulburnFinale.currentSlotIndex &&
                  !this.soulburnFinale.answerRevealed;
                return hideSlotAns ? { ...sr, answer: undefined } : sr;
              }),
              sessionLog: undefined,
            };
        return {
          questionsPerPair: sbCfg.questionsPerPair,
          tierTimeLimitSec: sbCfg.tierTimeLimitSec,
          remainingByTier,
          runtime: safeSoulburnRuntime,
          currentQuestion,
        };
      })(),
      splitSteal: {
        runtime: {
          championPairId: this.splitSteal.championPairId, status: this.splitSteal.status,
          startedAt: this.splitSteal.startedAt, endsAt: this.splitSteal.endsAt,
          lockedSlots: this.splitSteal.lockedSlots, audienceCounts: this.splitSteal.audienceCounts,
          outcome: this.splitSteal.outcome, winnerText: this.splitSteal.winnerText,
          ...(isHost || this.splitSteal.status === 'REVEALED' ? { choices: this.splitSteal.choices } : {}),
          ...(isChamp && selfRaw?.slot ? { myChoice: this.splitSteal.choices[selfRaw.slot] ?? null } : {}),
          ...(role === 'player' && playerId ? { myAudienceVote: this.splitSteal.audienceVotes[playerId] ?? null } : {}),
        },
        config: this.content.splitSteal,
      },
      awards: this.computeAwards(), lastSummon: this.lastSummon, recentToast: this.recentToast,
      ...(isHost
        ? {
            undoCount: this.undoStack.length,
            lastUndoLabel: this.undoStack[this.undoStack.length - 1]?.label ?? null,
          }
        : {}),
    };
  }
}
