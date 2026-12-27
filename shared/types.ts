export type Role = 'host' | 'stage' | 'player' | 'spectator';

export type FactionId = 'covenant' | 'moonlight';

export type E7IconId =
  | 'arky'
  | 'arkasus'
  | 'skystone'
  | 'bm'
  | 'mystic'
  | 'galaxy'
  | 'fire'
  | 'ice'
  | 'earth'
  | 'light'
  | 'dark'
  | 'knight'
  | 'warrior'
  | 'thief'
  | 'ranger'
  | 'mage'
  | 'soulweaver'
  | 'legend'
  | 'emperor'
  | 'champion'
  | 'challenger'
  | 'master'
  | 'gold';

export type GuildCrestId =
  | 'crest_wolf'
  | 'crest_dragon'
  | 'crest_wings'
  | 'crest_spartan'
  | 'crest_bunny'
  | 'crest_skull'
  | 'crest_eye'
  | 'crest_axe'
  | 'crest_lotus'
  | 'crest_shield'
  | 'crest_fangs'
  | 'crest_lyre'
  | 'crest_rose'
  | 'crest_fleur'
  | 'crest_star'
  | 'crest_rook';

export type NpcId =
  | 'huche'
  | 'garo'
  | 'artena'
  | 'merurin'
  | 'arky'
  | 'aerin'
  | 'biblica'
  | 'biblio'
  | 'goblicus'
  | 'chatty'
  | 'purin';

export type HeroAvatarId =
  | 'npc1155'
  | 'npc1164'
  | 'npc1166'
  | 'npc1167'
  | 'npc1185'
  | 'npc1186'
  | 'npc1210'
  | 'npc1212'
  | 'npc1214'
  | 'npc1223'
  | 'npc1240'
  | 'npc1242'
  | 'npc1268'
  | 'npc1282'
  | 'npc1309'
  | 'npc1323'
  | 'npc1324'
  | 'npc1329'
  | 'npc1327'
  | 'npc1365'
  | 'npc1366'
  | 'npc1371'
  | 'npc1380'
  | 'npc1444'
  | 'npc1460'
  | 'npc1461'
  | 'npc1476'
  | 'npc1480'
  | 'npc1489'
  | 'npc1507';

export type RoundType =
  | 'LOBBY'
  | 'QUIZ'
  | 'OBSTACLE'
  | 'TERRITORY'
  | 'VIDEO_RUSH'
  | 'BOMB_PASS'
  | 'GREED_FEAST'
  | 'GLASS_BRIDGE'
  | 'SOULBURN_FINALE'
  | 'SPLIT_STEAL'
  | 'FINISHED';

export type TerritoryPhase = 'IDLE' | 'BLITZ' | 'FINISHED';
export type TerritorySpecial = 'NORMAL' | 'SHRINE' | 'PINE' | 'FORTRESS';
export type BombPassPhase = 'IDLE' | 'ACTIVE' | 'EXPLODED';
export type GreedFeastChoice = 'SAFE' | 'GREED' | 'GRINCH';
export type GreedFeastPhase = 'IDLE' | 'DISCUSS' | 'LOCK' | 'REVEAL' | 'FINISHED';
export type GlassBridgePhase = 'IDLE' | 'CHOOSING' | 'REVEALED' | 'FINISHED';
export type SurvivalCirclePhase = 'IDLE' | 'RUNNING' | 'PAUSED' | 'FINISHED';
export type SoulburnTier = 200 | 400 | 600;
export type SoulburnMediaType =
  | 'none'
  | 'image_pixel'
  | 'image_silhouette'
  | 'image_zoom'
  | 'image_icon'
  | 'image_creator'
  | 'audio_s3'
  | 'audio_ost'
  | 'video_custom'
  | 'math_anim';
export type SoulburnPhase =
  | 'IDLE'
  | 'PACK_SELECT'
  | 'READY'
  | 'QUESTION_OPEN'
  | 'LOCKED'
  | 'STEAL'
  | 'JUDGED'
  | 'TURN_DONE';
export type SplitStealChoice = 'SPLIT' | 'STEAL';
export type AudiencePrediction = 'BOTH_SPLIT' | 'ONE_STEAL' | 'BOTH_STEAL';
export type SplitStealOutcome = 'BOTH_SPLIT' | 'ONE_STEAL' | 'BOTH_STEAL';

export interface PairStats {
  dualAttacks: number;
  fifteenPercentER: number;
  tilesPainted: number;
  videoWins: number;
  buzzWins: number;
  bombPasses: number;
  greedFeastPoints: number;
  bridgeSteps: number;
  soulburnWins?: number;
}

export interface AvatarEmote {
  text: string;
  expiresAt: number;
}

export interface SpectatorCheer {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
  timestamp: number;
}

export interface Player {
  id: string;
  token: string;
  name: string;
  avatar: HeroAvatarId;
  x: number; // 0..100 arena percentage
  y: number; // 0..100 arena percentage
  emote?: AvatarEmote | null;
  pairId: string | null;
  slot: 'A' | 'B' | null;
  inSoloPool: boolean;
  connected: boolean;
  isBot?: boolean;
  preRegistered?: boolean;
  discordId?: string;
  discordUsername?: string;
  discordAvatarUrl?: string;
  joinedAt: number;
}

export interface RosterMemberEntry {
  name: string;
  avatar?: HeroAvatarId;
  discordId?: string;
  discordUsername?: string;
  discordAvatarUrl?: string;
  aliases?: string[];
}

export interface RosterPairEntry {
  id?: string;
  name: string;
  avatar?: HeroAvatarId;
  emblem?: GuildCrestId;
  fromSolo?: boolean;
  members: RosterMemberEntry[];
}

export interface RosterConfig {
  eventName?: string;
  eventDate?: string;
  pairs: RosterPairEntry[];
  solos?: RosterMemberEntry[];
  /** Optional predetermined draw order for hostSummonPair (names or discord usernames) */
  summonOrder?: [string, string][];
}

export interface Pair {
  id: string;
  name: string;
  avatar: HeroAvatarId;
  emblem: GuildCrestId;
  color: string;
  faction: FactionId | null;
  score: number;
  memberIds: string[];
  stats: PairStats;
  createdByHost?: boolean;
  isBot?: boolean;
}

export interface ChatMessage {
  id: string;
  pairId: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
}

export interface AllChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  avatar: HeroAvatarId;
  color: string;
  pairName?: string | null;
  text: string;
  timestamp: number;
}

