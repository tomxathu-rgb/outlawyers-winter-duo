import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RotateCcw, X } from 'lucide-react';
import type { HeroAvatarId, SummonRevealPayload } from '../../../shared/types';
import { soundFX } from '../lib/sound';
import { E7Icon, HeroAvatar } from './E7Assets';

export interface SummonCandidate {
  id: string;
  name: string;
  avatar: HeroAvatarId;
}

type Phase = 'charge' | 'spinA' | 'spinB' | 'flash' | 'reveal';

interface SummonModalProps {
  summon: SummonRevealPayload | null;
  candidates?: SummonCandidate[];
  playAudio?: boolean;
  onDismiss?: () => void;
}

const SPARK_COUNT = 22;

const SPARK_VECTORS = Array.from({ length: SPARK_COUNT }, (_, i) => {
  const angle = (i / SPARK_COUNT) * Math.PI * 2 + (i % 2 === 0 ? 0.08 : -0.1);
  const dist = i % 3 === 0 ? 290 : i % 2 === 0 ? 225 : 165;
  const color = i % 3 === 0 ? '#ffd166' : i % 3 === 1 ? '#00e5ff' : '#ff2e74';
  const size = i % 3 === 0 ? 10 : 7;
  return {
    dx: Math.cos(angle) * dist,
    dy: Math.sin(angle) * dist,
    color,
    size,
    rot: (i % 2 === 0 ? 1 : -1) * 90,
  };
});

