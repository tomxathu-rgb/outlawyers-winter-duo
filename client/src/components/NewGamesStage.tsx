import { useEffect, useMemo, useRef, useState } from 'react';
import type { ClientGameState, GreedFeastChoice, Pair } from '../../../shared/types';
import { CountdownHUD } from './CountdownHUD';
import { E7Icon, HeroAvatar, SkystoneText, SSIcon } from './E7Assets';
import { HeroCharacter, type CharacterMood } from './HeroCharacter';
import { soundFX } from '../lib/sound';

/* ============================================================================
 * R5: BOM QUÀ GIÁNG SINH — VOLATILE GIFT FACTORY ARENA (5 WAVES + SURPRISE EVENTS!)
 * ============================================================================ */
export function BombPassStage({
  state,
  compact = false,
  selfPairId = null,
  canSelectTarget = false,
  onSelectTarget,
}: {
  state: ClientGameState;
  compact?: boolean;
  selfPairId?: string | null;
  canSelectTarget?: boolean;
  onSelectTarget?: (pairId: string) => void;
}) {
  const bp = state.bombPass;
  const rt = bp.runtime;
  const bombs = rt.bombs ?? [];
  const activeBombs = bombs.filter((b) => b.kind === 'BOMB');
  const goldenBomb = bombs.find((b) => b.kind === 'GOLDEN') ?? null;
  const bombHolderIds = new Set(activeBombs.map((b) => b.holderPairId));
  const explodedSet = new Set(rt.explodedPairIds ?? (rt.explodedPairId ? [rt.explodedPairId] : []));
  const lastEvent = rt.history[0] ?? null;
  const activeEv = rt.activeEvent;

  const offsetRef = useRef<number>(state.serverTime - Date.now());
  offsetRef.current = state.serverTime - Date.now();
  const [localNow, setLocalNow] = useState<number>(() => state.serverTime);
  useEffect(() => {
    if (rt.phase !== 'ACTIVE') return;
    setLocalNow(Date.now() + offsetRef.current);
    const id = window.setInterval(() => setLocalNow(Date.now() + offsetRef.current), 250);
    return () => window.clearInterval(id);
  }, [rt.phase]);

  const remainingMs = rt.phase === 'ACTIVE' && rt.endsAt ? Math.max(0, rt.endsAt - localNow) : 99999;
  const isCritical = rt.phase === 'ACTIVE' && remainingMs <= 10000;

  // Prominent mid-arena Event Alert Splash whenever a new wave/event begins!
  const [eventAlertKey, setEventAlertKey] = useState<string | null>(null);
  const lastAlertWaveRef = useRef<string>('');
  useEffect(() => {
    if (rt.phase !== 'ACTIVE' || !activeEv) return;
    const key = `${rt.currentWave}-${activeEv.type}-${rt.startedAt ?? 0}`;
    if (key === lastAlertWaveRef.current) return;
    lastAlertWaveRef.current = key;
    setEventAlertKey(key);
    if (!compact) {
      if (rt.currentWave > 1) soundFX.bombEvent();
      else soundFX.roundStart();
    }
    const timer = window.setTimeout(() => {
      setEventAlertKey((cur) => (cur === key ? null : cur));
    }, 3400);
    return () => window.clearTimeout(timer);
  }, [rt.phase, rt.currentWave, rt.startedAt, activeEv?.type, compact]);

  // Trigger punchy explosion SFX immediately on phase transition -> EXPLODED
  const prevPhaseRef = useRef(rt.phase);
  useEffect(() => {
    if (prevPhaseRef.current !== 'EXPLODED' && rt.phase === 'EXPLODED') {
      soundFX.boom();
    }
    prevPhaseRef.current = rt.phase;
  }, [rt.phase]);

  // Arrange all pairs along a clean 4-edge Stadium Perimeter
  const pairPositions = useMemo(() => {
    const map: Record<string, { x: number; y: number; facing: 'left' | 'right' }> = {};
    const list = state.pairs;
    const n = list.length;
    if (n === 0) return map;

    if (n <= 8) {
      list.forEach((p, i) => {
        const angle = (i / n) * Math.PI * 2 - Math.PI / 2;
        const x = 50 + Math.cos(angle) * 38;
        const y = 52 + Math.sin(angle) * 33;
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
      coords.push({ x, y: 17, facing: x > 50 ? 'left' : 'right' });
    }
    for (let i = 0; i < sideCount; i++) {
      const t = (i + 1) / (sideCount + 1);
      coords.push({ x: 91, y: 22 + t * 58, facing: 'left' });
    }
    for (let i = 0; i < bottomCount; i++) {
      const t = bottomCount === 1 ? 0.5 : i / (bottomCount - 1);
      const x = 90 - t * 80;
      coords.push({ x, y: 84, facing: x > 50 ? 'left' : 'right' });
    }
    for (let i = 0; i < sideCount; i++) {
      const t = (i + 1) / (sideCount + 1);
      coords.push({ x: 9, y: 80 - t * 58, facing: 'right' });
    }

    list.forEach((p, i) => {
      map[p.id] = coords[i % coords.length];
    });
    return map;
  }, [state.pairs]);

  const chibiSize = compact
    ? state.pairs.length >= 12
      ? 26
      : 32
    : state.pairs.length >= 12
    ? 32
    : state.pairs.length >= 8
    ? 38
    : 44;

  const waveLabel = `ĐỢT ${rt.currentWave || 1}/${rt.totalWaves || 5}`;

  return (
    <div className="space-y-2.5">
      {!compact && (
        <CountdownHUD
          endsAt={rt.endsAt}
          startedAt={rt.startedAt}
          durationSec={bp.durationSec}
          serverTime={state.serverTime}
          label={`VÒNG 5 • ${waveLabel} ${activeEv ? `• ${activeEv.title}` : '• BOM QUÀ NỔ'}`}
          idleLabel={
            rt.phase === 'EXPLODED'
              ? `💥 ${waveLabel} ĐÃ NỔ! ${(rt.currentWave ?? 0) < (rt.totalWaves ?? 5) ? 'SẴN SÀNG ĐỢT TIẾP!' : 'HOÀN THÀNH 5 ĐỢT BOM!'}`
              : 'CHỜ MC THẢ ĐỢT BOM ĐẦU TIÊN (5 ĐỢT + SỰ KIỆN BẤT NGỜ!)'
          }
          size="compact"
        />
      )}

      {/* Surprise Random Event Banner (Always-Visible High-Contrast Strip) */}
      {activeEv && (
        <div
          className={`relative overflow-hidden border-2 px-3 py-2 shadow-[0_4px_0_#040710] ${
            activeEv.type === 'BOMB_STORM_5' || activeEv.type === 'HYPER_FUSE'
              ? 'border-[#ff2e74] bg-[#2a0716]'
              : activeEv.type === 'GOLDEN_GIFT'
              ? 'border-[#ffd166] bg-[#241a05]'
              : activeEv.type === 'DOUBLE_TROUBLE'
              ? 'border-[#fb923c] bg-[#261106]'
              : 'border-[#00e5ff] bg-[#06182c]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-[#ffd166] px-2 py-0.5 font-pixel text-[9px] font-bold text-[#040710]">
                {waveLabel}
              </span>
              {activeEv.type !== 'CLASSIC' && (
                <span className="animate-pulse border border-[#ff2e74] bg-[#ff2e74] px-2 py-0.5 font-pixel text-[9px] text-white">
                  ⚡ SỰ KIỆN ĐẶC BIỆT
                </span>
              )}
              <span className="font-display text-sm font-extrabold uppercase text-white sm:text-base">
                {activeEv.title}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 font-pixel text-[9px]">
              <span className="border border-[#ff2e74] bg-[#040710] px-2 py-0.5 text-[#ff8fb4]">
                💣 {activeEv.bombCount} BOM
              </span>
              <span className="border border-[#ffd166] bg-[#040710] px-2 py-0.5 text-[#ffd166]">
                ⏱ CẦM TỐI ĐA {activeEv.maxHoldSec}S
              </span>
              {activeEv.passRewardMultiplier > 1 && (
                <span className="border border-[#10e58f] bg-[#041d14] px-2 py-0.5 text-[#10e58f]">
                  CHUYỀN ×{activeEv.passRewardMultiplier}
                </span>
              )}
              {activeEv.explodePenaltyMultiplier > 1 && (
                <span className="border border-[#ff2e74] bg-[#2a0716] px-2 py-0.5 text-[#ff8fb4]">
                  PHẠT NỔ ×{activeEv.explodePenaltyMultiplier}
                </span>
              )}
              {activeEv.hasGoldenGift && (
                <span className="border border-[#ffd166] bg-[#241a05] px-2 py-0.5 text-[#ffd166]">
                  🎁 QUÀ VÀNG +400 SS
                </span>
              )}
            </div>
          </div>
          <div className="mt-1 text-xs font-bold text-slate-200">
            <SkystoneText text={activeEv.subtitle} iconSize={13} />
          </div>
        </div>
      )}

      {/* Custom Handcrafted Neon Winter Gift-Bomb Factory Arena */}
      <div
        className={`relative w-full overflow-hidden border-2 bg-[#070b16] select-none ${
          compact ? 'h-[360px] sm:h-[420px]' : 'h-[clamp(460px,64vh,640px)]'
        } ${
          rt.phase === 'EXPLODED'
            ? 'animate-arena-shake border-[#ff2e74] shadow-[0_0_38px_rgba(255,46,116,0.7)]'
            : isCritical
            ? 'border-[#ff2e74] shadow-[0_0_34px_rgba(255,46,116,0.6)]'
            : 'border-[#ffd166] shadow-[0_0_24px_rgba(255,209,102,0.28)]'
        }`}
      >
        {/* Custom Dedicated Background: Industrial Volatile Gift Vault */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: isCritical
              ? 'radial-gradient(circle at 50% 52%, rgba(255,46,116,0.28) 0%, #170614 48%, #07040d 100%)'
              : 'radial-gradient(circle at 50% 52%, #13213c 0%, #091124 52%, #050914 100%)',
          }}
        />
        {/* Metallic Factory Steel Floor Tiles */}
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(0,229,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,229,255,0.22) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />
        {/* Top & Bottom Diagonal Hazard Caution Stripes */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-[3] h-3 opacity-85"
          style={{
            backgroundImage:
              'repeating-linear-gradient(-45deg, #ffd166 0, #ffd166 10px, #040710 10px, #040710 20px)',
          }}
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[3] h-3 opacity-85"
          style={{
            backgroundImage:
              'repeating-linear-gradient(-45deg, #ff2e74 0, #ff2e74 10px, #040710 10px, #040710 20px)',
          }}
        />
        {/* Corner Alert Beacons */}
        {rt.phase === 'ACTIVE' && (
          <>
            <div className={`pointer-events-none absolute left-3 top-5 z-[4] h-3 w-3 border border-white/40 ${isCritical ? 'animate-ping bg-[#ff2e74]' : 'animate-pulse bg-[#ffd166]'}`} />
            <div className={`pointer-events-none absolute right-3 top-5 z-[4] h-3 w-3 border border-white/40 ${isCritical ? 'animate-ping bg-[#ff2e74]' : 'animate-pulse bg-[#ffd166]'}`} />
          </>
        )}
        <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-20" />

        {/* Reactor Core & Energy Conduits + Live Throw Trails */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          {/* Outer containment track */}
          <rect
            x="6"
            y="10"
            width="88"
            height="80"
            fill="none"
            stroke={isCritical ? '#ff2e74' : '#223863'}
            strokeWidth="0.6"
            strokeDasharray="3 1.5"
            opacity="0.85"
          />
          {/* Cross energy conduits */}
          <line x1="50" y1="10" x2="50" y2="90" stroke="#00e5ff" strokeWidth="0.25" opacity="0.22" />
          <line x1="6" y1="52" x2="94" y2="52" stroke="#00e5ff" strokeWidth="0.25" opacity="0.22" />
          {/* Central volatile reactor rings (hidden cleanly during EXPLODED so blast overlay has zero clutter!) */}
          {rt.phase !== 'EXPLODED' && (
            <>
              <ellipse
                cx="50"
                cy="52"
                rx="19"
                ry="17"
                fill="rgba(255,46,116,0.08)"
                stroke={isCritical ? '#ff2e74' : '#ffd166'}
                strokeWidth="0.55"
                strokeDasharray="2 1.2"
                opacity="0.75"
              />
              <ellipse
                cx="50"
                cy="52"
                rx="12"
                ry="10.5"
                fill="rgba(4,7,16,0.6)"
                stroke="#00e5ff"
                strokeWidth="0.4"
                opacity="0.65"
              />
            </>
          )}
          {/* Recent Bomb Pass Trajectory Arcs (last 3 passes!) */}
          {rt.phase === 'ACTIVE' &&
            rt.history.slice(0, 3).map((ev, idx) => {
              const fromP = pairPositions[ev.fromPairId];
              const toP = pairPositions[ev.toPairId];
              if (!fromP || !toP) return null;
              return (
                <line
                  key={ev.id}
                  x1={fromP.x}
                  y1={fromP.y}
                  x2={toP.x}
                  y2={toP.y}
                  stroke={ev.kind === 'GOLDEN' ? '#ffd166' : idx === 0 ? '#ff2e74' : '#fb923c'}
                  strokeWidth={idx === 0 ? '0.95' : '0.45'}
                  strokeDasharray="2.2 1.1"
                  opacity={idx === 0 ? '0.95' : '0.4'}
                />
              );
            })}
        </svg>

        {/* Screen Flash anchored to arena container (not transformed center medallion!) */}
        {rt.phase === 'EXPLODED' && (
          <div
            key={`flash-${rt.currentWave}-${rt.explodedPairIds?.join(',') ?? rt.explodedPairId}`}
            className="animate-bomb-flash pointer-events-none absolute inset-0 z-[8]"
            style={{ background: 'radial-gradient(circle, rgba(255,209,102,0.55) 0%, rgba(255,46,116,0.28) 45%, transparent 75%)' }}
          />
        )}

        {/* Center Reactor Core Medallion */}
        <div className="pointer-events-none absolute left-1/2 top-[52%] z-[9] -translate-x-1/2 -translate-y-1/2 text-center">
          {rt.phase === 'IDLE' && (
            <div className="border-2 border-[#ffd166] bg-[#040710]/94 px-4 py-2.5 shadow-[0_4px_0_#040710]">
              <div className="text-2xl">💣🎁⚡</div>
              <div className="font-pixel text-[9px] text-[#ffd166]">XƯỞNG BOM QUÀ • 5 ĐỢT</div>
              <div className="mt-0.5 text-[10px] font-bold text-slate-300">CHỜ MC THẢ BOM</div>
            </div>
          )}
          {rt.phase === 'ACTIVE' && (
            <div
              className={`border-2 bg-[#1a0714]/94 px-3.5 py-2 shadow-[0_0_26px_rgba(255,46,116,0.55)] ${
                isCritical ? 'animate-urgent-pulse border-[#ff2e74]' : 'border-[#ffd166]'
              }`}
            >
              <div className="font-pixel text-[9px] text-[#ffd166]">
                {waveLabel} • {activeBombs.length} BOM {goldenBomb ? '+ 1 🎁 VÀNG' : ''}
              </div>
              <div className="mt-0.5 font-display text-sm font-extrabold uppercase text-[#ff8fb4] sm:text-base">
                ĐÃ CHUYỀN {rt.passCount} LẦN!
              </div>
              {lastEvent && (
                <div className="mt-0.5 text-[9px] font-bold text-slate-200">
                  {lastEvent.fromPairName.slice(0, 10)} ➔ {lastEvent.toPairName.slice(0, 10)}
                </div>
              )}
            </div>
          )}
          {rt.phase === 'EXPLODED' && (
            <div key={`blast-${rt.currentWave}-${rt.explodedPairIds?.join(',') ?? rt.explodedPairId}`} className="relative flex items-center justify-center">
              {/* Shockwave Rings */}
              <div className="animate-bomb-shockwave pointer-events-none absolute left-1/2 top-1/2 h-36 w-36 border-4 border-[#ffd166] shadow-[0_0_28px_#ffd166]" />
              <div
                className="animate-bomb-shockwave pointer-events-none absolute left-1/2 top-1/2 h-28 w-28 border-4 border-[#ff2e74] shadow-[0_0_32px_#ff2e74]"
                style={{ animationDelay: '100ms' }}
              />
              {/* Pixel Debris & Fire Sparks Burst */}
              {Array.from({ length: 16 }, (_, idx) => {
                const angle = (idx / 16) * Math.PI * 2;
                const dist = 75 + (idx % 3) * 32;
                const sx = `${Math.round(Math.cos(angle) * dist)}px`;
                const sy = `${Math.round(Math.sin(angle) * dist)}px`;
                const col = idx % 3 === 0 ? '#ffd166' : idx % 2 === 0 ? '#ff2e74' : '#ff7a59';
                return (
                  <span
                    key={idx}
                    style={{
                      backgroundColor: col,
                      ['--sx' as string]: sx,
                      ['--sy' as string]: sy,
                      animationDelay: `${(idx % 4) * 30}ms`,
                    }}
                    className="animate-bomb-spark pointer-events-none absolute left-1/2 top-1/2 h-2.5 w-2.5 border border-[#040710]"
                  />
                );
              })}

              {/* Crisp Krillion Retro Pixel Detonation Card */}
              <div className="relative z-10 min-w-[260px] max-w-[400px] border-2 border-[#ff2e74] bg-[#0a0d1c]/98 shadow-[0_6px_0_#040710,0_0_36px_rgba(255,46,116,0.65)]">
                {/* Top caution bar */}
                <div
                  className="h-2 w-full"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(-45deg, #ffd166 0, #ffd166 8px, #040710 8px, #040710 16px)',
                  }}
                />
                <div className="px-5 py-3 text-center">
                  <div className="mb-1.5 flex items-center justify-center gap-2.5">
                    {/* Crisp Pixel Blast SVG */}
                    <svg width="26" height="26" viewBox="0 0 16 16" shapeRendering="crispEdges">
                      <polygon points="8,0 10,5 15,3 12,8 16,11 10,11 11,16 7,12 3,15 5,10 0,9 5,6 2,2 7,5" fill="#ff2e74" />
                      <polygon points="8,3 9,6 12,5 10,8 12,10 9,10 8,13 7,10 4,10 6,8 4,5 7,6" fill="#ffd166" />
                      <rect x="7" y="7" width="2" height="2" fill="#ffffff" />
                    </svg>
                    <span className="border border-[#ff2e74] bg-[#ff2e74] px-2 py-0.5 font-pixel text-[9px] uppercase text-white">
                      DETONATED!
                    </span>
                    <svg width="26" height="26" viewBox="0 0 16 16" shapeRendering="crispEdges">
                      <polygon points="8,0 10,5 15,3 12,8 16,11 10,11 11,16 7,12 3,15 5,10 0,9 5,6 2,2 7,5" fill="#ff2e74" />
                      <polygon points="8,3 9,6 12,5 10,8 12,10 9,10 8,13 7,10 4,10 6,8 4,5 7,6" fill="#ffd166" />
                      <rect x="7" y="7" width="2" height="2" fill="#ffffff" />
                    </svg>
                  </div>
                  <div className="pixel-glitch-sm font-display text-base font-extrabold uppercase text-[#ffd166] sm:text-xl">
                    {explodedSet.size > 1
                      ? `${explodedSet.size} ĐỘI BỊ NỔ TUNG!!`
                      : rt.explodedPairId
                      ? `${state.pairs.find((p) => p.id === rt.explodedPairId)?.name ?? 'BOM'} NỔ TUNG!`
                      : 'BOM ĐÃ PHÁT NỔ!'}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center justify-center gap-2 font-pixel text-[9px]">
                    <span className="border border-[#ff2e74] bg-[#2a0716] px-2 py-0.5 text-[#ff8fb4]">
                      -{Math.abs(bp.explodePenalty)} <SSIcon size={11} />
                    </span>
                    <span className="border border-[#10e58f] bg-[#041d14] px-2 py-0.5 text-[#10e58f]">
                      SỐNG +{bp.survivorBonus} <SSIcon size={11} />
                    </span>
                  </div>
                </div>
                <div
                  className="h-2 w-full"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(-45deg, #ff2e74 0, #ff2e74 8px, #040710 8px, #040710 16px)',
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* All Pairs' Chibi Characters Standing Around the Volatile Vault */}
        {(() => {
          const goldenHolderIds = new Set(bombs.filter((b) => b.kind === 'GOLDEN').map((b) => b.holderPairId));
          return state.pairs.map((p) => {
          const pos = pairPositions[p.id];
          if (!pos) return null;
          const isBombHolder = bombHolderIds.has(p.id) && rt.phase !== 'IDLE';
          const isGoldenHolder = goldenBomb?.holderPairId === p.id && rt.phase !== 'IDLE';
          const isVictim = rt.phase === 'EXPLODED' && explodedSet.has(p.id);
          const isGoldenWin = rt.phase === 'EXPLODED' && (goldenHolderIds.has(p.id) || rt.goldenWinnerPairId === p.id);
          const isSelfPair = selfPairId === p.id;
          const passes = rt.passesByPair[p.id] ?? 0;
          const clickableTarget = Boolean(canSelectTarget && !isSelfPair && onSelectTarget);

          let mood: CharacterMood = 'idle';
          if (isVictim) mood = 'dizzy';
          else if (rt.phase === 'EXPLODED' || isGoldenWin) mood = 'cheer';
          else if (isBombHolder) mood = 'panic';

          return (
            <div
              key={p.id}
              onClick={clickableTarget ? () => onSelectTarget?.(p.id) : undefined}
              style={{
                left: `${pos.x}%`,
                top: `${pos.y}%`,
                transform: 'translate3d(-50%, -55%, 0)',
                position: 'absolute',
                zIndex: isBombHolder || isGoldenHolder ? 24 : isSelfPair ? 20 : 14,
              }}
              className={clickableTarget ? 'cursor-pointer transition-transform hover:scale-110' : ''}
            >
              {/* Red Pulsing Danger Ring under every Bomb Holder */}
              {isBombHolder && rt.phase === 'ACTIVE' && (
                <>
                  <div
                    className="animate-bomb-ring pointer-events-none absolute left-1/2 top-1/2 h-16 w-16 border-2 border-[#ff2e74]"
                    style={{ borderRadius: '0px' }}
                  />
                  <div
                    className="pointer-events-none absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 opacity-70"
                    style={{ background: 'radial-gradient(circle, rgba(255,46,116,0.6) 0%, transparent 72%)' }}
                  />
                </>
              )}
              {/* Golden Halo under Golden Gift Holder */}
              {isGoldenHolder && rt.phase === 'ACTIVE' && (
                <div
                  className="pointer-events-none absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 animate-pulse opacity-80"
                  style={{ background: 'radial-gradient(circle, rgba(255,209,102,0.65) 0%, transparent 72%)' }}
                />
              )}
              {/* Target Crosshair Ring when player can click directly on arena to throw! */}
              {clickableTarget && (
                <div className="pointer-events-none absolute -inset-2 animate-pulse border-2 border-dashed border-[#ffd166]" />
              )}

              <HeroCharacter
                avatar={p.avatar}
                name={p.name}
                bodyColor={isBombHolder ? '#ff2e74' : isGoldenHolder ? '#ffd166' : p.color}
                borderColor={clickableTarget ? '#ffd166' : isBombHolder ? '#ff2e74' : isGoldenHolder ? '#ffd166' : isSelfPair ? '#ffffff' : p.color}
                size={isBombHolder ? chibiSize + 5 : chibiSize}
                mood={mood}
                facing={pos.facing}
                isSelf={isSelfPair}
                hat={state.pairs.length >= 10 ? 'none' : 'santa'}
                statusTag={
                  clickableTarget
                    ? '🎯 NÉM!'
                    : isVictim
                    ? '💥 -' + Math.abs(bp.explodePenalty)
                    : isGoldenWin
                    ? '🎁 +400'
                    : isBombHolder
                    ? '💣 ÔM BOM!'
                    : isGoldenHolder
                    ? '🎁 VÀNG!'
                    : passes > 0
                    ? `✓ x${passes}`
                    : null
                }
                statusColor={isBombHolder || isVictim ? '#ff2e74' : isGoldenHolder || isGoldenWin || clickableTarget ? '#ffd166' : '#10e58f'}
                compactTag={compact || state.pairs.length >= 10}
                showBody={state.pairs.length < 10}
              />
            </div>
          );
          });
        })()}

        {/* Animated Flying Bombs & Golden Gift (ALL simultaneous bombs!) */}
        {rt.phase !== 'IDLE' &&
          bombs.map((b, idx) => {
            const pos = pairPositions[b.holderPairId];
            if (!pos) return null;
            const isGold = b.kind === 'GOLDEN';
            const holdSecLeft =
              !isGold && rt.phase === 'ACTIVE' && b.holdExpiresAt && !b.targetSelectEndsAt
                ? Math.max(0, Math.ceil((b.holdExpiresAt - localNow) / 1000))
                : null;
            const holdDanger = holdSecLeft !== null && holdSecLeft <= 4;
            return (
              <div
                key={b.id}
                style={{
                  left: `${pos.x}%`,
                  top: `${Math.max(8, pos.y - 13)}%`,
                  transform: 'translate3d(-50%, -50%, 0)',
                  position: 'absolute',
                  transition: 'left 420ms cubic-bezier(0.23, 1, 0.32, 1), top 420ms cubic-bezier(0.23, 1, 0.32, 1)',
                  zIndex: 30 + idx,
                }}
                className="pointer-events-none flex flex-col items-center"
              >
                {holdSecLeft !== null && (
                  <div
                    className={`mb-0.5 border px-1.5 py-0.5 font-pixel text-[9px] font-bold leading-none ${
                      holdDanger
                        ? 'animate-pulse border-[#ffd166] bg-[#ff2e74] text-white'
                        : 'border-[#ff2e74] bg-[#040710]/95 text-[#ffd166]'
                    }`}
                  >
                    {holdSecLeft}s!
                  </div>
                )}
                <div
                  className={`flex h-9 w-9 items-center justify-center border-2 text-lg shadow-lg ${
                    isGold
                      ? 'animate-bounce border-white bg-[#ffd166] shadow-[0_0_20px_rgba(255,209,102,0.95)]'
                      : rt.phase === 'EXPLODED'
                      ? 'scale-150 border-[#ff2e74] bg-[#ffd166]'
                      : 'animate-bounce border-[#ffd166] bg-[#ff2e74] shadow-[0_0_20px_rgba(255,46,116,0.95)]'
                  }`}
                >
                  {isGold ? '🎁' : rt.phase === 'EXPLODED' ? '💥' : '💣'}
                </div>
              </div>
            );
          })}

        {/* Dramatic Center Event Announcement Overlay (3.4s on Wave Start) */}
        {eventAlertKey && activeEv && rt.phase === 'ACTIVE' && (
          <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
            <div
              className={`w-full max-w-lg border-4 bg-[#070d1e]/98 shadow-[0_8px_0_#040710,0_0_44px_rgba(255,46,116,0.65)] ${
                activeEv.type === 'GOLDEN_GIFT'
                  ? 'border-[#ffd166]'
                  : activeEv.type === 'CLASSIC'
                  ? 'border-[#00e5ff]'
                  : 'border-[#ff2e74]'
              }`}
            >
              <div
                className="h-2.5 w-full"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(-45deg, #ffd166 0, #ffd166 10px, #040710 10px, #040710 20px)',
                }}
              />
              <div className="px-5 py-4 text-center">
                <div className="inline-flex items-center gap-2 border-2 border-[#ffd166] bg-[#ffd166] px-3 py-0.5 font-pixel text-[10px] font-bold uppercase text-[#040710]">
                  {waveLabel} {activeEv.type !== 'CLASSIC' ? '• ⚡ SỰ KIỆN BẤT NGỜ!' : '• KHỞI ĐỘNG!'}
                </div>
                <div className="pixel-glitch-sm mt-2.5 font-display text-xl font-extrabold uppercase text-white sm:text-2xl">
                  {activeEv.title}
                </div>
                <div className="mt-1.5 text-xs font-bold text-slate-200 sm:text-sm">
                  <SkystoneText text={activeEv.subtitle} iconSize={14} />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2 font-pixel text-[9px]">
                  <span className="border-2 border-[#ff2e74] bg-[#2a0716] px-2.5 py-1 text-[#ff8fb4]">
                    💣 {activeEv.bombCount} BOM
                  </span>
                  <span className="border-2 border-[#ffd166] bg-[#1a1306] px-2.5 py-1 text-[#ffd166]">
                    ⏱ TỐI ĐA {activeEv.maxHoldSec}S/BOM
                  </span>
                  {activeEv.passRewardMultiplier > 1 && (
                    <span className="border-2 border-[#10e58f] bg-[#041d14] px-2.5 py-1 text-[#10e58f]">
                      ⚡ CHUYỀN ×{activeEv.passRewardMultiplier}
                    </span>
                  )}
                  {activeEv.hasGoldenGift && (
                    <span className="border-2 border-[#ffd166] bg-[#241a05] px-2.5 py-1 text-[#ffd166]">
                      🎁 QUÀ VÀNG +400 SS
                    </span>
                  )}
                </div>
              </div>
              <div
                className="h-2.5 w-full"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(-45deg, #ff2e74 0, #ff2e74 10px, #040710 10px, #040710 20px)',
                }}
              />
            </div>
          </div>
        )}

        {/* Top-Left / Top-Right HUD Pills */}
        <div className="pointer-events-none absolute left-2.5 top-4 z-20 flex items-center gap-1 border border-[#ffd166]/70 bg-[#040710]/90 px-2 py-0.5 font-pixel text-[9px] text-[#ffd166]">
          +{bp.passReward} <SSIcon size={11} /> / CHUYỀN • GIỚI HẠN CẦM {rt.maxHoldSec ?? 10}S
        </div>
        <div className="pointer-events-none absolute right-2.5 top-4 z-20 flex items-center gap-1 border border-[#ff2e74]/70 bg-[#040710]/90 px-2 py-0.5 font-pixel text-[9px] text-[#ff8fb4]">
          NỔ -{Math.abs(bp.explodePenalty)} <SSIcon size={11} /> • SỐNG +{bp.survivorBonus} <SSIcon size={11} />
        </div>
      </div>

      {/* Equal-Height Summary & Pass History Strip (Full Stage/Spectate Mode) */}
      {!compact && (
        <div className="grid items-stretch gap-2.5 md:grid-cols-2">
          <div className="arcade-panel flex flex-col p-3">
            <div className="krillion-divider mb-2">CHUYỀN BOM NHIỀU NHẤT</div>
            <div className="grid flex-1 grid-cols-2 gap-1.5">
              {[...state.pairs]
                .sort((a, b) => (rt.passesByPair[b.id] ?? 0) - (rt.passesByPair[a.id] ?? 0))
                .slice(0, 6)
                .map((p) => {
                  const isHolder = bombHolderIds.has(p.id) && rt.phase !== 'IDLE';
                  const passes = rt.passesByPair[p.id] ?? 0;
                  return (
                    <div
                      key={p.id}
                      style={{ borderColor: isHolder ? '#ff2e74' : p.color }}
                      className={`flex items-center gap-2 border-2 px-2 py-1.5 ${
                        isHolder ? 'bg-[#ff2e74]/25 shadow-[0_0_14px_rgba(255,46,116,0.45)]' : 'bg-[#040710]/90'
                      }`}
                    >
                      <HeroAvatar id={p.avatar} size={24} borderColor={isHolder ? '#ff2e74' : p.color} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11px] font-extrabold text-white">
                          {isHolder ? '💣 ' : ''}{p.name}
                        </div>
                        <div className="text-[10px] font-bold text-[#10e58f]">Chuyền: {passes}</div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>

          <div className="arcade-panel flex flex-col p-3">
            <div className="krillion-divider mb-2">LỊCH SỬ NÉM BOM ({rt.passCount})</div>
            {rt.history.length === 0 ? (
              <div className="flex flex-1 items-center justify-center py-4 text-xs text-slate-400">Chưa có pha chuyền bom nào...</div>
            ) : (
              <div className="space-y-1.5">
                {rt.history.slice(0, 4).map((ev) => (
                  <div key={ev.id} className="flex items-center justify-between border border-[#223863] bg-[#040710] px-2.5 py-1 text-[11px]">
                    <span className="truncate font-bold text-white">
                      <span className="text-[#ffd166]">#{ev.passCount}</span> {ev.fromPairName} ➔ <span className="text-[#ff2e74]">{ev.toPairName}</span>
                    </span>
                    <span className="ml-2 shrink-0 text-[10px] text-[#10e58f]">+{bp.passReward}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * R6: BÀN TIỆC THAM LAM (GREED FEAST — 4 HIỆP: DISCUSS -> LOCK -> REVEAL)
 * ============================================================================ */
const GREED_CHOICE_META: Record<
  GreedFeastChoice,
  { label: string; emoji: string; color: string; bg: string; border: string }
> = {
  SAFE: {
    label: 'ĂN CHẮC',
    emoji: '🛡️',
    color: '#10e58f',
    bg: 'rgba(16, 229, 143, 0.16)',
    border: '#10e58f',
  },
  GREED: {
    label: 'ĂN THAM',
    emoji: '🍗',
    color: '#ffd166',
    bg: 'rgba(255, 209, 102, 0.16)',
    border: '#ffd166',
  },
  GRINCH: {
    label: 'PHÁ ĐÁM',
    emoji: '😈',
    color: '#ff2e74',
    bg: 'rgba(255, 46, 116, 0.16)',
    border: '#ff2e74',
  },
};

export function GreedFeastStage({
  state,
  compact = false,
  selfPairId = null,
}: {
  state: ClientGameState;
  compact?: boolean;
  selfPairId?: string | null;
}) {
  const gf = state.greedFeast;
  const rt = gf.runtime;
  const roundNum = Math.min(rt.currentRound + 1, gf.totalRounds);
  const isFinalRound = roundNum === gf.totalRounds;
  const isRevealed = rt.phase === 'REVEAL' || rt.phase === 'FINISHED';
  const lastResult = rt.lastResult;
  const isExploded = Boolean(isRevealed && lastResult?.exploded);

  // Build avatar positions:
  // - IDLE / DISCUSS / LOCK: all avatars gather in the center waiting zone (choices hidden!)
  // - REVEAL / FINISHED: all avatars simultaneously run into SAFE (left) / GREED (center) / GRINCH (right)
  const avatarEntries = useMemo(() => {
    const spreadInBox = (idx: number, total: number, centerX: number, centerY: number, spanX: number, spanY: number) => {
      if (total <= 1) return { x: centerX, y: centerY };
      const cols = total <= 4 ? 2 : total <= 9 ? 3 : 4;
      const rows = Math.ceil(total / cols);
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const dx = cols > 1 ? ((col - (cols - 1) / 2) / (cols - 1)) * spanX : 0;
      const dy = rows > 1 ? ((row - (rows - 1) / 2) / (rows - 1)) * spanY : 0;
      return { x: centerX + dx, y: centerY + dy };
    };

    const out: {
      pair: Pair;
      x: number;
      y: number;
      facing: 'left' | 'right';
      mood: CharacterMood;
      tag: string | null;
      tagColor: string;
    }[] = [];

    if (!isRevealed) {
      const chosenSet = new Set(rt.chosenPairIds);
      state.pairs.forEach((pair, idx) => {
        const hasChosen = chosenSet.has(pair.id);
        const pos = spreadInBox(idx, state.pairs.length, 50, 58, compact ? 38 : 42, compact ? 28 : 32);
        out.push({
          pair,
          x: pos.x,
          y: pos.y,
          facing: pos.x > 50 ? 'left' : 'right',
          mood: rt.phase === 'LOCK' ? (hasChosen ? 'walk' : 'panic') : 'idle',
          tag: rt.phase === 'IDLE' ? null : hasChosen ? '✓ ĐÃ CHỌN' : '⏳ ĐANG BÀN',
          tagColor: hasChosen ? '#10e58f' : '#ffd166',
        });
      });
      return out;
    }

    const resultByPair = new Map((lastResult?.pairResults ?? []).map((r) => [r.pairId, r]));
    const buckets: Record<GreedFeastChoice, Pair[]> = { SAFE: [], GREED: [], GRINCH: [] };
    for (const pair of state.pairs) {
      const choice: GreedFeastChoice = resultByPair.get(pair.id)?.choice ?? rt.choices?.[pair.id] ?? 'SAFE';
      buckets[choice].push(pair);
    }

    const zoneCenters: Record<GreedFeastChoice, number> = {
      SAFE: 16.7,
      GREED: 50,
      GRINCH: 83.3,
    };

    (['SAFE', 'GREED', 'GRINCH'] as GreedFeastChoice[]).forEach((zone) => {
      const list = buckets[zone];
      list.forEach((pair, idx) => {
        const res = resultByPair.get(pair.id);
        const pts = res?.pointsAwarded ?? 0;
        const pos = spreadInBox(idx, list.length, zoneCenters[zone], 60, compact ? 18 : 20, compact ? 28 : 34);
        const won = pts > 0;
        out.push({
          pair,
          x: pos.x,
          y: pos.y,
          facing: zone === 'SAFE' ? 'right' : zone === 'GRINCH' ? 'left' : pos.x > 50 ? 'left' : 'right',
          mood: won ? 'cheer' : 'dizzy',
          tag: won ? `+${pts} SS` : zone === 'GREED' && isExploded ? '💥 0 SS' : '0 SS',
          tagColor: won ? GREED_CHOICE_META[zone].color : '#ff2e74',
        });
      });
    });

    return out;
  }, [isRevealed, state.pairs, rt.chosenPairIds, rt.phase, rt.choices, lastResult, isExploded, compact]);

  const chibiSize = compact
    ? state.pairs.length >= 12
      ? 24
      : 28
    : state.pairs.length >= 12
    ? 30
    : state.pairs.length >= 8
    ? 36
    : 42;

  const phaseLabel =
    rt.phase === 'DISCUSS'
      ? `THƯƠNG LƯỢNG (${gf.discussDurationSec}S)`
      : rt.phase === 'LOCK'
      ? `CHỐT THẺ (${gf.lockDurationSec}S)!`
      : rt.phase === 'REVEAL'
      ? 'LẬT THẺ & CHIA ĐIỂM!'
      : rt.phase === 'FINISHED'
      ? 'HOÀN THÀNH 4 HIỆP!'
      : 'CHỜ MC MỞ BÀN TIỆC';

  const safeCount = isRevealed && lastResult ? lastResult.pairResults.filter((r) => r.choice === 'SAFE').length : 0;
  const greedCount = isRevealed && lastResult ? lastResult.greedCount : 0;
  const grinchCount = isRevealed && lastResult ? lastResult.pairResults.filter((r) => r.choice === 'GRINCH').length : 0;

  return (
    <div className="space-y-2.5">
      {!compact && (
        <CountdownHUD
          endsAt={rt.endsAt}
          startedAt={rt.startedAt}
          durationSec={rt.durationSec ?? gf.discussDurationSec}
          serverTime={state.serverTime}
          label={`VÒNG 6 • BÀN TIỆC THAM LAM — HIỆP ${roundNum}/${gf.totalRounds}${isFinalRound ? ' (ĐÊM TIỆC CUỐI!)' : ''} • ${phaseLabel}`}
          idleLabel={rt.phase === 'FINISHED' ? '🏆 KẾT THÚC BÀN TIỆC THAM LAM!' : 'CHỜ MC BẮT ĐẦU HIỆP 1/4'}
          size="compact"
        />
      )}

      {/* Top Feast Status Bar: Round + Pot + Explode Threshold + Garo Host */}
      <div
        className={`arcade-panel px-3 py-2 ${
          isExploded
            ? 'border-[#ff2e74]'
            : isFinalRound
            ? 'border-[#ffd166]'
            : 'border-[#00e5ff]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/e7/npcs/garo.png"
              alt="Garo"
              className="h-9 w-9 shrink-0 border-2 border-[#ffd166] bg-[#040710] object-cover"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="border border-[#ffd166] bg-[#ffd166] px-1.5 py-0.5 font-pixel text-[9px] text-[#040710]">
                  HIỆP {roundNum}/{gf.totalRounds}
                </span>
                {isFinalRound && (
                  <span className="border border-[#ff2e74] bg-[#ff2e74] px-1.5 py-0.5 font-pixel text-[9px] text-white">
                    ĐÊM TIỆC CUỐI
                  </span>
                )}
                <span className="font-display text-xs font-extrabold uppercase text-white sm:text-sm">
                  {phaseLabel}
                </span>
              </div>
              <div className="mt-0.5 text-[11px] font-bold text-[#ff8fb4]">
                💥 Nổ nếu ≥ <strong className="font-pixel text-[#ffd166]">{rt.explodeThreshold}</strong> đội Ăn Tham
                {!isRevealed && rt.phase !== 'IDLE' && (
                  <span className="ml-2 text-[#00e5ff]">
                    • Đã chọn: {rt.chosenPairIds.length}/{state.pairs.length} đội
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 border-2 border-[#ffd166] bg-[#1a1306] px-3 py-1">
            <E7Icon id="skystone" size={20} />
            <div className="text-right">
              <div className="font-pixel text-[9px] text-slate-300">NỒI QUÀ</div>
              <div className="font-pixel text-xs text-[#ffd166] sm:text-sm">{rt.pot.toLocaleString()}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Banquet Arena with 3 Zones + Animated Running Chibis */}
      <div
        key={`feast-${rt.currentRound}-${rt.phase}-${isExploded ? 'boom' : 'ok'}`}
        className={`relative w-full overflow-hidden border-2 bg-[#040710] select-none shadow-[0_6px_0_#040710] ${
          compact ? 'h-[250px] sm:h-[300px]' : 'h-[clamp(370px,56vh,540px)]'
        } ${
          isExploded
            ? 'animate-arena-shake border-[#ff2e74] shadow-[0_6px_0_#040710,0_0_34px_rgba(255,46,116,0.65)]'
            : isRevealed
            ? 'border-[#10e58f] shadow-[0_6px_0_#040710,0_0_28px_rgba(16,229,143,0.4)]'
            : rt.phase === 'LOCK'
            ? 'border-[#ffd166] shadow-[0_6px_0_#040710,0_0_28px_rgba(255,209,102,0.45)]'
            : 'border-[#00e5ff] shadow-[0_6px_0_#040710,0_0_24px_rgba(0,229,255,0.25)]'
        }`}
      >
        {/* Backdrop: Sweet Lobby Banquet Hall */}
        <img
          src="/e7/splash/sweet-lobby.jpg"
          alt="Bàn Tiệc Tham Lam"
          className={`absolute inset-0 h-full w-full object-cover transition-all duration-300 ${
            isExploded ? 'opacity-45 saturate-150 contrast-125' : 'opacity-55 contrast-[1.06]'
          }`}
        />
        <div
          className="absolute inset-0"
          style={{
            background: isExploded
              ? 'radial-gradient(circle at 50% 45%, rgba(255,46,116,0.34) 0%, rgba(16,4,12,0.88) 100%)'
              : 'linear-gradient(180deg, rgba(5,10,20,0.72) 0%, rgba(5,10,20,0.42) 55%, rgba(4,7,16,0.84) 100%)',
          }}
        />
        <div className="crt-scanlines absolute inset-0 opacity-20" />

        {/* 3 Card Zones (Left: SAFE, Center: GREED, Right: GRINCH) */}
        <div className="pointer-events-none absolute inset-0 grid grid-cols-3">
          {/* ZONE 1: ĂN CHẮC */}
          <div
            className={`relative flex flex-col justify-between border-r-2 border-dashed border-[#223863] p-2 sm:p-3 transition-colors ${
              isRevealed ? 'bg-[#10e58f]/14' : 'bg-[#040710]/25'
            }`}
          >
            <div className="border-2 border-[#10e58f] bg-[#041d14]/90 px-2 py-1.5 text-center shadow-[0_3px_0_#040710]">
              <div className="font-display text-xs font-extrabold uppercase text-[#10e58f] sm:text-sm">
                🛡️ ĂN CHẮC
              </div>
              <div className="font-pixel text-[9px] text-white sm:text-[9px]">+{rt.safeReward} <SSIcon size={11} /></div>
            </div>
            {isRevealed && (
              <div className="border border-[#10e58f]/70 bg-[#040710]/90 px-2 py-1 text-center font-pixel text-[9px] text-[#10e58f]">
                {safeCount} ĐỘI • +{rt.safeReward} <SSIcon size={11} />
              </div>
            )}
          </div>

          {/* ZONE 2: ĂN THAM */}
          <div
            className={`relative flex flex-col justify-between border-r-2 border-dashed border-[#223863] p-2 sm:p-3 transition-colors ${
              isExploded
                ? 'bg-[#ff2e74]/22'
                : isRevealed
                ? 'bg-[#ffd166]/16'
                : 'bg-[#040710]/20'
            }`}
          >
            <div
              className={`border-2 px-2 py-1.5 text-center shadow-[0_3px_0_#040710] ${
                isExploded
                  ? 'border-[#ff2e74] bg-[#2a0716]/95'
                  : 'border-[#ffd166] bg-[#261b05]/90'
              }`}
            >
              <div className={`font-display text-xs font-extrabold uppercase sm:text-sm ${isExploded ? 'text-[#ff8fb4]' : 'text-[#ffd166]'}`}>
                {isExploded ? '💥 ĂN THAM (NỔ!)' : '🍗 ĂN THAM'}
              </div>
              <div className="font-pixel text-[9px] text-white sm:text-[9px]">
                {isExploded ? (
                  <>0 <SSIcon size={11} /> (TRẮNG TAY)</>
                ) : isRevealed && lastResult ? (
                  greedCount > 0 ? (
                    <>+{lastResult.greedShare} <SSIcon size={11} /> / ĐỘI</>
                  ) : (
                    'KHÔNG AI CHỌN'
                  )
                ) : (
                  <>CHIA {rt.pot} <SSIcon size={11} /></>
                )}
              </div>
            </div>
            {isRevealed && (
              <div
                className={`border px-2 py-1 text-center font-pixel text-[9px] ${
                  isExploded
                    ? 'border-[#ff2e74] bg-[#2a0716]/95 text-[#ff8fb4]'
                    : 'border-[#ffd166] bg-[#040710]/90 text-[#ffd166]'
                }`}
              >
                {greedCount}/{rt.explodeThreshold} ĐỘI {isExploded ? '💥 NỔ!' : '✓ AN TOÀN'}
              </div>
            )}
          </div>

          {/* ZONE 3: PHÁ ĐÁM */}
          <div
            className={`relative flex flex-col justify-between p-2 sm:p-3 transition-colors ${
              isExploded
                ? 'bg-[#ff2e74]/20'
                : isRevealed
                ? 'bg-[#040710]/45'
                : 'bg-[#040710]/25'
            }`}
          >
            <div className="border-2 border-[#ff2e74] bg-[#260614]/90 px-2 py-1.5 text-center shadow-[0_3px_0_#040710]">
              <div className="font-display text-xs font-extrabold uppercase text-[#ff2e74] sm:text-sm">
                😈 PHÁ ĐÁM
              </div>
              <div className="font-pixel text-[9px] text-white sm:text-[9px]">
                +{rt.grinchReward} <SSIcon size={11} /> NẾU NỔ
              </div>
            </div>
            {isRevealed && (
              <div
                className={`border px-2 py-1 text-center font-pixel text-[9px] ${
                  isExploded
                    ? 'border-[#ffd166] bg-[#261b05]/95 text-[#ffd166]'
                    : 'border-[#223863] bg-[#040710]/90 text-slate-400'
                }`}
              >
                {grinchCount} ĐỘI • {isExploded ? <>+{rt.grinchReward} <SSIcon size={11} />!</> : <>0 <SSIcon size={11} /></>}
              </div>
            )}
          </div>
        </div>

        {/* Center Secret Waiting Zone Frame during DISCUSS / LOCK / IDLE */}
        {!isRevealed && (
          <div className="pointer-events-none absolute left-1/2 top-[58%] z-[6] h-[54%] w-[62%] -translate-x-1/2 -translate-y-1/2 border-2 border-dashed border-[#00e5ff]/75 bg-[#050a14]/65 shadow-[0_0_24px_rgba(0,229,255,0.2)]">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap border border-[#00e5ff] bg-[#040710] px-2.5 py-0.5 font-pixel text-[9px] text-[#00e5ff]">
              {rt.phase === 'IDLE'
                ? '🍽️ SẢNH CHỜ BÀN TIỆC'
                : rt.phase === 'LOCK'
                ? '🔒 KHU VỰC CHỜ — CHỐT THẺ BÍ MẬT!'
                : '🗣️ KHU VỰC CHỜ BẢO MẬT (THƯƠNG LƯỢNG DISCORD)'}
            </div>
          </div>
        )}

        {/* Animated Pair Chibis — Gather in Center, Then Sprint Simultaneously to Chosen Zone on REVEAL! */}
        {avatarEntries.map(({ pair, x, y, facing, mood, tag, tagColor }) => {
          const isSelfPair = selfPairId === pair.id;
          return (
            <div
              key={pair.id}
              style={{
                left: `${x}%`,
                top: `${y}%`,
                transform: 'translate3d(-50%, -55%, 0)',
                position: 'absolute',
                transition: 'left 620ms cubic-bezier(0.23, 1, 0.32, 1), top 620ms cubic-bezier(0.23, 1, 0.32, 1)',
                zIndex: isSelfPair ? 26 : 16,
              }}
              className="pointer-events-none"
            >
              <HeroCharacter
                avatar={pair.avatar}
                name={pair.name}
                bodyColor={pair.color}
                borderColor={isSelfPair ? '#ffffff' : pair.color}
                size={chibiSize}
                mood={mood}
                facing={facing}
                isSelf={isSelfPair}
                hat={state.pairs.length >= 12 ? 'none' : 'santa'}
                statusTag={tag}
                statusColor={tagColor}
                compactTag={compact || state.pairs.length >= 10}
                showBody={state.pairs.length < 10}
              />
            </div>
          );
        })}

        {/* Dramatic Reveal Banner: NỔ BÀN TIỆC! vs CHIA NỒI THÀNH CÔNG! */}
        {isRevealed && lastResult && (
          <div className="pointer-events-none absolute inset-x-3 top-14 z-[28] flex justify-center sm:top-16">
            <div
              className={`border-4 px-4 py-2 text-center shadow-[0_6px_0_#040710] sm:px-6 sm:py-2.5 ${
                isExploded
                  ? 'border-[#ff2e74] bg-[#2a0614]/95 shadow-[0_6px_0_#040710,0_0_32px_rgba(255,46,116,0.85)]'
                  : 'border-[#ffd166] bg-[#041d14]/95 shadow-[0_6px_0_#040710,0_0_32px_rgba(16,229,143,0.65)]'
              }`}
            >
              <div
                className={`pixel-glitch-title font-display text-xl font-extrabold uppercase sm:text-3xl ${
                  isExploded ? 'text-[#ff2e74]' : 'text-[#ffd166]'
                }`}
              >
                {isExploded ? '💥 NỔ BÀN TIỆC!! 💥' : '🎉 CHIA NỒI THÀNH CÔNG! 🎉'}
              </div>
              <div className="mt-0.5 text-xs font-extrabold text-white sm:text-sm">
                <SkystoneText
                  text={
                    isExploded
                      ? `${lastResult.greedCount}/${lastResult.explodeThreshold} đội Ăn Tham — PHÁ ĐÁM nhận +${lastResult.grinchReward} SS!`
                      : lastResult.greedCount > 0
                      ? `${lastResult.greedCount} đội Ăn Tham chia nồi ${lastResult.pot} SS (+${lastResult.greedShare} SS/đội)!`
                      : `Không ai Ăn Tham — Ăn Chắc nhận +${lastResult.safeReward} SS!`
                  }
                  iconSize={13}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Points Awarded Breakdown + Round History (Full Stage Mode) */}
      {!compact && (
        <div className="grid items-stretch gap-2.5 md:grid-cols-12">
          <div className="arcade-panel flex flex-col p-3 md:col-span-8">
            <div className="krillion-divider mb-2">
              {isRevealed && lastResult
                ? `ĐIỂM VỪA CỘNG — HIỆP ${lastResult.roundNumber}/${gf.totalRounds}`
                : 'TRẠNG THÁI BÀN TIỆC'}
            </div>
            {isRevealed && lastResult ? (
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {lastResult.pairResults.map((pr) => {
                  const pair = state.pairs.find((p) => p.id === pr.pairId);
                  const meta = GREED_CHOICE_META[pr.choice];
                  return (
                    <div
                      key={pr.pairId}
                      style={{ borderLeftColor: meta.color, borderLeftWidth: 4 }}
                      className="flex items-center justify-between gap-1.5 border border-[#223863] bg-[#040710] px-2 py-1.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        {pair && <HeroAvatar id={pair.avatar} size={22} borderColor={meta.color} />}
                        <div className="min-w-0">
                          <div className="truncate font-bold text-white">{pr.pairName}</div>
                          <div className="font-pixel text-[9px]" style={{ color: meta.color }}>
                            {meta.emoji} {meta.label}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 font-pixel text-[10px] tabular-nums ${
                          pr.pointsAwarded > 0 ? 'text-[#ffd166]' : 'text-slate-500'
                        }`}
                      >
                        {pr.pointsAwarded > 0 ? `+${pr.pointsAwarded}` : '0'}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-1 items-center justify-center py-4 text-center text-xs font-bold text-slate-300">
                {rt.phase === 'IDLE' ? (
                  <span>Bàn tiệc gồm 4 Hiệp — Nồi Quà &amp; Ngưỡng Nổ tự cân bằng theo {state.pairs.length} đội!</span>
                ) : (
                  `Các đội đang chọn thẻ bí mật (${rt.chosenPairIds.length}/${state.pairs.length} đội đã chọn). Hết giờ chưa chọn mặc định ĂN CHẮC!`
                )}
              </div>
            )}
          </div>

          <div className="arcade-panel flex flex-col p-3 md:col-span-4">
            <div className="krillion-divider mb-2">LỊCH SỬ {gf.totalRounds} HIỆP</div>
            <div className="space-y-1.5">
              {Array.from({ length: gf.totalRounds }, (_, i) => i + 1).map((num) => {
                const h = rt.history.find((item) => item.roundNumber === num);
                const isCur = roundNum === num && rt.phase !== 'IDLE' && rt.phase !== 'FINISHED';
                return (
                  <div
                    key={num}
                    className={`flex items-center justify-between border px-2.5 py-1.5 text-[11px] ${
                      isCur
                        ? 'border-[#ffd166] bg-[#ffd166]/12'
                        : 'border-[#223863] bg-[#040710]'
                    }`}
                  >
                    <span className="font-bold text-white">
                      Hiệp {num} {num === gf.totalRounds ? '(Đêm Tiệc Cuối)' : ''}
                    </span>
                    {h ? (
                      <span
                        className={`font-pixel text-[9px] ${
                          h.exploded ? 'text-[#ff2e74]' : 'text-[#10e58f]'
                        }`}
                      >
                        {h.exploded ? `💥 NỔ (${h.greedCount})` : `✓ CHIA (${h.greedCount})`}
                      </span>
                    ) : (
                      <span className="font-pixel text-[9px] text-slate-500">
                        {isCur ? 'ĐANG CHƠI' : '---'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