// ==========================================
// CONTENT PACK SCHEMAS
// ==========================================

export interface EventMeta {
  title: string;
  subtitle: string;
  serverName: string;
  defaultRoomCode: string;
  defaultHostPin?: string;
}

export interface QuizQuestionContent {
  id: string;
  prompt: string;
  imageUrl?: string;
  relatedImages?: string[];
  options: [string, string, string, string];
  correctIndex: number;
  points: number;
  timeLimitSec: number;
  funFact?: string;
}

export interface ObstacleRowContent {
  id: string;
  question: string;
  clueA: string;
  clueB: string;
  answer: string;
  acceptedAnswers: string[];
  highlightIndex?: number;
  points: number;
  timeLimitSec?: number;
}

export interface ObstaclePuzzleContent {
  id: string;
  title: string;
  imageUrl?: string;
  hintCategory?: string;
  mainKeyword: string;
  acceptedKeywords: string[];
  mainBonusPoints: number;
  rows: ObstacleRowContent[];
}

export interface TerritoryQuestionContent {
  id: string;
  prompt: string;
  imageUrl?: string;
  options: [string, string, string, string];
  correctIndex: number;
}

export interface TerritoryConfigContent {
  cols: number;
  rows: number;
  blitzDurationSec: number;
  winningFactionBonus: number;
  tilePoints: Record<TerritorySpecial, number>;
  questions: TerritoryQuestionContent[];
}

export interface VideoRushContent {
  id: string;
  title: string;
  prompt: string;
  revealMode: 'VIDEO' | 'PIXEL_ZOOM';
  videoUrl?: string;
  imageUrl?: string;
  answer: string;
  acceptedAnswers: string[];
  durationSec: number;
  tierPoints: [number, number, number, number];
  hint?: string;
}

export interface BombPassQuestionContent {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
}

export interface BombPassConfigContent {
  durationSec: number;
  passReward: number;
  explodePenalty: number;
  survivorBonus: number;
  questions: BombPassQuestionContent[];
}

export interface GreedFeastRoundConfig {
  pot: number;
  safeReward: number;
  grinchReward: number;
  label: string;
}

export interface GreedFeastConfigContent {
  totalRounds: number;
  discussDurationSec: number;
  lockDurationSec: number;
  revealDurationSec: number;
  rounds: GreedFeastRoundConfig[];
}

export interface GlassBridgeConfigContent {
  totalSteps: number;
  stepDurationSec: number;
  stepRewards: number[];
}

export interface SoulburnRevealFocus {
  xPct: number;
  yPct: number;
  zoom: number;
}

export interface SoulburnQuestionContent {
  id: string;
  tier: SoulburnTier;
  prompt: string;
  answer: string;
  acceptedAnswers: string[];
  hint?: string;
  timeLimitSec?: number;
  category?: string;
  mediaType?: SoulburnMediaType;
  mediaFile?: string;
  revealFile?: string;
  revealFocus?: SoulburnRevealFocus;
  hostNote?: string;
  needsHostReview?: boolean;
  generatedBy?: string;
}

export interface SoulburnConfigContent {
  questionsPerPair: number;
  tierTimeLimitSec: Record<SoulburnTier, number>;
  questions: SoulburnQuestionContent[];
}

export interface SplitStealContent {
  debateDurationSec: number;
  prizeTitle: string;
  prizeDescription: string;
  imageUrl?: string;
  outcomes: {
    BOTH_SPLIT: { title: string; subtitle: string };
    ONE_STEAL: { title: string; subtitle: string };
    BOTH_STEAL: { title: string; subtitle: string };
  };
}

export interface ContentPack {
  meta: EventMeta;
  quizQuestions: QuizQuestionContent[];
  obstacles: ObstaclePuzzleContent[];
  territory: TerritoryConfigContent;
  videoRush: VideoRushContent[];
  bombPass: BombPassConfigContent;
  greedFeast?: GreedFeastConfigContent;
  glassBridge: GlassBridgeConfigContent;
  soulburnFinale?: SoulburnConfigContent;
  splitSteal: SplitStealContent;
}

// ==========================================
// RUNTIME STATES
// ==========================================

export interface QuizSubmission {
  playerId: string;
  pairId: string;
  optionIndex: number;
  submittedAt: number;
}

export interface QuizPairResult {
  pairId: string;
  pairName: string;
  correctCount: number;
  dualAttack: boolean;
  fifteenPercentER: boolean;
  pointsAwarded: number;
  speedBonus: number;
  chosenByA?: number;
  chosenByB?: number;
}

export interface QuizRuntimeState {
  questionIndex: number;
  status: 'IDLE' | 'OPEN' | 'LOCKED' | 'REVEALED';
  startedAt: number | null;
  endsAt: number | null;
  submissions: Record<string, QuizSubmission>;
  results: QuizPairResult[];
  optionCounts: [number, number, number, number];
}

export interface ObstacleRowSubmission {
  pairId: string;
  text: string;
  submittedAt: number;
  submittedBy: string;
  autoMatched?: boolean;
  verdict: 'PENDING' | 'CORRECT' | 'WRONG';
  pointsAwarded: number;
}

export interface PairDraftEntry {
  text: string;
  updatedAt: number;
  name: string;
}

export interface ObstaclePendingBuzz {
  playerId: string;
  playerName: string;
  guessText?: string;
  requestedAt: number;
}

export interface ObstacleRowRuntimeState {
  rowIndex: number;
  status: 'HIDDEN' | 'OPEN' | 'LOCKED' | 'REVEALED';
  submissions: Record<string, ObstacleRowSubmission>;
  drafts?: Record<string, PairDraftEntry>;
  revealedAnswer?: string;
  fastestPairId?: string | null;
}

export interface ObstacleBuzzState {
  pairId: string;
  pairName: string;
  playerName: string;
  buzzedAt: number;
  answerText?: string;
  autoMatched?: boolean;
}

export interface ObstacleRuntimeState {
  puzzleIndex: number;
  activeRowIndex: number | null;
  startedAt: number | null;
  endsAt: number | null;
  durationSec: number | null;
  rows: ObstacleRowRuntimeState[];
  activeBuzz: ObstacleBuzzState | null;
  pendingBuzzes?: Record<string, ObstaclePendingBuzz>;
  lockedBuzzPairIds: string[];
  keywordSolvedByPairId: string | null;
  keywordSolvedText: string | null;
  keywordRevealed: boolean;
}

