import { useEffect, useMemo, useRef, useState } from 'react';
import type { ClientGameState } from '../../../shared/types';
import { useCountdownDetailed } from '../lib/useCountdown';
import { HeroCharacter, type CharacterMood } from './HeroCharacter';
import { soundFX } from '../lib/sound';

interface SurvivalCircleStageProps {
  state: ClientGameState;
  compact?: boolean;
  selfPairId?: string | null;
}

type BannerKind = 'REVEAL' | 'ELIM' | 'VICTORY' | 'STREAK';

interface TopBanner {
  id: string;
  kind: BannerKind;
  text: string;
}

export function SurvivalCircleStage({
  state,
  compact = false,
  selfPairId = null,
}: SurvivalCircleStageProps) {
  const sc = state.survivalCircle;
  const rt = sc.runtime;
  const topic = sc.topics[rt.topicIndex] ?? sc.topics[0];
  const isTopicRevealed = rt.phase !== 'IDLE';

  const { remainingMs, remainingSec, progress } = useCountdownDetailed(
    rt.phase === 'RUNNING' ? rt.turnEndsAt : null,
    rt.turnStartedAt,
    rt.turnDurationSec,
    state.serverTime
  );

  const displaySec =
    rt.phase === 'RUNNING'
      ? remainingSec
      : rt.phase === 'PAUSED' && rt.remainingMsOnPause != null
      ? Math.ceil(rt.remainingMsOnPause / 1000)
      : rt.turnDurationSec;

  const isDangerTime = rt.phase === 'RUNNING' && remainingMs > 0 && remainingMs < 5000;

  const pairMap = useMemo(() => {
    const map = new Map<string, (typeof state.pairs)[number]>();
    for (const p of state.pairs) map.set(p.id, p);
    return map;
  }, [state.pairs]);

  const orderedPairIds = useMemo(
    () => (rt.circlePairIds.length > 0 ? rt.circlePairIds : state.pairs.map((p) => p.id)),
    [rt.circlePairIds, state.pairs]
  );

  const orderedPairs = useMemo(
    () => orderedPairIds.map((id) => pairMap.get(id)).filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [orderedPairIds, pairMap]
  );

  const eliminatedSet = useMemo(() => new Set(rt.eliminatedPairIds), [rt.eliminatedPairIds]);
  const winnerSet = useMemo(() => new Set(rt.winnerPairIds), [rt.winnerPairIds]);
  const activePair = rt.currentTurnPairId ? pairMap.get(rt.currentTurnPairId) ?? null : null;

  // Count correct answers (streak) per team in the current topic
  const streakByPair = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const entry of rt.calledItems) {
      counts[entry.pairId] = (counts[entry.pairId] ?? 0) + 1;
    }
    return counts;
  }, [rt.calledItems]);

  // =========================================================================
  // Clean Micro-Effects: Fire Streak Flash, Correct Pulse, Elim Shake & SFX
  // =========================================================================
  const [topBanner, setTopBanner] = useState<TopBanner | null>(null);
  const [arenaShake, setArenaShake] = useState(false);
  const [fireBurstPairId, setFireBurstPairId] = useState<string | null>(null);
  const [correctFlashPairId, setCorrectFlashPairId] = useState<string | null>(null);
  const [elimBurstPairId, setElimBurstPairId] = useState<string | null>(null);

  const timersRef = useRef<number[]>([]);
  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  };
  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const showTopBanner = (kind: BannerKind, text: string, durationMs = 2200) => {
    const id = `${kind}_${Date.now()}`;
    setTopBanner({ id, kind, text });
    schedule(() => {
      setTopBanner((cur) => (cur?.id === id ? null : cur));
    }, durationMs);
  };

  // 1. Phase transition SFX (Topic Reveal / Victory)
  const prevPhaseRef = useRef(rt.phase);
  useEffect(() => {
    const prev = prevPhaseRef.current;
    prevPhaseRef.current = rt.phase;

    if (prev === 'IDLE' && rt.phase === 'RUNNING') {
      if (!compact) {
        soundFX.roundStart();
      }
      showTopBanner('REVEAL', `⚡ CHỦ ĐỀ #${topic?.index ?? 1}: ${topic?.title ?? ''}`, 2600);
    } else if (prev !== 'FINISHED' && rt.phase === 'FINISHED') {
      if (!compact) {
        soundFX.roundVictoryFanfare();
        schedule(() => soundFX.fireworkPop(), 320);
      }
      showTopBanner('VICTORY', rt.summaryText ?? '🏆 KẾT THÚC CHỦ ĐỀ!', 3500);
    }
  }, [rt.phase, topic?.index, topic?.title, rt.summaryText, compact]);

  // 2. Elimination SFX + Shake + Localized Red Spark Burst on eliminated team
  const prevElimCountRef = useRef(rt.eliminatedPairIds.length);
  useEffect(() => {
    const prev = prevElimCountRef.current;
    const cur = rt.eliminatedPairIds.length;
    prevElimCountRef.current = cur;
    if (cur > prev) {
      const newlyElimId = rt.eliminatedPairIds[cur - 1];
      const elimPair = pairMap.get(newlyElimId);
      if (!compact) {
        soundFX.boom();
        soundFX.shatter();
      }
      setArenaShake(false);
      requestAnimationFrame(() => {
        setArenaShake(true);
        schedule(() => setArenaShake(false), 480);
      });
      setElimBurstPairId(newlyElimId);
      schedule(() => setElimBurstPairId((c) => (c === newlyElimId ? null : c)), 1400);
      showTopBanner('ELIM', `💀 ${elimPair?.name ?? 'ĐỘI'} BỊ LOẠI!`, 2200);
    }
  }, [rt.eliminatedPairIds, pairMap, compact]);

  // 3. Answer Attempt SFX + Green Flash + Fire Streak Burst!
  const lastAttemptAtRef = useRef<number>(rt.lastAttempt?.at ?? 0);
  useEffect(() => {
    const att = rt.lastAttempt;
    if (!att || att.at === lastAttemptAtRef.current) return;
    lastAttemptAtRef.current = att.at;

    if (att.status === 'ACCEPTED' || att.status === 'OVERRIDE') {
      const pairStreak = streakByPair[att.pairId] ?? 1;
      setCorrectFlashPairId(att.pairId);
      schedule(() => setCorrectFlashPairId((c) => (c === att.pairId ? null : c)), 1100);

      if (pairStreak >= 2) {
        setFireBurstPairId(att.pairId);
        schedule(() => setFireBurstPairId((c) => (c === att.pairId ? null : c)), 1700);
        if (!compact) {
          if (pairStreak >= 3) soundFX.soulburn();
          else soundFX.dualAttack();
        }
        if (pairStreak >= 3) {
          showTopBanner('STREAK', `🔥 ${att.pairName} ON FIRE! STREAK ×${pairStreak}`, 1800);
        }
      } else if (!compact) {
        soundFX.correct();
        soundFX.bombPass();
      }
    } else if (att.status === 'DUPLICATE') {
      if (!compact) {
        soundFX.failER();
      }
    } else if (att.status === 'INVALID') {
      if (!compact) {
        soundFX.r8Wrong();
      }
    }
  }, [rt.lastAttempt, streakByPair, compact]);

  // 4. Urgent < 5s Countdown Tick & Heartbeat SFX
  const lastUrgentSecRef = useRef<number>(99);
  useEffect(() => {
    if (rt.phase !== 'RUNNING') {
      lastUrgentSecRef.current = 99;
      return;
    }
    if (remainingSec > 0 && remainingSec <= 5 && remainingSec !== lastUrgentSecRef.current) {
      lastUrgentSecRef.current = remainingSec;
      if (!compact) {
        soundFX.tick(true);
        if (remainingSec <= 3) soundFX.heartbeat();
      }
    } else if (remainingSec > 5) {
      lastUrgentSecRef.current = 99;
    }
  }, [rt.phase, remainingSec, compact]);

  // Wide, clean circular geometry so avatars NEVER overlap the compact center timer
  const pairPositions = useMemo(() => {
    const map: Record<string, { x: number; y: number; facing: 'left' | 'right' }> = {};
    const n = orderedPairs.length;
    if (n === 0) return map;

    if (n <= 8) {
      orderedPairs.forEach((p, i) => {
        const angle = (i / n) * Math.PI * 2 - Math.PI / 2;
        const x = 50 + Math.cos(angle) * 40;
        const y = 51 + Math.sin(angle) * 35;
        map[p.id] = { x, y, facing: x > 50 ? 'left' : 'right' };
      });
      return map;
    }

    const sideCount = n >= 14 ? 2 : 1;
    const rem = Math.max(2, n - sideCount * 2);
    const topCount = Math.ceil(rem / 2);
    const bottomCount = rem - topCount;
    const coords: { x: number; y: number; facing: 'left' | 'right' }[] = [];

    for (let i = 0; i < topCount; i++) {
      const t = topCount === 1 ? 0.5 : i / (topCount - 1);
      const x = 10 + t * 80;
      coords.push({ x, y: 18, facing: x > 50 ? 'left' : 'right' });
    }
    for (let i = 0; i < sideCount; i++) {
      const t = (i + 1) / (sideCount + 1);
      coords.push({ x: 91, y: 24 + t * 54, facing: 'left' });
    }
    for (let i = 0; i < bottomCount; i++) {
      const t = bottomCount === 1 ? 0.5 : i / (bottomCount - 1);
      const x = 90 - t * 80;
      coords.push({ x, y: 83, facing: x > 50 ? 'left' : 'right' });
    }
    for (let i = 0; i < sideCount; i++) {
      const t = (i + 1) / (sideCount + 1);
      coords.push({ x: 9, y: 78 - t * 54, facing: 'right' });
    }

    orderedPairs.forEach((p, i) => {
      map[p.id] = coords[i % coords.length];
    });
    return map;
  }, [orderedPairs]);

  const chibiSize = compact
    ? orderedPairs.length >= 10
      ? 26
      : 30
    : orderedPairs.length >= 12
    ? 30
    : orderedPairs.length >= 8
    ? 36
    : 42;

  const activePos = rt.currentTurnPairId ? pairPositions[rt.currentTurnPairId] ?? null : null;
  const lastCalledEntry = rt.calledItems.length > 0 ? rt.calledItems[rt.calledItems.length - 1] : null;
  const lastCallerPos = lastCalledEntry ? pairPositions[lastCalledEntry.pairId] ?? null : null;

  const calledNewestFirst = useMemo(
    () => [...rt.calledItems].reverse(),
    [rt.calledItems]
  );

  return (
    <div className="relative space-y-2.5">
      {/* Red flashing screen border when active turn timer < 5s */}
      {isDangerTime && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-50 border-[8px] border-[#ff2e74] animate-pulse"
          style={{ boxShadow: 'inset 0 0 44px rgba(255, 46, 116, 0.75)' }}
        />
      )}

      {/* 1. CLEAN TOPIC HEADER (Hidden until MC starts the round) */}
      <div className={`${isTopicRevealed ? 'arcade-panel-cyan' : 'arcade-panel-gold'} ${compact ? 'px-3.5 py-2.5' : 'px-4 py-3'}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="border-2 border-[#00e5ff] bg-[#00e5ff]/15 px-2 py-0.5 font-pixel text-[10px] uppercase text-[#00e5ff]">
            CHỦ ĐỀ {topic ? `${topic.index}/${sc.topics.length}` : '1/7'}
          </span>
          <div className="flex items-center gap-2 font-pixel text-[10px] uppercase">
            <span className="text-[#10e58f]">SỐNG: {rt.alivePairIds.length}/{orderedPairs.length}</span>
            {!compact && isTopicRevealed && (
              <span className="text-[#ffd166]">• ĐÃ GỌI: {rt.calledItems.length}/{topic?.totalItems ?? 0}</span>
            )}
          </div>
        </div>

        {isTopicRevealed ? (
          <div className="mt-1.5">
            <h2
              className={`pixel-glitch-title font-display font-black uppercase leading-tight text-white ${
                compact ? 'text-lg sm:text-2xl' : 'text-2xl sm:text-3xl'
              }`}
            >
              {topic?.title ?? 'Vòng Tròn Sinh Tồn'}
            </h2>
            <p className="mt-0.5 text-xs font-semibold text-[#bae6fd] sm:text-sm">
              Gõ tên tướng đúng chủ đề • {topic?.rule ?? `Hết ${rt.turnDurationSec} giây bị loại!`}
            </p>
          </div>
        ) : (
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
            <h2 className="pixel-glitch-sm font-display text-lg font-black uppercase text-[#ffd166] sm:text-2xl">
              🔒 CHỦ ĐỀ #{topic?.index ?? 1} — BÍ MẬT
            </h2>
            <span className="font-pixel text-[10px] uppercase text-slate-300">
              CHỦ ĐỀ SẼ LỘ DIỆN KHI MC BẮT ĐẦU
            </span>
          </div>
        )}
      </div>

      {/* 2. CLEAN, ZERO-OVERLAP CIRCULAR AVATAR ARENA */}
      <div
        className={`relative w-full overflow-hidden border-2 bg-[#060b18] select-none ${
          compact ? 'h-[360px] sm:h-[400px]' : 'h-[clamp(420px,56vh,540px)]'
        } ${
          arenaShake
            ? 'animate-arena-shake border-[#ff2e74]'
            : isDangerTime
            ? 'border-[#ff2e74]'
            : rt.phase === 'FINISHED'
            ? 'border-[#ffd166]'
            : 'border-[#00e5ff]'
        }`}
        style={{ boxShadow: '0 4px 0 #040710' }}
      >
        {/* Clean dark winter radial floor */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: isDangerTime
              ? 'radial-gradient(circle at 50% 51%, rgba(255,46,116,0.25) 0%, #140612 52%, #050914 100%)'
              : rt.phase === 'FINISHED'
              ? 'radial-gradient(circle at 50% 51%, rgba(255,209,102,0.2) 0%, #121006 52%, #050914 100%)'
              : 'radial-gradient(circle at 50% 51%, #102240 0%, #081224 55%, #050914 100%)',
          }}
        />
        <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-15" />

        {/* Subtle Top Event Ribbon (Never covers center timer or avatars!) */}
        {topBanner && (
          <div className="pointer-events-none absolute inset-x-0 top-2.5 z-[30] flex justify-center px-3">
            <div
              className={`border-2 px-3 py-1 font-pixel text-[10px] uppercase shadow-[0_3px_0_#040710] ${
                topBanner.kind === 'ELIM'
                  ? 'border-[#ff2e74] bg-[#2a0716] text-[#ff8fb4]'
                  : topBanner.kind === 'STREAK'
                  ? 'border-[#fb923c] bg-[#291204] text-[#ffd166]'
                  : topBanner.kind === 'VICTORY'
                  ? 'border-[#ffd166] bg-[#241a05] text-[#ffd166]'
                  : 'border-[#00e5ff] bg-[#06182c] text-[#00e5ff]'
              }`}
            >
              {topBanner.text}
            </div>
          </div>
        )}

        {/* Minimal SVG Circle Track + Spotlight Laser */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          {/* Dotted ring connecting teams */}
          {orderedPairs.length > 1 && (
            <polygon
              points={orderedPairs
                .map((p) => {
                  const pos = pairPositions[p.id];
                  return pos ? `${pos.x},${pos.y}` : '';
                })
                .filter(Boolean)
                .join(' ')}
              fill="none"
              stroke={isDangerTime ? '#ff2e74' : '#223863'}
              strokeWidth="0.6"
              strokeDasharray="2.2 1.6"
              opacity="0.85"
            />
          )}

          {/* Subtle green pass line from last caller -> active team */}
          {rt.phase === 'RUNNING' && lastCallerPos && activePos && lastCalledEntry?.pairId !== rt.currentTurnPairId && (
            <line
              x1={lastCallerPos.x}
              y1={lastCallerPos.y}
              x2={activePos.x}
              y2={activePos.y}
              stroke="#10e58f"
              strokeWidth="0.7"
              strokeDasharray="2 1.4"
              opacity="0.55"
            />
          )}

          {/* Clean spotlight beam from center -> active team */}
          {activePos && (rt.phase === 'RUNNING' || rt.phase === 'PAUSED') && (
            <line
              x1="50"
              y1="51"
              x2={activePos.x}
              y2={activePos.y}
              stroke={isDangerTime ? '#ff2e74' : '#00e5ff'}
              strokeWidth="1"
              strokeDasharray="2.2 1.1"
              opacity="0.9"
            />
          )}
        </svg>

        {/* Compact Center Timer Medallion (Strictly sized to never collide with avatars) */}
        <div className="pointer-events-none absolute left-1/2 top-[51%] z-[12] w-[154px] -translate-x-1/2 -translate-y-1/2 text-center sm:w-[186px]">
          <div
            className={`border-2 bg-[#060d1c]/95 px-2.5 py-2 shadow-[0_4px_0_#040710] ${
              isDangerTime
                ? 'border-[#ff2e74]'
                : rt.phase === 'FINISHED' || rt.phase === 'PAUSED'
                ? 'border-[#ffd166]'
                : 'border-[#00e5ff]'
            }`}
          >
            {rt.phase === 'FINISHED' ? (
              <div className="py-1">
                <div className="font-pixel text-[9px] uppercase text-[#ffd166]">🏆 VÔ ĐỊCH</div>
                <div className="mt-1 truncate font-display text-sm font-black uppercase text-white">
                  {rt.winnerPairIds.length > 0
                    ? rt.winnerPairIds.map((id) => pairMap.get(id)?.name ?? id).join(', ')
                    : 'Hết chủ đề'}
                </div>
                <div className="mt-0.5 font-pixel text-[9px] text-[#10e58f]">+{rt.rewardPoints} SS</div>
              </div>
            ) : (
              <>
                <div
                  className={`font-pixel text-2xl font-black leading-none sm:text-3xl ${
                    isDangerTime
                      ? 'animate-pulse text-[#ff2e74]'
                      : rt.phase === 'PAUSED'
                      ? 'text-[#ffd166]'
                      : 'text-[#00e5ff]'
                  }`}
                >
                  {String(displaySec).padStart(2, '0')}s
                </div>
                <div className="mt-1 truncate font-display text-xs font-extrabold uppercase text-white">
                  {activePair ? activePair.name : 'Sẵn sàng'}
                </div>
                <div className="mt-1.5 h-2 w-full border border-[#223863] bg-[#040710]">
                  <div
                    className={`h-full transition-all duration-100 ${
                      isDangerTime
                        ? 'bg-[#ff2e74]'
                        : rt.phase === 'PAUSED'
                        ? 'bg-[#ffd166]'
                        : 'bg-[#00e5ff]'
                    }`}
                    style={{
                      width: `${
                        rt.phase === 'RUNNING'
                          ? Math.round(progress * 100)
                          : rt.phase === 'PAUSED' && rt.remainingMsOnPause != null
                          ? Math.round((rt.remainingMsOnPause / (rt.turnDurationSec * 1000)) * 100)
                          : 100
                      }%`,
                    }}
                  />
                </div>
              </>
            )}
          </div>
        </div>

        {/* All Teams' Chibi Avatars Around the Circle */}
        {orderedPairs.map((p, idx) => {
          const pos = pairPositions[p.id];
          if (!pos) return null;
          const isTurn =
            rt.currentTurnPairId === p.id &&
            (rt.phase === 'RUNNING' || rt.phase === 'PAUSED');
          const isEliminated = eliminatedSet.has(p.id);
          const isWinner = winnerSet.has(p.id);
          const isSelfPair = selfPairId === p.id;
          const streak = streakByPair[p.id] ?? 0;
          const isFireBursting = fireBurstPairId === p.id;
          const isCorrectFlashing = correctFlashPairId === p.id;
          const isElimBursting = elimBurstPairId === p.id;

          let mood: CharacterMood = 'idle';
          if (isEliminated) mood = 'dizzy';
          else if (isWinner || isFireBursting) mood = 'cheer';
          else if (isTurn && isDangerTime) mood = 'panic';
          else if (isTurn) mood = 'cheer';

          const tag = isWinner
            ? `🏆 +${rt.rewardPoints}`
            : isEliminated
            ? '💀 LOẠI'
            : isFireBursting
            ? `🔥×${streak}`
            : isTurn
            ? isDangerTime
              ? '🔥 GẤP!'
              : '⚡ LƯỢT'
            : streak >= 2
            ? `🔥×${streak}`
            : undefined;

          return (
            <div
              key={p.id}
              style={{
                left: `${pos.x}%`,
                top: `${pos.y}%`,
                transform: 'translate3d(-50%, -50%, 0)',
                position: 'absolute',
                zIndex: isTurn || isWinner || isFireBursting ? 24 : isSelfPair ? 20 : 14,
              }}
              className={isEliminated ? 'opacity-40 grayscale' : ''}
            >
              {/* Active Turn Spotlight Ring */}
              {isTurn && (
                <div
                  className={`animate-bomb-ring pointer-events-none absolute left-1/2 top-1/2 h-14 w-14 border-2 ${
                    isDangerTime ? 'border-[#ff2e74]' : 'border-[#00e5ff]'
                  }`}
                />
              )}

              {/* Green Correct Answer Pulse Wave */}
              {isCorrectFlashing && (
                <div className="animate-bomb-ring pointer-events-none absolute left-1/2 top-1/2 h-16 w-16 border-2 border-[#10e58f]" />
              )}

              {/* 🔥 FIRE STREAK BURST (Flames + Pixel Embers when team hits 2+ streak!) */}
              {isFireBursting && (
                <>
                  <div
                    className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 animate-pulse"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(255,140,0,0.8) 0%, rgba(255,46,116,0.45) 45%, transparent 72%)',
                    }}
                  />
                  {Array.from({ length: 10 }, (_, k) => {
                    const angle = (k / 10) * Math.PI * 2;
                    const dist = 34 + (k % 2) * 16;
                    const sx = `${Math.round(Math.cos(angle) * dist)}px`;
                    const sy = `${Math.round(Math.sin(angle) * dist - 14)}px`;
                    const col = k % 3 === 0 ? '#ffd166' : k % 2 === 0 ? '#fb923c' : '#ff2e74';
                    return (
                      <span
                        key={k}
                        style={{
                          backgroundColor: col,
                          ['--sx' as string]: sx,
                          ['--sy' as string]: sy,
                          animationDelay: `${(k % 3) * 35}ms`,
                        }}
                        className="animate-bomb-spark pointer-events-none absolute left-1/2 top-1/2 h-2 w-2 border border-[#040710]"
                      />
                    );
                  })}
                </>
              )}

              {/* 💀 ELIMINATION SPARK BURST */}
              {isElimBursting &&
                Array.from({ length: 10 }, (_, k) => {
                  const angle = (k / 10) * Math.PI * 2;
                  const dist = 38 + (k % 2) * 18;
                  return (
                    <span
                      key={k}
                      style={{
                        backgroundColor: k % 2 === 0 ? '#ff2e74' : '#ffd166',
                        ['--sx' as string]: `${Math.round(Math.cos(angle) * dist)}px`,
                        ['--sy' as string]: `${Math.round(Math.sin(angle) * dist)}px`,
                      }}
                      className="animate-bomb-spark pointer-events-none absolute left-1/2 top-1/2 h-2 w-2 border border-[#040710]"
                    />
                  );
                })}

              {/* Persistent subtle warm ember halo for teams on 3+ streak */}
              {!isEliminated && !isFireBursting && streak >= 3 && (
                <div
                  className="pointer-events-none absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 opacity-55"
                  style={{
                    background: 'radial-gradient(circle, rgba(251,146,60,0.65) 0%, transparent 70%)',
                  }}
                />
              )}

              {/* Winner Golden Halo */}
              {isWinner && (
                <div
                  className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 animate-pulse opacity-85"
                  style={{
                    background: 'radial-gradient(circle, rgba(255,209,102,0.75) 0%, transparent 72%)',
                  }}
                />
              )}

              <HeroCharacter
                avatar={p.avatar}
                name={`#${idx + 1} ${p.name}`}
                bodyColor={
                  isWinner
                    ? '#ffd166'
                    : isFireBursting
                    ? '#fb923c'
                    : isTurn
                    ? isDangerTime
                      ? '#ff2e74'
                      : '#00e5ff'
                    : isEliminated
                    ? '#475569'
                    : p.color
                }
                borderColor={
                  isWinner
                    ? '#ffd166'
                    : isFireBursting
                    ? '#ffd166'
                    : isTurn
                    ? isDangerTime
                      ? '#ff2e74'
                      : '#00e5ff'
                    : isSelfPair
                    ? '#ffffff'
                    : p.color
                }
                size={isTurn || isWinner ? chibiSize + 4 : chibiSize}
                mood={mood}
                facing={pos.facing}
                isSelf={isSelfPair}
                hat={orderedPairs.length >= 10 ? 'none' : 'santa'}
                statusTag={tag}
              />

              {/* Strikethrough slash on eliminated teams */}
              {isEliminated && (
                <div className="pointer-events-none absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-[#ff2e74]" />
              )}
            </div>
          );
        })}

        {orderedPairs.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center font-pixel text-xs uppercase text-slate-400">
            CHƯA CÓ ĐỘI NÀO TRONG PHÒNG
          </div>
        )}
      </div>

      {/* 3. SINGLE-LINE LIVE FEEDBAR OUTSIDE THE RING (Zero overlap with avatars!) */}
      {isTopicRevealed && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 border-2 px-3.5 py-2 shadow-[0_3px_0_#040710] ${
            rt.lastAttempt
              ? rt.lastAttempt.status === 'ACCEPTED' || rt.lastAttempt.status === 'OVERRIDE'
                ? 'border-[#10e58f] bg-[#041d14]'
                : rt.lastAttempt.status === 'DUPLICATE'
                ? 'border-[#ffd166] bg-[#241a05]'
                : 'border-[#ff2e74] bg-[#2a0716]'
              : 'border-[#223863] bg-[#0a1224]'
          }`}
        >
          {rt.lastAttempt ? (
            <>
              <div className="flex min-w-0 items-center gap-2">
                <span className="font-pixel text-[10px] uppercase text-slate-300">
                  {rt.lastAttempt.pairName}:
                </span>
                <span className="truncate font-display text-sm font-black uppercase text-white sm:text-base">
                  {rt.lastAttempt.canonicalName ?? rt.lastAttempt.rawInput}
                </span>
              </div>
              <span
                className={`shrink-0 font-pixel text-[10px] uppercase ${
                  rt.lastAttempt.status === 'ACCEPTED' || rt.lastAttempt.status === 'OVERRIDE'
                    ? 'text-[#10e58f]'
                    : rt.lastAttempt.status === 'DUPLICATE'
                    ? 'text-[#ffd166]'
                    : 'text-[#ff8fb4]'
                }`}
              >
                {rt.lastAttempt.status === 'ACCEPTED'
                  ? '✓ CHÍNH XÁC'
                  : rt.lastAttempt.status === 'OVERRIDE'
                  ? '✓ HOST DUYỆT'
                  : rt.lastAttempt.status === 'DUPLICATE'
                  ? '🔁 BỊ TRÙNG — ĐÃ CÓ ĐỘI GỌI!'
                  : '✕ KHÔNG HỢP LỆ!'}
              </span>
            </>
          ) : (
            <div className="w-full text-center font-pixel text-[10px] uppercase text-slate-400">
              {rt.liveDraft && activePair
                ? `${activePair.name} đang gõ: "${rt.liveDraft}"`
                : 'CHỜ ĐÁP ÁN ĐẦU TIÊN...'}
            </div>
          )}
        </div>
      )}

      {/* 4. CALLED ANSWERS BOARD — VISIBLE ON BOTH STAGE POV & PLAYER POV */}
      {isTopicRevealed && (
        <div className="arcade-panel p-3">
          <div className="krillion-divider mb-2">
            ĐÃ GỌI ({rt.calledItems.length} / {topic?.totalItems ?? 0})
          </div>
          {calledNewestFirst.length === 0 ? (
            <div className="border-2 border-dashed border-[#223863] bg-[#040710] py-3 text-center font-pixel text-[10px] uppercase text-slate-400">
              CÁC TƯỚNG ĐÚNG SẼ HIỆN TẠI ĐÂY
            </div>
          ) : (
            <div className={`flex flex-wrap gap-1.5 overflow-y-auto pr-1 ${compact ? 'max-h-[120px]' : 'max-h-[180px]'}`}>
              {calledNewestFirst.map((entry, idx) => {
                const isDupHighlight =
                  rt.lastAttempt?.status === 'DUPLICATE' &&
                  rt.lastAttempt.canonicalName?.toLowerCase() === entry.canonicalName.toLowerCase();
                return (
                  <div
                    key={`${entry.itemId}_${entry.at}`}
                    className={`border-2 px-2 py-1 transition-all ${
                      isDupHighlight
                        ? 'animate-pulse border-[#ffd166] bg-[#ffd166]/35 ring-2 ring-[#ffd166]'
                        : idx === 0
                        ? 'border-[#10e58f] bg-[#10e58f]/30'
                        : 'border-[#10e58f] bg-[#10e58f]/15'
                    }`}
                  >
                    <span className="font-display text-xs font-black text-white sm:text-sm">
                      {isDupHighlight ? `🔁 ${entry.canonicalName}` : entry.canonicalName}
                    </span>
                    <span
                      className={`ml-1.5 font-pixel text-[9px] uppercase ${
                        isDupHighlight ? 'text-[#ffd166]' : 'text-[#a7f3d0]'
                      }`}
                    >
                      {isDupHighlight ? `TRÙNG (${entry.pairName})` : entry.pairName}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