export function SummonModal({
  summon,
  candidates = [],
  playAudio = true,
  onDismiss,
}: SummonModalProps) {
  const [phase, setPhase] = useState<Phase>('charge');
  const [runId, setRunId] = useState(0);
  const [slotA, setSlotA] = useState<SummonCandidate | null>(null);
  const [slotB, setSlotB] = useState<SummonCandidate | null>(null);
  const [lockFlashA, setLockFlashA] = useState(false);
  const [lockFlashB, setLockFlashB] = useState(false);

  const timersRef = useRef<number[]>([]);
  const clearAllTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  // Build non-empty pool for roulette spin
  const spinPool = useMemo<SummonCandidate[]>(() => {
    if (!summon) return [];
    const seen = new Set<string>();
    const list: SummonCandidate[] = [];
    const push = (c: SummonCandidate) => {
      if (!c.name || seen.has(c.id)) return;
      seen.add(c.id);
      list.push(c);
    };
    push(summon.playerA);
    push(summon.playerB);
    for (const c of candidates) push(c);
    return list;
  }, [summon, candidates]);

  const jumpToReveal = () => {
    if (!summon) return;
    clearAllTimers();
    setSlotA(summon.playerA);
    setSlotB(summon.playerB);
    setLockFlashA(false);
    setLockFlashB(false);
    setPhase('reveal');
  };

  useEffect(() => {
    if (!summon) {
      clearAllTimers();
      return;
    }

    clearAllTimers();
    setPhase('charge');
    setLockFlashA(false);
    setLockFlashB(false);
    setSlotA(spinPool[0] ?? summon.playerA);
    setSlotB(spinPool[1] ?? summon.playerB);

    if (playAudio && soundFX.enabled) {
      soundFX.drumroll();
    }

    const schedule = (fn: () => void, ms: number) => {
      const id = window.setTimeout(fn, ms);
      timersRef.current.push(id);
    };

    const pickRandom = (excludeId?: string): SummonCandidate => {
      if (spinPool.length <= 1) return summon.playerA;
      const filtered = excludeId ? spinPool.filter((c) => c.id !== excludeId) : spinPool;
      const arr = filtered.length > 0 ? filtered : spinPool;
      return arr[Math.floor(Math.random() * arr.length)];
    };

    // Phase 1: Charge -> Spin A starts
    schedule(() => {
      setPhase('spinA');

      // Decelerating roulette delays for Slot A (~1500ms total)
      const delaysA = [48, 50, 55, 60, 68, 78, 92, 110, 132, 160, 195, 240];
      let elapsedA = 0;
      delaysA.forEach((d, idx) => {
        elapsedA += d;
        schedule(() => {
          setSlotA(pickRandom(idx === delaysA.length - 1 ? summon.playerA.id : undefined));
          setSlotB(pickRandom());
        }, elapsedA);
      });

      // Lock Partner A
      const lockATime = elapsedA + 140;
      schedule(() => {
        setSlotA(summon.playerA);
        setLockFlashA(true);
        if (playAudio && soundFX.enabled) soundFX.lock();
        setPhase('spinB');

        schedule(() => setLockFlashA(false), 320);

        // Decelerating roulette delays for Slot B (~1550ms total, extra suspense!)
        const delaysB = [55, 60, 68, 78, 95, 115, 145, 180, 225, 290];
        let elapsedB = 0;
        delaysB.forEach((d, idx) => {
          elapsedB += d;
          schedule(() => {
            setSlotB(pickRandom(idx === delaysB.length - 1 ? summon.playerB.id : undefined));
          }, elapsedB);
        });

        // Lock Partner B -> Impact Flash -> Full 5-Star Reveal
        const lockBTime = elapsedB + 170;
        schedule(() => {
          setSlotB(summon.playerB);
          setLockFlashB(true);
          if (playAudio && soundFX.enabled) soundFX.heartbeat();
          schedule(() => setLockFlashB(false), 260);
          schedule(() => {
            setPhase('flash');
            if (playAudio && soundFX.enabled) soundFX.summon();
            schedule(() => setPhase('reveal'), 340);
          }, 190);
        }, lockBTime);
      }, lockATime);
    }, 520);

    return clearAllTimers;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summon?.timestamp, runId]);

  const isSpinningA = phase === 'charge' || phase === 'spinA';
  const isSpinningB = phase === 'charge' || phase === 'spinA' || phase === 'spinB';
  const isLockedA = !isSpinningA;
  const isLockedB = phase === 'flash' || phase === 'reveal';
  const isRevealed = phase === 'reveal';

  const statusLabel =
    phase === 'charge'
      ? 'COVENANT SUMMON // CHARGING...'
      : phase === 'spinA'
        ? 'ROULETTE // CHỌN PARTNER A...'
        : phase === 'spinB'
          ? 'FINAL LOCK // CHỌN PARTNER B...'
          : phase === 'flash'
            ? '★ 5-STAR CONNECTION! ★'
            : 'COVENANT SUMMON // 5-STAR';

  const displayA = isLockedA && summon ? summon.playerA : slotA ?? summon?.playerA ?? null;
  const displayB = isLockedB && summon ? summon.playerB : slotB ?? summon?.playerB ?? null;

  return (
    <AnimatePresence>
      {summon && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-[#040710]/95 p-4"
        >
          {/* Retro grid lines background */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'linear-gradient(to right, #223863 1px, transparent 1px), linear-gradient(to bottom, #223863 1px, transparent 1px)',
              backgroundSize: '40px 40px',
            }}
          />

          {/* Spinning pixel diamond crosshair during charge/spin */}
          {!isRevealed && (
            <motion.div
              aria-hidden
              animate={{
                rotate: phase === 'charge' ? 45 : phase === 'spinA' ? 225 : phase === 'spinB' ? 405 : 495,
                scale: phase === 'flash' ? 2.4 : phase === 'spinB' ? 1.12 : 1,
                opacity: phase === 'flash' ? 0 : 0.45,
              }}
              transition={{ duration: phase === 'flash' ? 0.3 : 1.4, ease: 'linear' }}
              className="pointer-events-none absolute h-[420px] w-[420px] border-2 border-[#00e5ff]"
            />
          )}

          {/* Full-screen impact flash on 5-star reveal */}
          <AnimatePresence>
            {phase === 'flash' && (
              <motion.div
                key="summon-flash"
                initial={{ opacity: 0.95 }}
                animate={{ opacity: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.36, ease: 'easeOut' }}
                className="pointer-events-none fixed inset-0 z-[60] bg-[#fff5cf]"
              />
            )}
          </AnimatePresence>

          {/* Pixel square spark burst on reveal */}
          {(phase === 'flash' || phase === 'reveal') && (
            <div aria-hidden className="pointer-events-none fixed inset-0 z-[55] flex items-center justify-center">
              {SPARK_VECTORS.map((s, idx) => (
                <motion.div
                  key={`${runId}-sp-${idx}`}
                  initial={{ x: 0, y: 0, opacity: 1, scale: 1.4, rotate: 0 }}
                  animate={{ x: s.dx, y: s.dy, opacity: 0, scale: 0.4, rotate: s.rot }}
                  transition={{ duration: 0.85, ease: [0.12, 0.9, 0.25, 1] }}
                  style={{
                    width: s.size,
                    height: s.size,
                    backgroundColor: s.color,
                    position: 'absolute',
                    boxShadow: `0 0 8px ${s.color}`,
                  }}
                />
              ))}
            </div>
          )}

          {/* Main Arcade Modal Container */}
          <motion.div
            key={`summon-card-${runId}`}
            initial={{ scale: 0.86, opacity: 0, y: 20 }}
            animate={
              phase === 'flash'
                ? { scale: [1.05, 0.96, 1.03, 1], x: [0, -10, 10, -6, 6, 0], y: [0, 6, -6, 0], opacity: 1 }
                : lockFlashA || lockFlashB
                  ? { scale: 1.02, x: [0, -6, 6, 0], y: 0, opacity: 1 }
                  : { scale: 1, x: 0, y: 0, opacity: 1 }
            }
            exit={{ scale: 0.88, opacity: 0 }}
            transition={{ duration: phase === 'flash' ? 0.34 : 0.24 }}
            className={`relative z-50 max-h-[92dvh] w-full max-w-2xl overflow-y-auto p-6 text-center sm:p-8 ${
              isRevealed || phase === 'flash' ? 'arcade-panel-gold' : 'arcade-panel-cyan'
            }`}
          >
            {/* Top-right controls */}
            <div className="absolute right-3 top-3 flex items-center gap-1.5">
              {!isRevealed && (
                <button
                  type="button"
                  onClick={jumpToReveal}
                  className="border-2 border-[#00e5ff] bg-[#0a1224] px-2.5 py-1 font-pixel text-[9px] uppercase text-[#00e5ff] hover:bg-[#00e5ff] hover:text-[#040710]"
                >
                  BỎ QUA »
                </button>
              )}
              {isRevealed && (
                <button
                  type="button"
                  onClick={() => setRunId((v) => v + 1)}
                  title="Quay lại animation"
                  className="flex items-center gap-1 border-2 border-[#00e5ff] bg-[#0a1224] px-2 py-1.5 font-pixel text-[9px] uppercase text-[#00e5ff] hover:bg-[#00e5ff] hover:text-[#040710]"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> QUAY LẠI
                </button>
              )}
              {onDismiss && (
                <button
                  type="button"
                  onClick={onDismiss}
                  className="border-2 border-[#ffd166]/60 bg-[#0a1224] p-1.5 text-slate-200 hover:border-[#ffd166] hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Phase Badge */}
            <div
              className={`mb-4 inline-flex items-center gap-2 border-2 px-4 py-1 font-pixel text-[10px] uppercase tracking-[0.18em] ${
                isRevealed || phase === 'flash'
                  ? 'border-[#ffd166] bg-[#ffd166]/15 text-[#ffd166]'
                  : phase === 'spinB'
                    ? 'border-[#ff2e74] bg-[#ff2e74]/15 text-[#ff2e74]'
                    : 'border-[#00e5ff] bg-[#00e5ff]/15 text-[#00e5ff]'
              }`}
            >
              <E7Icon id="bm" size={16} /> {statusLabel}
            </div>

            {/* Centerpiece: Pair Avatar + Title on reveal, Charge meter during spin */}
            <div className="my-3 flex min-h-[152px] flex-col items-center justify-center">
              {isRevealed ? (
                <motion.div
                  initial={{ scale: 1.55, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 280, damping: 16 }}
                  className="flex flex-col items-center"
                >
                  <div className="mb-2 flex items-center gap-1 font-pixel text-xs tracking-[0.28em] text-[#ffd166]">
                    ★ ★ ★ ★ ★
                  </div>
                  <div className="mb-3" style={{ boxShadow: `0 0 28px ${summon.pair.color}88` }}>
                    <HeroAvatar id={summon.pair.avatar} size={88} borderColor={summon.pair.color} />
                  </div>
                  <h2 className="pixel-glitch-title font-display text-3xl font-bold uppercase sm:text-4xl">
                    {summon.pair.name}
                  </h2>
                </motion.div>
              ) : (
                <div className="flex w-full max-w-md flex-col items-center gap-3">
                  <motion.div
                    animate={{ opacity: [0.55, 1, 0.55] }}
                    transition={{ repeat: Infinity, duration: phase === 'spinB' ? 0.35 : 0.7 }}
                    className="font-display text-3xl font-extrabold uppercase tracking-wider text-white sm:text-4xl"
                  >
                    {phase === 'charge'
                      ? 'ĐANG KÍCH HOẠT...'
                      : phase === 'spinA'
                        ? 'ĐANG QUAY PARTNER A'
                        : phase === 'spinB'
                          ? 'AI SẼ GHÉP CÙNG?'
                          : 'KẾT NỐI THÀNH CÔNG!'}
                  </motion.div>
                  {/* Hard-edged pixel progress bar */}
                  <div className="h-4 w-full border-2 border-[#223863] bg-[#040710] p-0.5">
                    <motion.div
                      initial={{ width: '4%' }}
                      animate={{
                        width:
                          phase === 'charge'
                            ? '20%'
                            : phase === 'spinA'
                              ? '52%'
                              : phase === 'spinB'
                                ? '88%'
                                : '100%',
                      }}
                      transition={{ duration: phase === 'spinB' ? 1.5 : 0.45, ease: 'easeOut' }}
                      className="h-full"
                      style={{
                        backgroundColor:
                          phase === 'spinB' ? '#ff2e74' : phase === 'flash' ? '#ffd166' : '#00e5ff',
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Partner A & B Roulette Slots */}
            <div className="relative mt-5 grid gap-4 sm:grid-cols-2">
              {/* Connecting pixel beam on flash/reveal */}
              {(phase === 'flash' || isRevealed) && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 hidden items-center justify-center sm:flex"
                >
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.25 }}
                    className="h-1 w-6 bg-[#ffd166]"
                    style={{ boxShadow: '0 0 12px #ffd166' }}
                  />
                </div>
              )}

              {/* Slot A */}
              <motion.div
                animate={
                  lockFlashA
                    ? { scale: [1.14, 1], y: [-6, 0] }
                    : isRevealed
                      ? { scale: 1 }
                      : { scale: 1 }
                }
                transition={{ duration: 0.26 }}
                style={{
                  borderColor: isRevealed
                    ? summon.pair.color
                    : isLockedA
                      ? '#00e5ff'
                      : '#223863',
                  boxShadow: isLockedA ? '0 4px 0 #040710, 0 0 18px rgba(0,229,255,0.28)' : '0 4px 0 #040710',
                }}
                className={`relative flex flex-col items-center overflow-hidden border-2 bg-[#071626] p-4 ${
                  lockFlashA ? 'bg-[#0c2d4a]' : ''
                }`}
              >
                <div className="mb-2 flex w-full items-center justify-between">
                  <span
                    className="font-pixel text-[9px] uppercase"
                    style={{ color: isRevealed ? summon.pair.color : '#00e5ff' }}
                  >
                    PARTNER A
                  </span>
                  <span
                    className={`border px-1.5 py-0.5 font-pixel text-[8px] uppercase ${
                      isLockedA
                        ? 'border-[#10e58f] bg-[#10e58f]/15 text-[#10e58f]'
                        : 'border-[#223863] bg-[#040710] text-slate-400'
                    }`}
                  >
                    {isLockedA ? '✓ LOCKED' : 'ROLLING'}
                  </span>
                </div>
                {displayA && (
                  <>
                    <div className={isSpinningA ? 'opacity-80' : ''}>
                      <HeroAvatar
                        id={isRevealed ? summon.playerA.avatar : displayA.avatar}
                        size={64}
                        borderColor={isRevealed ? summon.pair.color : isLockedA ? '#00e5ff' : '#223863'}
                      />
                    </div>
                    <div
                      className={`mt-2.5 w-full truncate font-display text-xl font-bold uppercase ${
                        isLockedA ? 'text-white' : 'text-[#00e5ff]'
                      }`}
                    >
                      {displayA.name}
                    </div>
                  </>
                )}
              </motion.div>

              {/* Slot B */}
              <motion.div
                animate={
                  lockFlashB
                    ? { scale: [1.14, 1], y: [-6, 0] }
                    : { scale: 1 }
                }
                transition={{ duration: 0.26 }}
                style={{
                  borderColor: isRevealed
                    ? summon.pair.color
                    : isLockedB
                      ? '#ff2e74'
                      : '#223863',
                  boxShadow: isLockedB ? '0 4px 0 #040710, 0 0 18px rgba(255,46,116,0.28)' : '0 4px 0 #040710',
                }}
                className={`relative flex flex-col items-center overflow-hidden border-2 bg-[#071626] p-4 ${
                  lockFlashB ? 'bg-[#360b21]' : ''
                }`}
              >
                <div className="mb-2 flex w-full items-center justify-between">
                  <span
                    className="font-pixel text-[9px] uppercase"
                    style={{ color: isRevealed ? summon.pair.color : '#ff2e74' }}
                  >
                    PARTNER B
                  </span>
                  <span
                    className={`border px-1.5 py-0.5 font-pixel text-[8px] uppercase ${
                      isLockedB
                        ? 'border-[#10e58f] bg-[#10e58f]/15 text-[#10e58f]'
                        : phase === 'spinB'
                          ? 'border-[#ff2e74] bg-[#ff2e74]/15 text-[#ff2e74]'
                          : 'border-[#223863] bg-[#040710] text-slate-400'
                    }`}
                  >
                    {isLockedB ? '✓ LOCKED' : 'ROLLING'}
                  </span>
                </div>
                {displayB && (
                  <>
                    <div className={isSpinningB ? 'opacity-80' : ''}>
                      <HeroAvatar
                        id={isRevealed ? summon.playerB.avatar : displayB.avatar}
                        size={64}
                        borderColor={isRevealed ? summon.pair.color : isLockedB ? '#ff2e74' : '#223863'}
                      />
                    </div>
                    <div
                      className={`mt-2.5 w-full truncate font-display text-xl font-bold uppercase ${
                        isLockedB ? 'text-white' : 'text-[#ff2e74]'
                      }`}
                    >
                      {displayB.name}
                    </div>
                  </>
                )}
              </motion.div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