export interface TerritoryTile {
  index: number;
  x: number;
  y: number;
  special: TerritorySpecial;
  ownerFaction: FactionId | null;
  paintedByPairId: string | null;
  lastPaintedAt?: number;
}

export interface TerritoryFeedEvent {
  id: string;
  timestamp: number;
  playerName: string;
  pairName: string;
  faction: FactionId;
  tilesPainted: number;
  tileIndex: number;
  special: TerritorySpecial;
  stolen: boolean;
  streak: number;
}

export interface TerritoryPlayerProgress {
  questionCursor: number;
  streak: number;
  correctCount: number;
  wrongCount: number;
  cooldownUntil: number;
}

export interface TerritorySummaryResult {
  covenantScore: number;
  moonlightScore: number;
  covenantTiles: number;
  moonlightTiles: number;
  winningFaction: FactionId | 'TIE';
  pairBonuses: Record<string, number>;
}

export interface TerritoryRuntimeState {
  phase: TerritoryPhase;
  startedAt: number | null;
  endsAt: number | null;
  grid: TerritoryTile[];
  playerProgress: Record<string, TerritoryPlayerProgress>;
  feed: TerritoryFeedEvent[];
  summary: TerritorySummaryResult | null;
  scored: boolean;
}

export interface VideoRushSubmission {
  pairId: string;
  text: string;
  submittedAt: number;
  elapsedMs: number;
  submittedBy: string;
  autoMatched?: boolean;
  verdict: 'PENDING' | 'CORRECT' | 'WRONG';
  speedRank: number | null;
  pointsAwarded: number;
}

export interface VideoRushRuntimeState {
  itemIndex: number;
  status: 'IDLE' | 'PLAYING' | 'LOCKED' | 'REVEALED';
  startedAt: number | null;
  endsAt: number | null;
  submissions: Record<string, VideoRushSubmission>;
  drafts?: Record<string, PairDraftEntry>;
  rankedResults: VideoRushSubmission[];
  revealedAnswer?: string;
}

export type BombPassEventType =
  | 'CLASSIC'
  | 'BOMB_STORM_5'
  | 'DOUBLE_TROUBLE'
  | 'HYPER_FUSE'
  | 'GOLDEN_GIFT';

export interface ActiveBomb {
  id: string;
  kind: 'BOMB' | 'GOLDEN';
  holderPairId: string;
  passCount: number;
  locksCleared: string[];
  heldSince?: number | null;
  holdExpiresAt?: number | null;
  targetSelectEndsAt?: number | null;
  targetSelectBy?: string | null;
  explodedPairId?: string | null;
}

export interface BombPassWaveEvent {
  type: BombPassEventType;
  title: string;
  subtitle: string;
  bombCount: number;
  durationSec: number;
  maxHoldSec: number;
  passRewardMultiplier: number;
  explodePenaltyMultiplier: number;
  survivorBonusMultiplier: number;
  hasGoldenGift?: boolean;
}

export interface BombPassEvent {
  id: string;
  timestamp: number;
  fromPairId: string;
  fromPairName: string;
  toPairId: string;
  toPairName: string;
  playerName: string;
  passCount: number;
  bombId?: string;
  kind?: 'BOMB' | 'GOLDEN';
}

export interface BombPassRuntimeState {
  phase: BombPassPhase;
  currentWave: number; // 0..totalWaves
  totalWaves: number; // 5 waves
  activeEvent: BombPassWaveEvent | null;
  bombs: ActiveBomb[];
  explodedPairIds: string[];
  goldenWinnerPairId: string | null;
  startedAt: number | null;
  endsAt: number | null;
  holderPairId: string | null;
  passCount: number;
  questionCursor: number;
  playerCursors?: Record<string, number>;
  locksClearedByPair?: Record<string, string[]>;
  pendingTargetByPair?: Record<string, string>;
  targetSelectPairId?: string | null;
  targetSelectEndsAt?: number | null;
  targetSelectBy?: string | null;
  playerStunUntil?: Record<string, number>;
  stunUntilByPair: Record<string, number>;
  passesByPair: Record<string, number>;
  history: BombPassEvent[];
  explodedPairId: string | null;
  summaryText: string | null;
  scored: boolean;
}

export interface GreedFeastPairResult {
  pairId: string;
  pairName: string;
  choice: GreedFeastChoice;
  pointsAwarded: number;
}

export interface GreedFeastRoundResult {
  roundNumber: number; // 1..4
  pot: number;
  safeReward: number;
  grinchReward: number;
  totalPairs: number;
  greedCount: number;
  explodeThreshold: number;
  exploded: boolean;
  greedShare: number;
  pairResults: GreedFeastPairResult[];
}

export interface GreedFeastRuntimeState {
  phase: GreedFeastPhase;
  currentRound: number; // 0..3
  startedAt: number | null;
  endsAt: number | null;
  durationSec: number | null;
  pot: number;
  safeReward: number;
  grinchReward: number;
  explodeThreshold: number;
  choices: Record<string, GreedFeastChoice>;
  memberChoices?: Record<string, GreedFeastChoice>;
  lastPickerByPair: Record<string, { playerId: string; playerName: string; at: number }>;
  history: GreedFeastRoundResult[];
  lastResult: GreedFeastRoundResult | null;
  summaryText: string | null;
}

export interface GlassBridgeStepResult {
  stepIndex: number;
  safeSide: 0 | 1;
  survivedPairIds: string[];
  eliminatedPairIds: string[];
  splitPairIds?: string[];
  halfPairIds?: string[];
}

export interface GlassBridgeRuntimeState {
  phase: GlassBridgePhase;
  currentStep: number;
  safeSides: (0 | 1)[];
  startedAt: number | null;
  endsAt: number | null;
  alivePairIds: string[];
  eliminatedPairIds: string[];
  alivePlayerIds?: string[];
  eliminatedPlayerIds?: string[];
  choices: Record<string, 0 | 1>;
  memberChoices?: Record<string, 0 | 1>;
  stepHistory: GlassBridgeStepResult[];
  summaryText: string | null;
}

export interface SurvivalCircleCalledEntry {
  itemId: string;
  canonicalName: string;
  rawInput: string;
  pairId: string;
  pairName: string;
  playerName: string;
  at: number;
  isOverride?: boolean;
}

