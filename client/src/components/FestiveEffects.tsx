import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ToastNotification } from '../../../shared/types';
import { E7Icon, SkystoneText } from './E7Assets';

const BULB_COLORS = ['#ff2e74', '#ffd166', '#10e58f', '#00e5ff', '#ff7a59', '#c084fc'];

/** Warm twinkling Christmas fairy lights garland */
export function ChristmasGarland({ count = 22 }: { count?: number }) {
  return (
    <div className="pointer-events-none relative z-20 flex h-5 w-full items-start justify-between overflow-hidden px-2">
      <div className="absolute inset-x-0 top-1 h-[2px] bg-gradient-to-r from-[#10b981]/50 via-[#ffd166]/60 to-[#10b981]/50" />
      {Array.from({ length: count }, (_, i) => {
        const col = BULB_COLORS[i % BULB_COLORS.length];
        return (
          <div key={i} className="relative flex flex-col items-center">
            <span className="h-1.5 w-[2px] bg-[#1e3a2f]" />
            <span
              style={{
                backgroundColor: col,
                boxShadow: `0 0 10px ${col}, 0 0 18px ${col}`,
                animationDelay: `${(i % 6) * 280}ms`,
              }}
              className="animate-garland-blink h-2.5 w-2.5 border border-white/60"
            />
          </div>
        );
      })}
    </div>
  );
}

/** Full-stage explosive celebration / shock banner for dramatic game moments */
export function ExplosionBanner({ toast }: { toast: ToastNotification | null }) {
  const [visibleToast, setVisibleToast] = useState<ToastNotification | null>(null);

  useEffect(() => {
    if (!toast) {
      setVisibleToast(null);
      return;
    }
    // Show explosive center-stage overlay on high-drama events
    const isExplosive =
      toast.kind === 'dual' ||
      toast.kind === 'er' ||
      toast.kind === 'danger' ||
      toast.sfx === 'boom' ||
      toast.sfx === 'victory' ||
      toast.sfx === 'shatter' ||
      toast.title.includes('CƯỚP ĐIỂM') ||
      toast.title.includes('CHƯỚNG NGẠI VẬT') ||
      toast.title.includes('BÙNG NỔ');
    if (!isExplosive) return;

    setVisibleToast(toast);
    const t = setTimeout(() => setVisibleToast((cur) => (cur?.id === toast.id ? null : cur)), 2800);
    return () => clearTimeout(t);
  }, [toast?.id]);

  const accent =
    visibleToast?.kind === 'dual' || visibleToast?.kind === 'success'
      ? '#ffd166'
      : visibleToast?.kind === 'er' || visibleToast?.kind === 'danger'
      ? '#ff2e74'
      : '#00e5ff';

  const iconId =
    visibleToast?.kind === 'dual'
      ? 'legend'
      : visibleToast?.kind === 'er' || visibleToast?.kind === 'danger'
      ? 'fire'
      : 'arky';

  return (
    <AnimatePresence>
      {visibleToast && (
        <motion.div
          key={visibleToast.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center px-4"
        >
          {/* Radial energy flash */}
          <motion.div
            initial={{ scale: 0.4, opacity: 0.9 }}
            animate={{ scale: 1.6, opacity: 0 }}
            transition={{ duration: 0.75, ease: 'easeOut' }}
            className="absolute h-72 w-72"
            style={{
              background: `radial-gradient(circle, ${accent}66 0%, transparent 70%)`,
            }}
          />

          {/* Confetti firework burst */}
          <div className="absolute inset-0 overflow-hidden">
            {Array.from({ length: 28 }, (_, i) => (
              <span
                key={i}
                style={{
                  left: `${4 + (i * 3.4) % 92}%`,
                  top: `${(i % 3) * 8}%`,
                  backgroundColor: BULB_COLORS[i % BULB_COLORS.length],
                  ['--drift-x' as string]: `${((i % 7) - 3) * 34}px`,
                  animationDelay: `${(i % 8) * 55}ms`,
                }}
                className="animate-confetti absolute h-3 w-3"
              />
            ))}
          </div>

          <motion.div
            initial={{ scale: 0.65, y: 24, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 1.08, y: -16, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 22 }}
            className="relative max-w-2xl border-4 bg-[#040710]/95 px-8 py-5 text-center shadow-[0_0_50px_rgba(0,0,0,0.9)]"
            style={{ borderColor: accent, boxShadow: `0 0 42px ${accent}55, 0 8px 0 #02040a` }}
          >
            <div className="mb-2 flex items-center justify-center gap-3">
              <E7Icon id={iconId} size={42} />
              <div className="pixel-glitch-title font-display text-3xl font-extrabold uppercase sm:text-4xl">
                <SkystoneText text={visibleToast.title} iconSize={28} />
              </div>
              <E7Icon id={iconId} size={42} />
            </div>
            {visibleToast.message && (
              <div className="font-display text-base font-bold text-white sm:text-xl">
                <SkystoneText text={visibleToast.message} iconSize={18} />
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
