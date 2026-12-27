import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import type { SummonRevealPayload } from '../../../shared/types';
import { E7Icon, HeroAvatar } from './E7Assets';

export function SummonModal({ summon, onDismiss }: { summon: SummonRevealPayload | null; onDismiss?: () => void }) {
  return (
    <AnimatePresence>
      {summon && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-[#040710]/90 p-4">
          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.88, opacity: 0 }} className="arcade-panel-gold relative w-full max-w-2xl p-8 text-center">
            {onDismiss && (
              <button onClick={onDismiss} className="absolute right-3 top-3 border border-[#ffd166]/40 bg-[#0a1224] p-1.5 text-slate-300">
                <X className="h-5 w-5" />
              </button>
            )}
            <div className="mb-3 inline-flex items-center gap-2 border border-[#ffd166] bg-[#ffd166]/15 px-4 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#ffd166]">
              <E7Icon id="bm" size={18} /> COVENANT SUMMON // 5-STAR
            </div>
            <div className="my-4 flex justify-center">
              <HeroAvatar id={summon.pair.avatar} size={92} borderColor={summon.pair.color} />
            </div>
            <h2 className="pixel-glitch-title font-display text-4xl font-bold uppercase">{summon.pair.name}</h2>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div style={{ borderColor: summon.pair.color }} className="flex flex-col items-center border-2 bg-[#071626] p-4">
                <HeroAvatar id={summon.playerA.avatar} size={62} borderColor={summon.pair.color} />
                <div className="mt-2 text-[10px] font-bold uppercase" style={{ color: summon.pair.color }}>PARTNER A</div>
                <div className="font-display text-xl font-bold text-white">{summon.playerA.name}</div>
              </div>
              <div style={{ borderColor: summon.pair.color }} className="flex flex-col items-center border-2 bg-[#071626] p-4">
                <HeroAvatar id={summon.playerB.avatar} size={62} borderColor={summon.pair.color} />
                <div className="mt-2 text-[10px] font-bold uppercase" style={{ color: summon.pair.color }}>PARTNER B</div>
                <div className="font-display text-xl font-bold text-white">{summon.playerB.name}</div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