export interface SurvivalCircleAttempt {
  rawInput: string;
  pairId: string;
  pairName: string;
  playerName: string;
  status: 'ACCEPTED' | 'DUPLICATE' | 'INVALID' | 'OVERRIDE';
  canonicalName?: string;
  message: string;
  at: number;
}

export interface SurvivalCircleRuntimeState {
  phase: SurvivalCirclePhase;
  topicIndex: number;
  circlePairIds: string[];
  alivePairIds: string[];
  eliminatedPairIds: string[];
  currentTurnPairId: string | null;
  turnDurationSec: number;
  turnStartedAt: number | null;
  turnEndsAt: number | null;
  remainingMsOnPause: number | null;
  calledItems: SurvivalCircleCalledEntry[];
  lastAttempt: SurvivalCircleAttempt | null;
  liveDraft: string;
  winnerPairIds: string[];
  rewardPoints: number;
  summaryText: string | null;
}

export interface SoulburnStealResult {
  pairId: string;
  pairName: string;
  verdict: 'CORRECT' | 'WRONG';
  stealerDelta: number;
  mainPenalty: number;
}

export interface SoulburnSlotResult {
  slotIndex: number;
  tier: SoulburnTier;
  questionId: string | null;
  prompt?: string;
  answer?: string;
  soulburn: boolean;
  submittedText?: string | null;
  submittedBy?: string | null;
  verdict: 'PENDING' | 'CORRECT' | 'WRONG' | 'SKIPPED';
  pointsDelta: number;
  steal?: SoulburnStealResult;
}

export interface SoulburnLogEntry {
  timestamp: number;
  pairId: string;
  pairName: string;
  slotIndex: number;
  questionId: string;
  tier: SoulburnTier;
  category?: string;
  soulburn: boolean;
  verdict: 'CORRECT' | 'WRONG' | 'SKIPPED';
  pointsDelta: number;
  submittedText?: string | null;
  submittedBy?: string | null;
  answer?: string;
  steal?: SoulburnStealResult;
}

export interface SoulburnTurnRecord {
  pairId: string;
  pairName: string;
  pack: SoulburnTier[];
  totalDelta: number;
  correctCount: number;
  usedSoulburn: boolean;
  soulburnHit: boolean;
  completedAt: number;
}

export interface SoulburnMemberSubmission {
  playerId: string;
  playerName: string;
  text: string;
  autoMatched?: boolean;
  submittedAt: number;
}

export interface SoulburnRuntimeState {
  phase: SoulburnPhase;
  activePairId: string | null;
  pack: SoulburnTier[];
  packApprovedBy?: string[];
  soulburnVoteBy?: string[];
  currentSlotIndex: number;
  currentQuestionId: string | null;
  soulburnArmed: boolean;
  soulburnUsed: boolean;
  soulburnUsedByPair?: Record<string, boolean>;
  answerRevealed?: boolean;
  startedAt: number | null;
  endsAt: number | null;
  durationSec: number | null;
  submittedText: string | null;
  submittedBy: string | null;
  autoMatched?: boolean;
  memberSubmissions?: Record<string, SoulburnMemberSubmission>;
  answerConflict?: boolean;
  stealEndsAt?: number | null;
  stealBuzzPairId?: string | null;
  stealBuzzBy?: string | null;
  stealResult?: SoulburnStealResult | null;
  slotResults: SoulburnSlotResult[];
  usedQuestionIds: string[];
  completedTurns: SoulburnTurnRecord[];
  sessionLog?: SoulburnLogEntry[];
  summaryText: string | null;
}

export interface SplitStealRuntimeState {
  championPairId: string | null;
  status: 'SETUP' | 'DEBATING' | 'DECIDING' | 'LOCKED' | 'REVEALED';
  startedAt: number | null;
  endsAt: number | null;
  choices: { A: SplitStealChoice | null; B: SplitStealChoice | null };
  lockedSlots: { A: boolean; B: boolean };
  audienceVotes: Record<string, AudiencePrediction>;
  audienceCounts: Record<AudiencePrediction, number>;
  outcome: SplitStealOutcome | null;
  winnerText: string | null;
}

export interface AwardItem {
  id: string;
  icon: E7IconId;
  title: string;
  subtitle: string;
  pairId: string;
  pairName: string;
  valueLabel: string;
  accent: string;
}

export interface SummonRevealPayload {
  pair: Pair;
  playerA: { id: string; name: string; avatar: HeroAvatarId };
  playerB: { id: string; name: string; avatar: HeroAvatarId };
  timestamp: number;
}

export type GameSfxId =
  | 'correct'
  | 'dual'
  | 'victory'
  | 'wrong'
  | 'buzz'
  | 'timeup'
  | 'start'
  | 'soulburn'
  | 'boom'
  | 'shatter'
  | 'lock'
  | 'airhorn'
  | 'drumroll'
  | 'applause'
  | 'gasp'
  | 'rimshot'
  | 'sleigh'
  | 'snowball'
  | 'heartbeat'
  | 'boss_hit'
  | 'boss_dual'
  | 'boss_soulburn'
  | 'boss_lasthit'
  | 'boss_roar'
  | 'r8_correct'
  | 'r8_wrong'
  | 'r8_soulburn_hit'
  | 'r8_soulburn_fail'
  | 'r8_steal_ok'
  | 'r8_steal_fail'
  | 'r8_reveal'
  | 'bomb_event'
  | 'bomb_pass'
  | 'feast_safe'
  | 'feast_boom'
  | 'feast_reveal'
  | 'golden_morph'
  | 'round_victory'
  | 'territory_steal'
  | 'quiz_reveal'
  | 'obstacle_flip'
  | 'split_both_split'
  | 'split_one_steal'
  | 'split_both_steal';

export interface ToastNotification {
  id: string;
  kind: 'info' | 'success' | 'warning' | 'danger' | 'dual' | 'er';
  title: string;
  message?: string;
  sfx?: GameSfxId;
  timestamp: number;
}

// ==========================================
// CLIENT VIEW STATE (SANITIZED BY ROLE)
// ==========================================

export interface SanitizedQuizQuestion {
  id: string;
  prompt: string;
  imageUrl?: string;
  relatedImages?: string[];
  options: [string, string, string, string];
  points: number;
  timeLimitSec: number;
  correctIndex?: number;
  funFact?: string;
}

