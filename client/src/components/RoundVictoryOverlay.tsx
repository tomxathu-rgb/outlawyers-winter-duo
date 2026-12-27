import { useEffect, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Crown, Sparkles, Trophy, X } from 'lucide-react';
import type { ClientGameState } from '../../../shared/types';
import { HeroAvatar, SkystoneText, SSIcon } from './E7Assets';
import { soundFX } from '../lib/sound';

export interface RoundVictorySummary {
  key: string;
  roundTag: string;
  headline: string;
  subline: string;
  accent: string;
  winnerPairId?: string | null;
  highlights?: { label: string; value: string; color?: string }[];
}

export function RoundVictoryOverlay({
  summary,
  state,
  playAudio = true,
  onClose,
}: {
  summary: RoundVictorySummary | null;
  state: ClientGameState;
  playAudio?: boolean;
  onClose: () => void;
}) {
  const sortedPairs = useMemo(
    () => [...state.pairs].sort((a, b) => b.score - a.score),
    [state.pairs]
  );

  const winnerPair = summary?.winnerPairId
    ? state.pairs.find((p) => p.id === summary.winnerPairId) ?? sortedPairs[0] ?? null
    : sortedPairs[0] ?? null;

  useEffect(() => {
    if (!summary || !playAudio) return;
    soundFX.roundVictoryFanfare();
    const t1 = window.setTimeout(() => soundFX.fireworkPop(), 480);
    const t2 = window.setTimeout(() => soundFX.fireworkPop(), 960);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [summary?.key, playAudio]);

  return (
    <AnimatePresence>
      {summary && (
        <motion.div
          key={summary.key}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24 }}
          className="fixed inset-0 z-[85] flex items-center justify-center bg-black/82 p-3 sm:p-6"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            style={{ borderColor: summary.accent }}
            className="arcade-panel-gold relative max-h-[92dvh] w-full max-w-4xl overflow-y-auto border-4 bg-[#070f21]/98 p-4 shadow-[0_10px_0_#040710,0_0_54px_rgba(255,209,102,0.4)] sm:p-6"
          >
            <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-15" />

            {/* Sharp Pixel Corner Brackets */}
            <div className="pointer-events-none absolute left-2 top-2 h-4 w-4 border-l-4 border-t-4 border-[#ffd166]" />
            <div className="pointer-events-none absolute right-2 top-2 h-4 w-4 border-r-4 border-t-4 border-[#ffd166]" />
            <div className="pointer-events-none absolute bottom-2 left-2 h-4 w-4 border-b-4 border-l-4 border-[#ffd166]" />
            <div className="pointer-events-none absolute bottom-2 right-2 h-4 w-4 border-b-4 border-r-4 border-[#ffd166]" />

            {/* Decorative Pixel Sparks */}
            <div className="pointer-events-none absolute left-1/2 top-8 -translate-x-1/2">
              {Array.from({ length: 14 }, (_, idx) => {
                const angle = (idx / 14) * Math.PI * 2;
                const dist = 120 + (idx % 3) * 45;
                const col = idx % 3 === 0 ? '#ffd166' : idx % 2 === 0 ? '#00e5ff' : '#ff2e74';
                return (
                  <span
                    key={idx}
                    style={{
                      backgroundColor: col,
                      ['--sx' as string]: `${Math.round(Math.cos(angle) * dist)}px`,
                      ['--sy' as string]: `${Math.round(Math.sin(angle) * dist * 0.45)}px`,
                      animationDelay: `${(idx % 4) * 70}ms`,
                    }}
                    className="animate-bomb-spark absolute h-2.5 w-2.5 border border-[#040710]"
                  />
                );
              })}
            </div>

            <div className="relative z-10 space-y-4">
              {/* Top Bar */}
              <div className="flex items-start justify-between gap-3 border-b-2 border-[#223863] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-[#ffd166] bg-[#1a1306] text-[#ffd166]">
                    <Trophy className="h-6 w-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 font-pixel text-[9px] uppercase tracking-widest text-[#ffd166]">
                      <Sparkles className="h-3 w-3" /> {summary.roundTag} • TỔNG KẾT VÒNG
                    </div>
                    <h2 className="pixel-glitch-title mt-0.5 font-display text-2xl font-extrabold uppercase text-white sm:text-3xl">
                      {summary.headline}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="kahoot-btn kahoot-red flex shrink-0 items-center gap-1 px-3 py-1.5 text-[10px] uppercase"
                >
                  <X className="h-3.5 w-3.5" /> ĐÓNG
                </button>
              </div>

              {/* Hero Winner Spotlight */}
              <div className="border-2 border-[#ffd166] bg-[#181206]/95 p-3.5 shadow-[0_4px_0_#040710]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {winnerPair && (
                      <div className="relative">
                        <HeroAvatar id={winnerPair.avatar} size={56} borderColor="#ffd166" />
                        <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center border-2 border-[#040710] bg-[#ffd166] text-[#040710]">
                          <Crown className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    )}
                    <div>
                      <div className="font-pixel text-[9px] uppercase text-[#ffd166]">
                        ★ DẪN ĐẦU / NỔI BẬT VÒNG NÀY
                      </div>
                      <div className="mt-0.5 text-sm font-extrabold text-white sm:text-base">
                        <SkystoneText text={summary.subline} iconSize={15} />
                      </div>
                    </div>
                  </div>
                  {summary.highlights && summary.highlights.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {summary.highlights.map((h, idx) => (
                        <div
                          key={idx}
                          className="border-2 border-[#223863] bg-[#040710] px-3 py-1.5 text-center"
                        >
                          <div className="font-pixel text-[8px] uppercase text-slate-400">{h.label}</div>
                          <div
                            className="mt-0.5 font-display text-sm font-extrabold uppercase"
                            style={{ color: h.color ?? '#ffd166' }}
                          >
                            <SkystoneText text={h.value} iconSize={13} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* ALWAYS-VISIBLE FULL TEAM LEADERBOARD AFTER ROUND ENDS */}
              <div className="space-y-2">
                <div className="krillion-divider">BẢNG XẾP HẠNG &amp; ĐIỂM SỐ CÁC ĐỘI ({sortedPairs.length})</div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {sortedPairs.map((pair, idx) => {
                    const rank = idx + 1;
                    const rankStyle =
                      rank === 1
                        ? 'border-[#ffd166] bg-[#241b07] shadow-[0_3px_0_#040710]'
                        : rank === 2
                        ? 'border-[#00e5ff] bg-[#071c30] shadow-[0_3px_0_#040710]'
                        : rank === 3
                        ? 'border-[#fb923c] bg-[#241308] shadow-[0_3px_0_#040710]'
                        : 'border-[#223863] bg-[#040710]/95';
                    const rankBadge =
                      rank === 1
                        ? 'bg-[#ffd166] text-[#040710]'
                        : rank === 2
                        ? 'bg-[#00e5ff] text-[#040710]'
                        : rank === 3
                        ? 'bg-[#fb923c] text-[#040710]'
                        : 'bg-[#101c36] text-slate-300';
                    const members = state.players
                      .filter((pl) => pl.pairId === pair.id)
                      .map((pl) => pl.name)
                      .join(' & ');
                    return (
                      <div
                        key={pair.id}
                        className={`flex items-center justify-between gap-2.5 border-2 px-3 py-2 ${rankStyle}`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center font-pixel text-[10px] font-bold ${rankBadge}`}
                          >
                            #{rank}
                          </span>
                          <HeroAvatar id={pair.avatar} size={34} borderColor={pair.color} />
                          <div className="min-w-0">
                            <div className="truncate font-display text-sm font-extrabold uppercase text-white">
                              {pair.name}
                            </div>
                            {members && (
                              <div className="truncate text-[10px] font-bold text-slate-400">
                                {members}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1 font-pixel text-xs font-bold text-[#ffd166]">
                          <span>{pair.score.toLocaleString()}</span>
                          <SSIcon size={13} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end border-t-2 border-[#223863] pt-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="kahoot-btn kahoot-green px-5 py-2 text-xs uppercase"
                >
                  ✓ TIẾP TỤC CHƯƠNG TRÌNH
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
