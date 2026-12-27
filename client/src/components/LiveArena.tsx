import { useEffect, useMemo, useRef, useState } from 'react';
import { type ClientGameState, type RoundType } from '../../../shared/types';
import { E7Icon } from './E7Assets';
import { HeroCharacter, type CharacterMood } from './HeroCharacter';

const ROUND_BG: Record<RoundType, string> = {
  LOBBY: '/e7/splash/snow-village.png',
  QUIZ: '/e7/splash/orbis-night.jpg',
  OBSTACLE: '/e7/splash/alchemy-day.jpg',
  TERRITORY: '/e7/splash/orbis-day.jpg',
  VIDEO_RUSH: '/e7/splash/epic-dash.jpg',
  BOMB_PASS: '/e7/splash/orbis-night.jpg',
  GREED_FEAST: '/e7/splash/sweet-lobby.jpg',
  GLASS_BRIDGE: '/e7/splash/snow-village.png',
  SOULBURN_FINALE: '/e7/splash/ep-salome.jpg',
  SPLIT_STEAL: '/e7/splash/xmas-2026.webp',
  FINISHED: '/e7/splash/snow-village.png',
};

const QUAD_STYLES = [
  { label: 'A', shape: '▲', bg: 'rgba(255, 46, 116, 0.24)', border: '#ff2e74', glow: 'rgba(255,46,116,0.45)', text: '#ff8fb4' },
  { label: 'B', shape: '◆', bg: 'rgba(37, 99, 235, 0.26)', border: '#3b82f6', glow: 'rgba(59,130,246,0.45)', text: '#93c5fd' },
  { label: 'C', shape: '●', bg: 'rgba(255, 176, 0, 0.22)', border: '#ffb000', glow: 'rgba(255,176,0,0.45)', text: '#fde68a' },
  { label: 'D', shape: '■', bg: 'rgba(16, 185, 129, 0.22)', border: '#10e58f', glow: 'rgba(16,229,143,0.45)', text: '#6ee7b7' },
];

function pointToQuad(x: number, y: number): number {
  if (y < 50) return x < 50 ? 0 : 1;
  return x < 50 ? 2 : 3;
}

function mapQuizRenderY(y: number): number {
  if (y < 50) {
    return 19 + (Math.max(0, Math.min(50, y)) / 50) * 19;
  }
  return 69 + ((Math.max(50, Math.min(100, y)) - 50) / 50) * 19;
}

interface MotionTrack {
  x: number;
  y: number;
  facing: 'left' | 'right';
  movingUntil: number;
}

interface LiveArenaProps {
  state: ClientGameState;
  controllable?: boolean;
  selfPlayerId?: string | null;
  onMove?: (x: number, y: number) => void;
  heightClass?: string;
  showTerritoryGrid?: boolean;
}