export interface SanitizedObstacleRow {
  id: string;
  rowIndex: number;
  status: 'HIDDEN' | 'OPEN' | 'LOCKED' | 'REVEALED';
  points: number;
  letterCount: number;
  letterPattern: string;
  highlightIndex?: number;
  question?: string;
  clueA?: string;
  clueB?: string;
  answer?: string;
  fastestPairId?: string | null;
  submissions?: Record<string, ObstacleRowSubmission>;
  submittedPairIds: string[];
  correctPairIds: string[];
  wrongPairIds: string[];
  mySubmission?: ObstacleRowSubmission | null;
  myDraft?: string | null;
  partnerDraft?: string | null;
  draftConflict?: boolean;
  needsPartner?: boolean;
}

export interface SanitizedObstacleState {
  puzzleIndex: number;
  puzzleTitle: string;
  imageUrl?: string;
  hintCategory?: string;
  mainKeywordLength: number;
  mainKeywordMask: string;
  mainBonusPoints: number;
  currentBonusPoints: number;
  mainKeyword?: string;
  activeRowIndex: number | null;
  startedAt: number | null;
  endsAt: number | null;
  durationSec: number | null;
  revealedPieces: boolean[];
  rows: SanitizedObstacleRow[];
  activeBuzz: ObstacleBuzzState | null;
  myPairPendingBuzz?: ObstaclePendingBuzz | null;
  lockedBuzzPairIds: string[];
  keywordSolvedByPairId: string | null;
  keywordSolvedText: string | null;
  keywordRevealed: boolean;
}

export interface SanitizedTerritoryQuestion {
  id: string;
  prompt: string;
  imageUrl?: string;
  options: [string, string, string, string];
}

export interface SanitizedVideoRushItem {
  id: string;
  title: string;
  prompt: string;
  revealMode: 'VIDEO' | 'PIXEL_ZOOM';
  videoUrl?: string;
  imageUrl?: string;
  durationSec: number;
  tierPoints: [number, number, number, number];
  hint?: string;
  answer?: string;
}

export interface SanitizedBombPassQuestion {
  id: string;
  prompt: string;
  options: [string, string, string, string];
}

export interface SanitizedSoulburnQuestion {
  id: string;
  tier: SoulburnTier;
  prompt: string;
  hint?: string;
  timeLimitSec: number;
  category?: string;
  mediaType?: SoulburnMediaType;
  mediaUrl?: string;
  revealUrl?: string;
  revealFocus?: SoulburnRevealFocus;
  answer?: string;
  acceptedAnswers?: string[];
  hostNote?: string;
  needsHostReview?: boolean;
  generatedBy?: string;
}

export interface ClientGameState {
  role: Role;
  roomCode: string;
  meta: EventMeta;
  round: RoundType;
  paused: boolean;
  botRunning: boolean;
  serverTime: number;
  players: Omit<Player, 'token'>[];
  pairs: Pair[];
  cheers: SpectatorCheer[];
  stageCount: number;
  spectatorCount: number;
  connectedPlayerCount: number;
  webhookConfigured: boolean;
  webhookUrlPreview: string;
  contentCounts: {
    quiz: number;
    obstacles: number;
    territoryQuestions: number;
    videoRush: number;
    bombPassQuestions: number;
    greedFeastRounds: number;
    glassBridgeSteps: number;
    soulburnQuestions: number;
  };
  hostContentLists?: {
    quiz: { id: string; prompt: string; points: number }[];
    obstacles: { id: string; title: string; rowCount: number; mainBonusPoints: number }[];
    videoRush: { id: string; title: string; revealMode: 'VIDEO' | 'PIXEL_ZOOM'; durationSec: number }[];
  };

  selfPlayer?: Omit<Player, 'token'> | null;
  selfPair?: Pair | null;
  selfPartner?: Omit<Player, 'token'> | null;
  pairChat: ChatMessage[];
  allChat: AllChatMessage[];

  quiz: {
    runtime: Omit<QuizRuntimeState, 'submissions'> & {
      submittedPlayerIds: string[];
      zoneCounts: [number, number, number, number];
      myOptionIndex?: number | null;
      submissions?: Record<string, QuizSubmission>;
    };
    question: SanitizedQuizQuestion | null;
  };

  obstacle: SanitizedObstacleState | null;

  territory: {
    cols: number;
    rows: number;
    blitzDurationSec: number;
    winningFactionBonus: number;
    tilePoints: Record<TerritorySpecial, number>;
    runtime: {
      phase: TerritoryPhase;
      startedAt: number | null;
      endsAt: number | null;
      grid: TerritoryTile[];
      feed: TerritoryFeedEvent[];
      summary: TerritorySummaryResult | null;
      scored: boolean;
      currentQuestion?: SanitizedTerritoryQuestion | null;
      myStreak?: number;
      myCorrectCount?: number;
      myWrongCount?: number;
      myCooldownUntil?: number;
    };
  };

  videoRush: {
    runtime: Omit<VideoRushRuntimeState, 'submissions'> & {
      submittedPairIds: string[];
      submittedEntries: { pairId: string; elapsedMs: number }[];
      mySubmission?: VideoRushSubmission | null;
      myDraft?: string | null;
      partnerDraft?: string | null;
      draftConflict?: boolean;
      needsPartner?: boolean;
      submissions?: Record<string, VideoRushSubmission>;
    };
    item: SanitizedVideoRushItem | null;
  };

  bombPass: {
    durationSec: number;
    passReward: number;
    explodePenalty: number;
    survivorBonus: number;
    runtime: {
      phase: BombPassPhase;
      currentWave: number;
      totalWaves: number;
      activeEvent: BombPassWaveEvent | null;
      bombs: ActiveBomb[];
      explodedPairIds: string[];
      goldenWinnerPairId: string | null;
      startedAt: number | null;
      endsAt: number | null;
      holderPairId: string | null;
      passCount: number;
      passesByPair: Record<string, number>;
      history: BombPassEvent[];
      explodedPairId: string | null;
      summaryText: string | null;
      scored: boolean;
      currentQuestion?: SanitizedBombPassQuestion | null;
      targetSelectEndsAt?: number | null;
      targetSelectPairId?: string | null;
      myBombId?: string | null;
      myBombKind?: 'BOMB' | 'GOLDEN' | null;
      myBombHoldExpiresAt?: number | null;
      maxHoldSec?: number;
      myStunUntil?: number;
      myLockCleared?: boolean;
      partnerLockCleared?: boolean;
      locksDone?: number;
      locksRequired?: number;
      pendingTargetPairId?: string | null;
    };
  };

