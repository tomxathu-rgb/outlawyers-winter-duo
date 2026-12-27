import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { FACTION_INFO, type Pair, type Player } from '../../../shared/types';
import { soundFX } from '../lib/sound';
import { E7Icon, HeroAvatar, rankIndexToIcon } from './E7Assets';

interface PairDelta {
  scoreDelta: number;
  rankDelta: number; // positive = moved up, negative = moved down
  expiresAt: number;
}

const DELTA_TTL_MS = 4500;

export function LeaderboardList({
  pairs,
  players,
  maxItems,
  highlightPairId,
  compact = false,
  playSfx = false,
}: {
  pairs: Pair[];
  players: Omit<Player, 'token'>[];
  maxItems?: number;
  highlightPairId?: string | null;
  compact?: boolean;
  playSfx?: boolean;
}) {
  const prevRef = useRef<Record<string, { score: number; rank: number }>>({});
  const initializedRef = useRef(false);
  const lastSfxAtRef = useRef(0);
  const [deltas, setDeltas] = useState<Record<string, PairDelta>>({});

  useEffect(() => {
    const now = Date.now();
    if (pairs.length === 0) {
      prevRef.current = {};
      initializedRef.current = false;
      setDeltas({});
      return;
    }

    if (!initializedRef.current) {
      const init: Record<string, { score: number; rank: number }> = {};
      pairs.forEach((p, idx) => {
        init[p.id] = { score: p.score, rank: idx };
      });
      prevRef.current = init;
      initializedRef.current = true;
      return;
    }

    const updates: Record<string, PairDelta> = {};
    let anyRankUp = false;
    let anyRankDown = false;
    let anyScoreGain = false;

    pairs.forEach((p, idx) => {
      const prev = prevRef.current[p.id];
      if (!prev) return;
      const sDiff = p.score - prev.score;
      const rDiff = prev.rank - idx; // >0 means jumped ahead (lower index)
      if (sDiff !== 0 || rDiff !== 0) {
        updates[p.id] = { scoreDelta: sDiff, rankDelta: rDiff, expiresAt: now + DELTA_TTL_MS };
        if (rDiff > 0) anyRankUp = true;
        else if (rDiff < 0) anyRankDown = true;
        if (sDiff > 0) anyScoreGain = true;
      }
    });

    const nextSnapshot: Record<string, { score: number; rank: number }> = {};
    pairs.forEach((p, idx) => {
      nextSnapshot[p.id] = { score: p.score, rank: idx };
    });
    prevRef.current = nextSnapshot;

    if (Object.keys(updates).length > 0) {
      setDeltas((cur) => {
        const merged: Record<string, PairDelta> = {};
        // Keep still-active deltas
        for (const [id, d] of Object.entries(cur)) {
          if (d.expiresAt > now) merged[id] = d;
        }
        // Accumulate new deltas cleanly
        for (const [id, u] of Object.entries(updates)) {
          const existing = merged[id];
          merged[id] = existing
            ? {
                scoreDelta: existing.scoreDelta + u.scoreDelta,
                rankDelta: existing.rankDelta + u.rankDelta,
                expiresAt: u.expiresAt,
              }
            : u;
        }
        return merged;
      });

      if (playSfx && now - lastSfxAtRef.current > 650) {
        if (anyRankUp) {
          lastSfxAtRef.current = now;
          soundFX.rankUp();
        } else if (anyScoreGain) {
          lastSfxAtRef.current = now;
          soundFX.pop();
        } else if (anyRankDown) {
          lastSfxAtRef.current = now;
          soundFX.rankDown();
        }
      }
    }
  }, [pairs, playSfx]);

  // Auto-clear expired delta badges
  useEffect(() => {
    const entries = Object.values(deltas);
    if (entries.length === 0) return;
    const minExpiry = Math.min(...entries.map((d) => d.expiresAt));
    const wait = Math.max(120, minExpiry - Date.now() + 30);
    const t = window.setTimeout(() => {
      const now = Date.now();
      setDeltas((cur) => {
        const next: Record<string, PairDelta> = {};
        for (const [id, d] of Object.entries(cur)) {
          if (d.expiresAt > now) next[id] = d;
        }
        return next;
      });
    }, wait);
    return () => window.clearTimeout(t);
  }, [deltas]);

  const list = maxItems ? pairs.slice(0, maxItems) : pairs;
  const memberNames = (pair: Pair) =>
    pair.memberIds
      .map((id) => {
        const pl = players.find((p) => p.id === id);
        if (!pl) return null;
        return pl.discordUsername ? `${pl.name} (@${pl.discordUsername})` : pl.name;
      })
      .filter(Boolean)
      .join(' & ');

  if (!list.length) {
    return (
      <div className="border-2 border-dashed border-[#223863] bg-[#050a14]/70 p-4 text-center text-xs text-slate-400">
        CHƯA CÓ CẶP ĐÔI NÀO.
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      {list.map((pair, idx) => {
        const fac = pair.faction ? FACTION_INFO[pair.faction] : null;
        const delta = deltas[pair.id];
        const isUp = Boolean(delta && (delta.rankDelta > 0 || (delta.rankDelta === 0 && delta.scoreDelta > 0)));
        const isDown = Boolean(delta && (delta.rankDelta < 0 || (delta.rankDelta === 0 && delta.scoreDelta < 0)));

        return (
          <motion.div
            key={pair.id}
            layout
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            style={{
              borderLeftColor: pair.color,
              borderLeftWidth: 4,
            }}
            className={`arcade-card-hover flex items-center justify-between gap-2 border-2 transition-colors duration-200 ${
              compact ? 'px-2 py-1' : 'px-3 py-2'
            } ${
              isUp
                ? 'border-[#10e58f] bg-[#10e58f]/15 shadow-[0_2px_0_#040710]'
                : isDown
                ? 'border-[#ff2e74] bg-[#ff2e74]/15 shadow-[0_2px_0_#040710]'
                : highlightPairId === pair.id
                ? 'border-[#ffd166] bg-[#ffd166]/15'
                : 'border-[#1e3258] bg-[#0a1224]/90'
            }`}
          >
            <div className="flex min-w-0 items-center gap-1.5">
              <div className="flex shrink-0 flex-col items-center justify-center leading-none">
                <E7Icon id={rankIndexToIcon(idx)} size={compact ? 18 : 24} />
                {delta && delta.rankDelta !== 0 && (
                  <span
                    className={`mt-0.5 font-pixel text-[9px] tabular-nums ${
                      delta.rankDelta > 0 ? 'text-[#10e58f]' : 'text-[#ff2e74]'
                    }`}
                  >
                    {delta.rankDelta > 0 ? `▲${delta.rankDelta}` : `▼${Math.abs(delta.rankDelta)}`}
                  </span>
                )}
              </div>
              <HeroAvatar id={pair.avatar} size={compact ? 24 : 32} borderColor={pair.color} />
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className={`truncate font-display font-bold text-white ${compact ? 'text-xs' : 'text-sm'}`}>
                    {pair.name}
                  </span>
                  {fac && <E7Icon id={fac.icon} size={12} />}
                </div>
                <div className={`truncate text-slate-400 ${compact ? 'text-[9px] leading-tight' : 'text-[10px]'}`}>
                  {memberNames(pair) || '---'}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1 font-extrabold tabular-nums">
              {delta && delta.scoreDelta !== 0 && (
                <span
                  className={`border px-1 py-0.5 font-pixel text-[9px] leading-none ${
                    delta.scoreDelta > 0
                      ? 'border-[#10e58f] bg-[#10e58f]/20 text-[#10e58f]'
                      : 'border-[#ff2e74] bg-[#ff2e74]/20 text-[#ff2e74]'
                  }`}
                >
                  {delta.scoreDelta > 0 ? `+${delta.scoreDelta}` : delta.scoreDelta}
                </span>
              )}
              <span className={`text-[#ffd166] ${compact ? 'text-xs' : 'text-sm'}`}>
                {pair.score.toLocaleString('vi-VN')}
              </span>
              <E7Icon id="skystone" size={compact ? 13 : 16} />
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