export function LiveArena({
  state,
  controllable = false,
  selfPlayerId = null,
  onMove,
  heightClass = 'h-[440px] xl:h-[560px]',
  showTerritoryGrid = true,
}: LiveArenaProps) {
  const arenaRef = useRef<HTMLDivElement | null>(null);
  const lastMoveSent = useRef(0);
  const [shakeKey, setShakeKey] = useState(0);
  const [confettiBurst, setConfettiBurst] = useState(0);
  const [clickPing, setClickPing] = useState<{ id: number; x: number; y: number } | null>(null);
  const prevToastId = useRef<string | null>(null);
  const playersRef = useRef(state.players);
  playersRef.current = state.players;
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  // Track character movement direction & walking state
  const motionRef = useRef<Record<string, MotionTrack>>({});
  const [, setAnimTick] = useState(0);

  const serverOffsetRef = useRef(state.serverTime - Date.now());
  serverOffsetRef.current = state.serverTime - Date.now();
  const bg = (state.round === 'QUIZ' && state.quiz.question?.imageUrl) ? state.quiz.question.imageUrl : (ROUND_BG[state.round] ?? ROUND_BG.LOBBY);
  const now = Date.now() + serverOffsetRef.current;
  const connectedPlayers = useMemo(() => state.players.filter((p) => p.connected), [state.players]);
  const playerCount = connectedPlayers.length;
  const leaderPairId = state.pairs[0] && state.pairs[0].score > 0 ? state.pairs[0].id : null;

  useEffect(() => {
    const curNow = Date.now();
    let anyMoved = false;
    for (const pl of connectedPlayers) {
      const prev = motionRef.current[pl.id];
      if (!prev) {
        motionRef.current[pl.id] = { x: pl.x, y: pl.y, facing: pl.x > 50 ? 'left' : 'right', movingUntil: 0 };
      } else {
        const dx = pl.x - prev.x;
        const dy = pl.y - prev.y;
        if (Math.abs(dx) > 0.4 || Math.abs(dy) > 0.4) {
          anyMoved = true;
          motionRef.current[pl.id] = {
            x: pl.x,
            y: pl.y,
            facing: Math.abs(dx) > 0.3 ? (dx < 0 ? 'left' : 'right') : prev.facing,
            movingUntil: curNow + 420,
          };
        }
      }
    }
    if (anyMoved) {
      const t = setTimeout(() => setAnimTick((k) => k + 1), 440);
      return () => clearTimeout(t);
    }
  }, [connectedPlayers]);

  useEffect(() => {
    const t = state.recentToast;
    if (!t || t.id === prevToastId.current) return;
    prevToastId.current = t.id;
    if (t.kind === 'dual' || t.kind === 'success') setConfettiBurst((k) => k + 1);
    if (t.kind === 'er' || t.kind === 'danger' || t.sfx === 'boom') setShakeKey((k) => k + 1);
  }, [state.recentToast?.id]);

  // Smooth continuous WASD / Arrow keyboard movement when controllable (supports diagonal + holding keys)
  useEffect(() => {
    if (!controllable || !selfPlayerId) return;
    const held = new Set<string>();
    const moveKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'A', 'd', 'D', 'w', 'W', 's', 'S']);

    const stepMove = () => {
      if (held.size === 0 || !onMoveRef.current) return;
      const self = playersRef.current.find((p) => p.id === selfPlayerId);
      if (!self) return;
      let dx = 0;
      let dy = 0;
      if (held.has('ArrowLeft') || held.has('a') || held.has('A')) dx -= 1;
      if (held.has('ArrowRight') || held.has('d') || held.has('D')) dx += 1;
      if (held.has('ArrowUp') || held.has('w') || held.has('W')) dy -= 1;
      if (held.has('ArrowDown') || held.has('s') || held.has('S')) dy += 1;
      if (dx === 0 && dy === 0) return;
      const nowMs = Date.now();
      if (nowMs - lastMoveSent.current < 85) return;
      lastMoveSent.current = nowMs;
      const step = dx !== 0 && dy !== 0 ? 4.2 : 5.5;
      onMoveRef.current(
        Math.max(4, Math.min(96, self.x + dx * step)),
        Math.max(8, Math.min(92, self.y + dy * step))
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!moveKeys.has(e.key)) return;
      e.preventDefault();
      held.add(e.key);
      stepMove();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      held.delete(e.key);
    };
    const onBlur = () => held.clear();

    const ticker = window.setInterval(stepMove, 95);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.clearInterval(ticker);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [controllable, selfPlayerId]);

  const handleArenaClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!controllable || !onMove || !arenaRef.current) return;
    const rect = arenaRef.current.getBoundingClientRect();
    const x = Math.max(4, Math.min(96, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(8, Math.min(92, ((e.clientY - rect.top) / rect.height) * 100));
    setClickPing({ id: Date.now(), x, y });
    onMove(x, y);
  };

  const isLobby = state.round === 'LOBBY' || state.round === 'FINISHED';
  const isQuiz = state.round === 'QUIZ' && Boolean(state.quiz.question);
  const isTerritory = state.round === 'TERRITORY' && showTerritoryGrid;
  const isTerritoryFrenzy = Boolean(
    isTerritory &&
      state.territory.runtime.phase === 'BLITZ' &&
      state.territory.runtime.endsAt &&
      state.territory.runtime.endsAt - state.serverTime <= 20000
  );
  const isQuizUrgent = Boolean(
    isQuiz &&
      state.quiz.runtime.status === 'OPEN' &&
      state.quiz.runtime.endsAt &&
      state.quiz.runtime.endsAt - state.serverTime <= 5500
  );

  // Adaptive chibi head size so 6..32 living characters remain clear & readable
  const baseAvatarSize = isTerritory
    ? playerCount >= 24
      ? 26
      : playerCount >= 14
      ? 30
      : 34
    : playerCount >= 26
    ? 30
    : playerCount >= 16
    ? 34
    : 42;

  const compactTags = playerCount >= 20 || isTerritory;

  const arenaPlayers = connectedPlayers;

  // Partner Tether lines
  const tethers = state.pairs
    .map((pair) => {
      if (pair.memberIds.length < 2) return null;
      const a = arenaPlayers.find((p) => p.id === pair.memberIds[0]);
      const b = arenaPlayers.find((p) => p.id === pair.memberIds[1]);
      if (!a || !b) return null;
      const sameQuizQuad = isQuiz && pointToQuad(a.x, a.y) === pointToQuad(b.x, b.y);
      const y1 = isQuiz ? mapQuizRenderY(a.y) : a.y;
      const y2 = isQuiz ? mapQuizRenderY(b.y) : b.y;
      const color = isTerritory
        ? pair.faction === 'covenant'
          ? '#ff2e74'
          : pair.faction === 'moonlight'
          ? '#00e5ff'
          : pair.color
        : pair.color;
      return { id: pair.id, x1: a.x, y1, x2: b.x, y2, color, sameQuizQuad: false };
    })
    .filter(Boolean) as { id: string; x1: number; y1: number; x2: number; y2: number; color: string; sameQuizQuad: boolean }[];

  // Quiz live totals
  const totalQuizVotes = isQuiz
    ? Math.max(1, state.quiz.runtime.zoneCounts.reduce((a, b) => a + b, 0))
    : 1;
  const unpickedQuizCount = isQuiz
    ? Math.max(0, connectedPlayers.length - state.quiz.runtime.submittedPlayerIds.length)
    : 0;

  return (
    <div
      key={shakeKey}
      ref={arenaRef}
      onClick={handleArenaClick}
      className={`relative w-full overflow-hidden border-2 bg-[#040710] select-none ${heightClass} ${
        isTerritoryFrenzy || isQuizUrgent
          ? 'border-[#ffd166] shadow-[0_0_32px_rgba(255,209,102,0.55),0_6px_0_#02040a]'
          : 'border-[#00e5ff] shadow-[0_0_28px_rgba(0,229,255,0.25),0_6px_0_#02040a]'
      } ${controllable ? 'cursor-crosshair' : ''} ${shakeKey > 0 ? 'animate-arena-shake' : ''}`}
    >
      {/* Official 16:9 Epic Seven Splash Art Backdrop */}
      <img
        key={bg}
        src={bg}
        alt="Arena Background"
        onError={(e) => { e.currentTarget.style.opacity = '0'; }}
        onLoad={(e) => { e.currentTarget.style.opacity = ''; }}
        className="absolute inset-0 h-full w-full object-cover object-center opacity-72 contrast-[1.04] transition-opacity duration-500"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#040710]/38 via-[#040710]/18 to-[#040710]/68" />
      <div className="crt-scanlines absolute inset-0 opacity-10" />

      {/* ================================================= */}
      {/* SCENE 1: COZY CHRISTMAS VILLAGE PLAZA (Lobby/End) */}
      {/* ================================================= */}
      {isLobby && (
        <>
          {/* Snowy cobblestone plaza ground grid */}
          <div
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'radial-gradient(circle at 50% 52%, rgba(255,209,102,0.28) 0%, transparent 48%), linear-gradient(to right, rgba(224,242,254,0.16) 1px, transparent 1px), linear-gradient(to bottom, rgba(224,242,254,0.16) 1px, transparent 1px)',
              backgroundSize: '100% 100%, 44px 44px, 44px 44px',
            }}
          />

          {/* Cozy Village Lantern Posts (Left & Right) */}
          <div className="pointer-events-none absolute bottom-10 left-6 z-[4] hidden sm:block opacity-90">
            <svg width="36" height="68" viewBox="0 0 36 68" shapeRendering="crispEdges">
              <rect x="16" y="18" width="4" height="48" fill="#334155" />
              <rect x="10" y="62" width="16" height="6" fill="#1e293b" />
              <rect x="10" y="14" width="16" height="4" fill="#475569" />
              <rect x="12" y="4" width="12" height="10" fill="#ffd166" />
              <rect x="14" y="6" width="8" height="6" fill="#fffbeb" />
              <rect x="10" y="2" width="16" height="3" fill="#0f172a" />
            </svg>
          </div>
          <div className="pointer-events-none absolute bottom-10 right-6 z-[4] hidden sm:block opacity-90">
            <svg width="36" height="68" viewBox="0 0 36 68" shapeRendering="crispEdges">
              <rect x="16" y="18" width="4" height="48" fill="#334155" />
              <rect x="10" y="62" width="16" height="6" fill="#1e293b" />
              <rect x="10" y="14" width="16" height="4" fill="#475569" />
              <rect x="12" y="4" width="12" height="10" fill="#ffd166" />
              <rect x="14" y="6" width="8" height="6" fill="#fffbeb" />
              <rect x="10" y="2" width="16" height="3" fill="#0f172a" />
            </svg>
          </div>

          {/* Cute Pixel Snowman on Left Plaza */}
          <div className="pointer-events-none absolute left-[16%] top-[24%] z-[4] hidden md:block">
            <svg width="42" height="52" viewBox="0 0 42 52" shapeRendering="crispEdges" className="drop-shadow-[0_4px_8px_rgba(0,0,0,0.75)]">
              <rect x="14" y="4" width="14" height="4" fill="#0f172a" />
              <rect x="10" y="8" width="22" height="3" fill="#ff2e74" />
              <rect x="13" y="11" width="16" height="12" fill="#f8fafc" />
              <rect x="17" y="14" width="2" height="2" fill="#0f172a" />
              <rect x="23" y="14" width="2" height="2" fill="#0f172a" />
              <rect x="20" y="17" width="6" height="2" fill="#f97316" />
              <rect x="11" y="23" width="20" height="4" fill="#ff2e74" />
              <rect x="26" y="25" width="4" height="6" fill="#ff2e74" />
              <rect x="9" y="27" width="24" height="18" fill="#e2e8f0" />
              <rect x="19" y="31" width="3" height="3" fill="#0f172a" />
              <rect x="19" y="37" width="3" height="3" fill="#0f172a" />
            </svg>
          </div>

          {/* Cozy Bonfire Hearth on Right Plaza */}
          <div className="pointer-events-none absolute right-[15%] top-[26%] z-[4] hidden md:flex flex-col items-center">
            <div
              className="absolute -inset-6 opacity-75"
              style={{ background: 'radial-gradient(circle, rgba(249,115,22,0.45) 0%, transparent 70%)' }}
            />
            <svg width="44" height="44" viewBox="0 0 44 44" shapeRendering="crispEdges" className="relative">
              <rect x="18" y="8" width="8" height="10" fill="#f97316" />
              <rect x="14" y="14" width="16" height="12" fill="#ff2e74" />
              <rect x="18" y="16" width="8" height="10" fill="#ffd166" />
              <rect x="20" y="20" width="4" height="6" fill="#fffbeb" />
              <rect x="10" y="26" width="24" height="5" fill="#78350f" />
              <rect x="14" y="30" width="16" height="5" fill="#451a03" />
              <rect x="6" y="34" width="32" height="5" fill="#475569" />
            </svg>
          </div>

          {/* Central Glowing Christmas Tree */}
          <div className="pointer-events-none absolute left-1/2 top-1/2 z-[5] -translate-x-1/2 -translate-y-1/2">
            <div
              className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 opacity-75"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,209,102,0.36) 0%, rgba(255,122,89,0.16) 44%, transparent 74%)',
              }}
            />
            <div className="relative flex flex-col items-center">
              <svg width="96" height="116" viewBox="0 0 94 114" shapeRendering="crispEdges" className="drop-shadow-[0_0_20px_rgba(255,209,102,0.5)]">
                <rect x="43" y="4" width="8" height="8" fill="#ffd166" />
                <rect x="45" y="0" width="4" height="16" fill="#fff3b0" />
                <rect x="39" y="6" width="16" height="4" fill="#fff3b0" />
                <polygon points="47,14 27,40 67,40" fill="#10b981" />
                <polygon points="47,30 19,64 75,64" fill="#059669" />
                <polygon points="47,48 11,90 83,90" fill="#047857" />
                <rect x="34" y="37" width="26" height="3" fill="#e0f2fe" opacity="0.88" />
                <rect x="24" y="61" width="46" height="3" fill="#e0f2fe" opacity="0.88" />
                <rect x="15" y="87" width="64" height="3" fill="#e0f2fe" opacity="0.88" />
                <rect x="42" y="28" width="5" height="5" fill="#ff2e74" />
                <rect x="52" y="34" width="5" height="5" fill="#ffd166" />
                <rect x="34" y="48" width="5" height="5" fill="#00e5ff" />
                <rect x="55" y="52" width="5" height="5" fill="#ff2e74" />
                <rect x="26" y="74" width="6" height="6" fill="#ffd166" />
                <rect x="45" y="70" width="6" height="6" fill="#00e5ff" />
                <rect x="63" y="76" width="6" height="6" fill="#ff2e74" />
                <rect x="40" y="90" width="14" height="14" fill="#78350f" />
                <rect x="18" y="94" width="14" height="12" fill="#ff2e74" />
                <rect x="24" y="94" width="2" height="12" fill="#ffd166" />
                <rect x="62" y="93" width="15" height="13" fill="#00e5ff" />
                <rect x="68" y="93" width="3" height="13" fill="#ffffff" />
              </svg>
              <div className="mt-1 border border-[#ffd166]/80 bg-[#040710]/90 px-2.5 py-0.5 font-pixel text-[9px] text-[#ffd166]">
                🎄 QUẢNG TRƯỜNG GIÁNG SINH
              </div>
            </div>
          </div>
        </>
      )}

      {/* ================================================= */}
      {/* SCENE 2: R1 QUIZ — KAHOOT RUN-TO-ZONE ARENA       */}
      {/* ================================================= */}
      {isQuiz && (
        <>
          <div className="pointer-events-none absolute inset-0 grid grid-cols-2 grid-rows-2">
            {state.quiz.question!.options.map((opt, idx) => {
              const st = QUAD_STYLES[idx];
              const revealed = state.quiz.runtime.status === 'REVEALED';
              const isCorrect = state.quiz.question!.correctIndex === idx;
              const count = state.quiz.runtime.zoneCounts?.[idx] ?? 0;
              const pct = Math.round((count / totalQuizVotes) * 100);
              return (
                <div
                  key={idx}
                  className="relative flex flex-col justify-between overflow-hidden border-2 p-3 transition-colors duration-300"
                  style={{
                    background: revealed
                      ? isCorrect
                        ? 'rgba(16, 229, 143, 0.34)'
                        : 'rgba(5, 10, 20, 0.78)'
                      : st.bg,
                    borderColor: revealed && isCorrect ? '#10e58f' : st.border,
                    boxShadow: revealed && isCorrect ? 'inset 0 0 42px rgba(16,229,143,0.45)' : `inset 0 0 24px ${st.glow}`,
                  }}
                >
                  {/* Giant Kahoot Watermark Geometric Emblem */}
                  <div
                    className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 font-display text-[92px] font-black leading-none opacity-15"
                    style={{ color: revealed && isCorrect ? '#10e58f' : st.border }}
                  >
                    {st.shape}
                  </div>

                  {/* Top Row: Kahoot Badge + Live Hero Occupancy */}
                  <div className="relative z-10 flex items-center justify-between gap-2">
                    <span
                      className="flex items-center gap-1.5 px-2.5 py-0.5 font-pixel text-xs font-bold text-[#040710] shadow"
                      style={{ background: revealed && isCorrect ? '#10e58f' : st.border }}
                    >
                      <span>{st.shape}</span>
                      <span>{st.label}</span>
                      {revealed && isCorrect && <span>✓</span>}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="border border-white/25 bg-[#040710]/90 px-2 py-0.5 font-pixel text-[10px] text-white">
                        {count} HERO ({pct}%)
                      </span>
                    </div>
                  </div>

                  {/* Bottom Option Text + Live Kahoot Meter Bar */}
                  <div className="relative z-10 -mx-3 -mb-3 space-y-1 bg-gradient-to-t from-black/85 via-black/55 to-transparent px-3 pb-3 pt-5">
                    <div className="line-clamp-2 bg-black/45 px-2 py-0.5 font-display text-sm font-extrabold text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] sm:text-base xl:text-lg">
                      {opt}
                    </div>
                    <div className="h-1.5 w-full overflow-hidden bg-black/70">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: revealed && isCorrect ? '#10e58f' : st.border,
                        }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Center Tension Emblem: Shows Unpicked Heroes count */}
          <div className="pointer-events-none absolute left-1/2 top-1/2 z-[12] -translate-x-1/2 -translate-y-1/2">
            <div
              className={`border-2 px-3 py-1 text-center font-pixel text-[9px] shadow-[0_0_20px_rgba(0,0,0,0.9)] ${
                state.quiz.runtime.status === 'REVEALED'
                  ? 'border-[#10e58f] bg-[#041d14]/95 text-[#10e58f]'
                  : isQuizUrgent
                  ? 'animate-urgent-pulse border-[#ff2e74] bg-[#2a0718]/95 text-[#ffd166]'
                  : 'border-[#ffd166] bg-[#040710]/95 text-[#ffd166]'
              }`}
            >
              {state.quiz.runtime.status === 'REVEALED'
                ? '✨ ĐÃ CÔNG BỐ ĐÁP ÁN!'
                : state.quiz.runtime.status === 'OPEN'
                ? unpickedQuizCount > 0
                  ? `⚡ CÒN ${unpickedQuizCount} HERO CHƯA VÀO Ô!`
                  : '🔥 CẢ PHÒNG ĐÃ VÀO Ô!'
                : 'CHẠY Ô ĐÁP ÁN'}
            </div>
          </div>
        </>
      )}

      {/* ================================================= */}
      {/* SCENE 3: R3 TERRITORY — 112-TILE SNOW BATTLEFIELD */}
      {/* ================================================= */}
      {isTerritory && (
        <>
          <div
            className="pointer-events-none absolute inset-0 grid gap-[3px] p-2"
            style={{
              gridTemplateColumns: `repeat(${state.territory.cols}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${state.territory.rows}, minmax(0, 1fr))`,
            }}
          >
            {state.territory.runtime.grid.map((tile) => {
              const isCov = tile.ownerFaction === 'covenant';
              const isMoon = tile.ownerFaction === 'moonlight';
              const fresh = tile.lastPaintedAt && now - tile.lastPaintedAt < 900;
              return (
                <div
                  key={tile.index}
                  className={`relative flex items-center justify-center border transition-colors duration-200 ${
                    isCov
                      ? 'border-[#ff99bc] bg-[#ff2e74]/75 shadow-[inset_0_0_10px_rgba(255,46,116,0.45)]'
                      : isMoon
                      ? 'border-[#a5f3fc] bg-[#00e5ff]/70 shadow-[inset_0_0_10px_rgba(0,229,255,0.45)]'
                      : 'border-white/15 bg-[#040710]/55'
                  } ${fresh ? 'animate-tile-flash z-10 ring-2 ring-white brightness-125' : ''}`}
                >
                  {tile.special === 'FORTRESS' && <E7Icon id="legend" size={24} className="drop-shadow" />}
                  {tile.special === 'SHRINE' && <E7Icon id="skystone" size={18} className="opacity-95" />}
                  {tile.special === 'PINE' && <E7Icon id="mystic" size={16} className="opacity-90" />}
                </div>
              );
            })}
          </div>

          {isTerritoryFrenzy && (
            <div className="pointer-events-none absolute left-1/2 top-2.5 z-30 -translate-x-1/2 animate-bounce border-2 border-[#ffd166] bg-[#ff2e74] px-3 py-1 font-pixel text-[11px] text-white shadow-[0_0_20px_rgba(255,46,116,0.85)]">
              🔥 20S CUỐI FRENZY: +1 Ô BONUS MỖI CÂU ĐÚNG!
            </div>
          )}
        </>
      )}

      {/* Glowing Partner Tether Lines */}
      <svg className="pointer-events-none absolute inset-0 z-[8] h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        {tethers.map((t) => (
          <line
            key={t.id}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={t.color}
            strokeWidth={isTerritory ? '0.35' : '0.52'}
            strokeDasharray="1.6 1"
            opacity={isTerritory ? '0.5' : '0.78'}
          />
        ))}
      </svg>

      {/* Living Animated Chibi Characters */}
      {arenaPlayers.map((pl) => {
        const pair = pl.pairId ? state.pairs.find((x) => x.id === pl.pairId) : null;
        const isSelf = pl.id === selfPlayerId;
        const pairColor = pair?.color ?? '#94a3b8';
        const displayAvatar = pair?.avatar ?? pl.avatar;
        const borderHex = isSelf
          ? '#ffffff'
          : isTerritory && pair?.faction
          ? pair.faction === 'covenant'
            ? '#ff2e74'
            : '#00e5ff'
          : pairColor;
        const bodyHex = isTerritory && pair?.faction
          ? pair.faction === 'covenant'
            ? '#ff2e74'
            : '#00e5ff'
          : pairColor;

        const avSize = isSelf ? Math.max(baseAvatarSize + 6, 30) : baseAvatarSize;
        const track = motionRef.current[pl.id];
        const isMoving = Boolean(track && track.movingUntil > now);
        const facing = track?.facing ?? (pl.x > 50 ? 'left' : 'right');

        // Determine expressive character mood from round state!
        let mood: CharacterMood = isMoving ? 'walk' : 'idle';
        if (isQuiz && state.quiz.runtime.status === 'REVEALED' && state.quiz.question?.correctIndex !== undefined) {
          const inCorrect = pointToQuad(pl.x, pl.y) === state.quiz.question.correctIndex;
          mood = inCorrect ? 'cheer' : 'dizzy';
        } else if (isQuizUrgent && !state.quiz.runtime.submittedPlayerIds.includes(pl.id)) {
          mood = 'panic';
        } else if (state.round === 'FINISHED') {
          mood = 'cheer';
        }

        const renderY = isQuiz ? mapQuizRenderY(pl.y) : pl.y;

        return (
          <div
            key={pl.id}
            style={{
              left: `${pl.x}%`,
              top: `${renderY}%`,
              transform: 'translate3d(-50%, -62%, 0)',
              position: 'absolute',
              transition: 'left 340ms cubic-bezier(0.23, 1, 0.32, 1), top 340ms cubic-bezier(0.23, 1, 0.32, 1)',
              zIndex: isSelf ? 28 : Math.round(12 + renderY * 0.14),
            }}
            className="pointer-events-none"
          >
            <HeroCharacter
              avatar={displayAvatar}
              name={pl.name}
              bodyColor={bodyHex}
              borderColor={borderHex}
              size={avSize}
              mood={mood}
              facing={facing}
              slot={pl.slot}
              factionIcon={isTerritory && pair?.faction ? (pair.faction === 'covenant' ? 'bm' : 'galaxy') : null}
              isSelf={isSelf}
              isLeader={Boolean(pair && pair.id === leaderPairId)}
              hat={isTerritory ? 'none' : 'santa'}
              emoteText={pl.emote?.text ?? null}
              compactTag={compactTags}
              showBody={!(isTerritory && playerCount >= 26)}
            />
          </div>
        );
      })}

      {/* Floating Spectator Cheer Particles */}
      {state.cheers.map((ch) => (
        <div
          key={ch.id}
          style={{ left: `${ch.x}%`, top: `${ch.y}%`, color: ch.color, borderColor: ch.color }}
          className="animate-cheer-rise pointer-events-none absolute z-30 border-2 bg-[#040710]/92 px-3 py-1 font-pixel text-[11px] font-bold shadow-lg"
        >
          {ch.text}
        </div>
      ))}

      {/* Festive Confetti & Fireworks Burst */}
      {confettiBurst > 0 && (
        <div key={confettiBurst} className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
          {Array.from({ length: 30 }, (_, i) => (
            <span
              key={i}
              style={{
                left: `${3 + i * 3.1}%`,
                top: 0,
                backgroundColor: ['#ffd166', '#00e5ff', '#ff2e74', '#10e58f', '#c084fc'][i % 5],
                ['--drift-x' as string]: `${((i % 7) - 3) * 30}px`,
                animationDelay: `${(i % 7) * 50}ms`,
              }}
              className="animate-confetti absolute h-2.5 w-2.5"
            />
          ))}
        </div>
      )}

      {/* Room Occupancy Pill */}
      <div className="pointer-events-none absolute right-2.5 top-2.5 z-20 flex items-center gap-2 border border-white/20 bg-[#040710]/85 px-2.5 py-1 text-[10px] font-bold uppercase text-slate-200">
        <span>{connectedPlayers.length} HERO</span>
        <span>•</span>
        <span className="text-[#ffd166]">{state.pairs.length} CẶP</span>
      </div>

      {/* Tactile Pixel Click-to-Move Ping */}
      {clickPing && (
        <div
          key={clickPing.id}
          style={{ left: `${clickPing.x}%`, top: `${clickPing.y}%` }}
          className="animate-burst-pop pointer-events-none absolute z-30 -ml-3 -mt-3 h-6 w-6 border-2 border-[#00e5ff] bg-[#00e5ff]/20"
        />
      )}

      {/* Interactive control hint */}
      {controllable && (
        <div className="pointer-events-none absolute bottom-2 left-2 z-30 border border-[#00e5ff]/70 bg-[#040710]/90 px-2.5 py-1 text-[10px] font-bold uppercase text-[#00e5ff]">
          CLICK / CHẠM HOẶC WASD ĐỂ CHẠY NHÂN VẬT
        </div>
      )}
    </div>
  );
}