  greedFeast: {
    totalRounds: number;
    discussDurationSec: number;
    lockDurationSec: number;
    revealDurationSec: number;
    runtime: {
      phase: GreedFeastPhase;
      currentRound: number; // 0..3
      startedAt: number | null;
      endsAt: number | null;
      durationSec: number | null;
      pot: number;
      safeReward: number;
      grinchReward: number;
      explodeThreshold: number;
      chosenPairIds: string[];
      history: GreedFeastRoundResult[];
      lastResult: GreedFeastRoundResult | null;
      summaryText: string | null;
      choices?: Record<string, GreedFeastChoice>;
      myChoice?: GreedFeastChoice | null;
      myMemberChoice?: GreedFeastChoice | null;
      partnerMemberChoice?: GreedFeastChoice | null;
      needsPartner?: boolean;
      choiceConflict?: boolean;
      myLastPickerName?: string | null;
    };
  };

  glassBridge: {
    totalSteps: number;
    stepDurationSec: number;
    stepRewards: number[];
    runtime: {
      phase: GlassBridgePhase;
      currentStep: number;
      startedAt: number | null;
      endsAt: number | null;
      alivePairIds: string[];
      eliminatedPairIds: string[];
      alivePlayerIds?: string[];
      eliminatedPlayerIds?: string[];
      chosenPairIds: string[];
      stepHistory: GlassBridgeStepResult[];
      summaryText: string | null;
      myChoice?: 0 | 1 | null;
      partnerChoice?: 0 | 1 | null;
      isSelfAlive?: boolean;
      choices?: Record<string, 0 | 1>;
      memberChoices?: Record<string, 0 | 1>;
    };
  };

  survivalCircle: {
    topics: { id: string; index: number; title: string; rule: string; totalItems: number }[];
    runtime: SurvivalCircleRuntimeState;
  };

  soulburnFinale: {
    questionsPerPair: number;
    tierTimeLimitSec: Record<SoulburnTier, number>;
    remainingByTier: Record<SoulburnTier, number>;
    runtime: SoulburnRuntimeState;
    currentQuestion: SanitizedSoulburnQuestion | null;
  };

  splitSteal: {
    runtime: Omit<SplitStealRuntimeState, 'choices' | 'audienceVotes'> & {
      choices?: { A: SplitStealChoice | null; B: SplitStealChoice | null };
      myChoice?: SplitStealChoice | null;
      myAudienceVote?: AudiencePrediction | null;
    };
    config: SplitStealContent;
  };

  awards: AwardItem[];
  lastSummon: SummonRevealPayload | null;
  recentToast: ToastNotification | null;
  undoCount?: number;
  lastUndoLabel?: string | null;
}

export interface AckResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface HeroPalette {
  color: string;
  bg: string;
  glow: string;
  textOnColor: '#040710' | '#ffffff';
}

export const HERO_PALETTE: Record<HeroAvatarId, HeroPalette> = {
  npc1155: { color: '#60a5fa', bg: 'rgba(96, 165, 250, 0.2)', glow: 'rgba(96, 165, 250, 0.55)', textOnColor: '#040710' },
  npc1164: { color: '#fb7185', bg: 'rgba(251, 113, 133, 0.22)', glow: 'rgba(251, 113, 133, 0.58)', textOnColor: '#040710' },
  npc1166: { color: '#f1f5f9', bg: 'rgba(241, 245, 249, 0.2)', glow: 'rgba(241, 245, 249, 0.55)', textOnColor: '#040710' },
  npc1167: { color: '#a3e635', bg: 'rgba(163, 230, 53, 0.2)', glow: 'rgba(163, 230, 53, 0.55)', textOnColor: '#040710' },
  npc1185: { color: '#c084fc', bg: 'rgba(192, 132, 252, 0.2)', glow: 'rgba(192, 132, 252, 0.55)', textOnColor: '#040710' },
  npc1186: { color: '#2dd4bf', bg: 'rgba(45, 212, 191, 0.2)', glow: 'rgba(45, 212, 191, 0.55)', textOnColor: '#040710' },
  npc1210: { color: '#22c55e', bg: 'rgba(34, 197, 94, 0.22)', glow: 'rgba(34, 197, 94, 0.58)', textOnColor: '#040710' },
  npc1212: { color: '#facc15', bg: 'rgba(250, 204, 21, 0.2)', glow: 'rgba(250, 204, 21, 0.55)', textOnColor: '#040710' },
  npc1214: { color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.2)', glow: 'rgba(56, 189, 248, 0.55)', textOnColor: '#040710' },
  npc1223: { color: '#fb923c', bg: 'rgba(251, 146, 60, 0.2)', glow: 'rgba(251, 146, 60, 0.55)', textOnColor: '#040710' },
  npc1240: { color: '#818cf8', bg: 'rgba(129, 140, 248, 0.22)', glow: 'rgba(129, 140, 248, 0.58)', textOnColor: '#040710' },
  npc1242: { color: '#a78bfa', bg: 'rgba(167, 139, 250, 0.2)', glow: 'rgba(167, 139, 250, 0.55)', textOnColor: '#040710' },
  npc1268: { color: '#fcd34d', bg: 'rgba(252, 211, 77, 0.22)', glow: 'rgba(252, 211, 77, 0.58)', textOnColor: '#040710' },
  npc1282: { color: '#e879f9', bg: 'rgba(232, 121, 249, 0.2)', glow: 'rgba(232, 121, 249, 0.55)', textOnColor: '#040710' },
  npc1309: { color: '#34d399', bg: 'rgba(52, 211, 153, 0.2)', glow: 'rgba(52, 211, 153, 0.55)', textOnColor: '#040710' },
  npc1323: { color: '#10e58f', bg: 'rgba(16, 229, 143, 0.2)', glow: 'rgba(16, 229, 143, 0.55)', textOnColor: '#040710' },
  npc1324: { color: '#f472b6', bg: 'rgba(244, 114, 182, 0.22)', glow: 'rgba(244, 114, 182, 0.58)', textOnColor: '#040710' },
  npc1329: { color: '#ef4444', bg: 'rgba(239, 68, 68, 0.22)', glow: 'rgba(239, 68, 68, 0.58)', textOnColor: '#ffffff' },
  npc1327: { color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.22)', glow: 'rgba(59, 130, 246, 0.58)', textOnColor: '#ffffff' },
  npc1365: { color: '#ff2e74', bg: 'rgba(255, 46, 116, 0.22)', glow: 'rgba(255, 46, 116, 0.6)', textOnColor: '#ffffff' },
  npc1366: { color: '#00e5ff', bg: 'rgba(0, 229, 255, 0.2)', glow: 'rgba(0, 229, 255, 0.58)', textOnColor: '#040710' },
  npc1371: { color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.2)', glow: 'rgba(148, 163, 184, 0.55)', textOnColor: '#040710' },
  npc1380: { color: '#ffd166', bg: 'rgba(255, 209, 102, 0.2)', glow: 'rgba(255, 209, 102, 0.55)', textOnColor: '#040710' },
  npc1444: { color: '#e2e8f0', bg: 'rgba(226, 232, 240, 0.2)', glow: 'rgba(226, 232, 240, 0.55)', textOnColor: '#040710' },
  npc1460: { color: '#fb7185', bg: 'rgba(251, 113, 133, 0.22)', glow: 'rgba(251, 113, 133, 0.58)', textOnColor: '#040710' },
  npc1461: { color: '#7dd3fc', bg: 'rgba(125, 211, 252, 0.2)', glow: 'rgba(125, 211, 252, 0.55)', textOnColor: '#040710' },
  npc1476: { color: '#4ade80', bg: 'rgba(74, 222, 128, 0.2)', glow: 'rgba(74, 222, 128, 0.55)', textOnColor: '#040710' },
  npc1480: { color: '#fde047', bg: 'rgba(253, 224, 71, 0.22)', glow: 'rgba(253, 224, 71, 0.58)', textOnColor: '#040710' },
  npc1489: { color: '#c4b5fd', bg: 'rgba(196, 181, 253, 0.22)', glow: 'rgba(196, 181, 253, 0.58)', textOnColor: '#040710' },
  npc1507: { color: '#f43f5e', bg: 'rgba(244, 63, 94, 0.22)', glow: 'rgba(244, 63, 94, 0.6)', textOnColor: '#ffffff' },
};

export function getHeroPalette(avatar: HeroAvatarId): HeroPalette {
  return HERO_PALETTE[avatar] ?? HERO_PALETTE.npc1155;
}

export function getAdaptiveTextColor(hex: string): '#040710' | '#ffffff' {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#ffffff';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.58 ? '#040710' : '#ffffff';
}

export const HERO_AVATARS: { id: HeroAvatarId; name: string }[] = [
  { id: 'npc1155', name: 'Eliza' },
  { id: 'npc1164', name: 'Queen of Hearts Angelica' },
  { id: 'npc1166', name: 'White Rabbit Kayron' },
  { id: 'npc1167', name: 'Cheshire Cat Krau' },
  { id: 'npc1185', name: 'Mysterious Woman' },
  { id: 'npc1186', name: 'Legendary Hero Azimanum' },
  { id: 'npc1210', name: 'Gift Granny Alencia' },
  { id: 'npc1212', name: 'Yufine' },
  { id: 'npc1214', name: 'Mage Luna' },
  { id: 'npc1223', name: 'Helen' },
  { id: 'npc1240', name: 'Scruffy Luluca' },
  { id: 'npc1242', name: 'Guinea Pig Violet' },
  { id: 'npc1268', name: 'Miracle Maid Tamarinne' },
  { id: 'npc1282', name: 'Mercedes' },
  { id: 'npc1309', name: 'Scilla' },
  { id: 'npc1323', name: "Senya's Mom" },
  { id: 'npc1324', name: 'Dotori' },
  { id: 'npc1329', name: 'Vice Leader Ken' },
  { id: 'npc1327', name: 'Sez' },
  { id: 'npc1365', name: 'Summer Vacation Arunka' },
  { id: 'npc1366', name: 'Summer Vacation Peira' },
  { id: 'npc1371', name: 'Young Rinak' },
  { id: 'npc1380', name: 'Holy Knight Alexa' },
  { id: 'npc1444', name: 'Salome' },
  { id: 'npc1460', name: 'Young Rhianna' },
  { id: 'npc1461', name: 'Young Luciella' },
  { id: 'npc1476', name: 'Bunny Girl Alencia' },
  { id: 'npc1480', name: 'Bunny Girl Dancer Ilynav' },
  { id: 'npc1489', name: 'Bunny Girl Maid Cecilia' },
  { id: 'npc1507', name: 'Christmas Nil' },
];

export const ROUND_INFO: Record<
  RoundType,
  { id: RoundType; short: string; title: string; subtitle: string; color: string }
> = {
  LOBBY: {
    id: 'LOBBY',
    short: 'Sảnh Chờ',
    title: 'Sảnh Chờ • Quảng Trường Mùa Đông',
    subtitle: 'Ghép cặp & giao lưu trước giờ khai mạc',
    color: '#00e5ff',
  },
  QUIZ: {
    id: 'QUIZ',
    short: 'V1 Khởi Động',
    title: 'Vòng 1 • Khởi Động (Trắc Nghiệm)',
    subtitle: 'Chọn nhanh A/B/C/D & chạy ô ghi điểm',
    color: '#ff2e74',
  },
  OBSTACLE: {
    id: 'OBSTACLE',
    short: 'V2 Ô Chữ',
    title: 'Vòng 2 • Chướng Ngại Vật',
    subtitle: 'Giải 4 hàng ngang lật ảnh & bấm chuông',
    color: '#00e5ff',
  },
  TERRITORY: {
    id: 'TERRITORY',
    short: 'V3 Lãnh Thổ',
    title: 'Vòng 3 • Chiếm Lãnh Thổ',
    subtitle: 'Trả lời nhanh mở rộng bản đồ 2 phe',
    color: '#10e58f',
  },
  VIDEO_RUSH: {
    id: 'VIDEO_RUSH',
    short: 'V4 Tăng Tốc',
    title: 'Vòng 4 • Tăng Tốc',
    subtitle: 'Nhìn ảnh lộ dần & gõ đáp án nhanh nhất',
    color: '#ffd166',
  },
  BOMB_PASS: {
    id: 'BOMB_PASS',
    short: 'V5 Bom Quà',
    title: 'Vòng 5 • Bom Quà Nổ',
    subtitle: 'Giải nhanh để ném bom trước khi nổ',
    color: '#ff2e74',
  },
  GREED_FEAST: {
    id: 'GREED_FEAST',
    short: 'V6 Bàn Tiệc',
    title: 'Vòng 6 • Bàn Tiệc Tham Lam',
    subtitle: 'Ăn Chắc, Ăn Tham chia nồi, hay Phá Đám?',
    color: '#ffd166',
  },
  GLASS_BRIDGE: {
    id: 'GLASS_BRIDGE',
    short: 'V7 Sinh Tồn',
    title: 'Vòng 7 • Vòng Tròn Sinh Tồn',
    subtitle: 'Kể tên tướng E7 xoay vòng 12s • Loại trực tiếp 1 mạng',
    color: '#00e5ff',
  },
  SOULBURN_FINALE: {
    id: 'SOULBURN_FINALE',
    short: 'V8 Về Đích',
    title: 'Vòng 8 • Về Đích Soulburn',
    subtitle: 'Chọn gói điểm & khắc ấn ×2 quyết định',
    color: '#22d3ee',
  },
  SPLIT_STEAL: {
    id: 'SPLIT_STEAL',
    short: 'CK Chia/Cướp',
    title: 'Chung Kết • Chia Hay Cướp',
    subtitle: 'Split 50/50 hay Steal 100%?',
    color: '#ff2e74',
  },
  FINISHED: {
    id: 'FINISHED',
    short: '🏆 Trao Giải',
    title: 'Trao Giải • Vinh Danh Vô Địch',
    subtitle: "Tổng kết Outlawyer's Winter Duo",
    color: '#ffd166',
  },
};

export const ROUND_ORDER_LIST: RoundType[] = [
  'LOBBY',
  'QUIZ',
  'OBSTACLE',
  'TERRITORY',
  'VIDEO_RUSH',
  'BOMB_PASS',
  'GREED_FEAST',
  'GLASS_BRIDGE',
  'SOULBURN_FINALE',
  'SPLIT_STEAL',
  'FINISHED',
];

export const ROUND_NPC_HOST: Record<
  RoundType,
  { npc: NpcId; name: string; title: string; quote: string }
> = {
  LOBBY: { npc: 'arky', name: 'Arky', title: 'Linh Thú Đêm Đông', quote: 'Ghép cặp & chuẩn bị khai mạc!' },
  QUIZ: { npc: 'aerin', name: 'Aerin', title: 'Học Giả Orbis', quote: 'Chạy nhanh vào ô A/B/C/D cùng đồng đội!' },
  OBSTACLE: { npc: 'merurin', name: 'Merurin', title: 'Người Đưa Thư', quote: 'Giải 4 hàng ngang lật ảnh & bấm chuông CNV!' },
  TERRITORY: { npc: 'garo', name: 'Garo', title: 'Chủ Quán Rượu', quote: 'Trả lời liên tục tô chiếm bản đồ — 20s cuối ×2 ô!' },
  VIDEO_RUSH: { npc: 'biblica', name: 'Biblica', title: 'Thủ Hộ Thánh Điện', quote: 'Ảnh rõ dần — chốt đúng nhanh nhất ăn +300 SS!' },
  BOMB_PASS: { npc: 'huche', name: 'Huche', title: 'Thương Gia Chợ Đen', quote: 'Gỡ chốt 2/2 ném bom ngay — ôm quá hạn là nổ!' },
  GREED_FEAST: { npc: 'garo', name: 'Garo', title: 'Chủ Bàn Tiệc', quote: 'Ăn Chắc, Ăn Tham chia nồi, hay Phá Đám?' },
  GLASS_BRIDGE: { npc: 'goblicus', name: 'Goblicus', title: 'Trọng Tài Sinh Tồn', quote: '12 giây kể đúng tên tướng — chậm tay là loại ngay!' },
  SOULBURN_FINALE: { npc: 'chatty', name: 'Chatty', title: 'Sảnh Thử Thách', quote: 'Chọn gói điểm & bật SOULBURN ×2 đúng lúc!' },
  SPLIT_STEAL: { npc: 'purin', name: 'Purin', title: 'Chủ Tiệm Thương Hội', quote: 'Cặp #1 đối mặt 1v1: Chia đôi hay Cướp sạch?' },
  FINISHED: { npc: 'biblio', name: 'Biblio', title: 'Nữ Thần Triệu Hồi', quote: "Chúc mừng nhà vô địch Outlawyer's Winter Duo!" },
};

export const PAIR_EMBLEMS: { emblem: GuildCrestId; color: string; label: string }[] = [
  { emblem: 'crest_wolf', color: '#00e5ff', label: 'Sói Trăng' },
  { emblem: 'crest_dragon', color: '#ff2e74', label: 'Long Xà' },
  { emblem: 'crest_wings', color: '#ffd166', label: 'Thánh Kiếm' },
  { emblem: 'crest_spartan', color: '#f97316', label: 'Chiến Binh' },
  { emblem: 'crest_bunny', color: '#f472b6', label: 'Mặt Nạ Thỏ' },
  { emblem: 'crest_skull', color: '#c77dff', label: 'Vương Miện Đen' },
  { emblem: 'crest_eye', color: '#38bdf8', label: 'Mắt Bão' },
  { emblem: 'crest_axe', color: '#ef4444', label: 'Song Rìu' },
  { emblem: 'crest_lotus', color: '#10e58f', label: 'Liên Hoa' },
  { emblem: 'crest_shield', color: '#60a5fa', label: 'Hộ Vệ' },
  { emblem: 'crest_fangs', color: '#fb7185', label: 'Nanh Sói' },
  { emblem: 'crest_lyre', color: '#a78bfa', label: 'Đàn Lyre' },
  { emblem: 'crest_rose', color: '#e11d48', label: 'Hồng Gai' },
  { emblem: 'crest_fleur', color: '#fbbf24', label: 'Bách Hợp' },
  { emblem: 'crest_star', color: '#22d3ee', label: 'La Bàn' },
  { emblem: 'crest_rook', color: '#94a3b8', label: 'Thành Trì' },
];

export const FACTION_INFO: Record<
  FactionId,
  { id: FactionId; name: string; shortName: string; icon: E7IconId; color: string; bgHex: string }
> = {
  covenant: { id: 'covenant', name: 'Phe Covenant', shortName: 'Covenant', icon: 'bm', color: '#ff2e74', bgHex: 'rgba(255, 46, 116, 0.22)' },
  moonlight: { id: 'moonlight', name: 'Phe Moonlight', shortName: 'Moonlight', icon: 'galaxy', color: '#00e5ff', bgHex: 'rgba(0, 229, 255, 0.22)' },
};
