import { Clock, Flame } from 'lucide-react';
import { useCountdownDetailed } from '../lib/useCountdown';

interface CountdownHUDProps {
  endsAt: number | null;
  startedAt?: number | null;
  durationSec?: number | null;
  serverTime?: number;
  label?: string;
  idleLabel?: string;
  size?: 'compact' | 'normal' | 'hero';
  className?: string;
}

function formatClock(sec: number): string {
  if (sec >= 60) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  }
  return `${sec}S`;
}

export function CountdownHUD({
  endsAt,
  startedAt = null,
  durationSec = null,
  serverTime,
  label = 'THỜI GIAN',
  idleLabel,
  size = 'normal',
  className = '',
}: CountdownHUDProps) {
  const { remainingSec, progress, active } = useCountdownDetailed(endsAt, startedAt, durationSec, serverTime);

  if (!endsAt) {
    if (!idleLabel) return null;
    return (
      <div className={`border-2 border-[#223863] bg-[#040710]/90 px-3 py-1.5 text-xs font-bold uppercase text-slate-300 ${className}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-slate-400">
            <Clock className="h-3.5 w-3.5" /> {label}
          </span>
          <span className="font-pixel text-[11px] text-[#ffd166]">{idleLabel}</span>
        </div>
      </div>
    );
  }

  const urgent = active && remainingSec <= 5;
  const warning = active && remainingSec <= 10 && remainingSec > 5;
  const barColor = urgent ? '#ff2e74' : warning ? '#ffd166' : '#00e5ff';
  const borderColor = urgent ? '#ff2e74' : warning ? '#ffd166' : '#00e5ff';

  if (size === 'compact') {
    return (
      <div
        className={`relative overflow-hidden border-2 bg-[#040710] px-2.5 py-1 ${urgent ? 'animate-urgent-pulse' : ''} ${className}`}
        style={{ borderColor }}
      >
        <div className="relative z-10 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-slate-300">
            {urgent ? <Flame className="h-3 w-3 text-[#ff2e74]" /> : <Clock className="h-3 w-3 text-[#00e5ff]" />}
            {label}
          </span>
          <span className="font-pixel text-sm tabular-nums" style={{ color: urgent ? '#ff2e74' : warning ? '#ffd166' : '#ffffff' }}>
            {active ? formatClock(remainingSec) : 'HẾT GIỜ'}
          </span>
        </div>
        <div className="mt-1 h-1.5 w-full bg-white/10">
          <div
            className="h-full transition-[width] duration-100"
            style={{ width: `${Math.round(progress * 100)}%`, backgroundColor: barColor }}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden border-2 bg-[#040710]/95 ${
        size === 'hero' ? 'px-3.5 py-2' : 'px-3 py-1.5'
      } ${urgent ? 'animate-urgent-pulse' : ''} ${className}`}
      style={{
        borderColor,
        boxShadow: urgent ? '0 0 24px rgba(255,46,116,0.55)' : `0 0 14px ${barColor}33`,
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {urgent ? (
            <Flame className="h-4 w-4 shrink-0 text-[#ff2e74]" />
          ) : (
            <Clock className="h-4 w-4 shrink-0 text-[#00e5ff]" />
          )}
          <span className="truncate text-[11px] font-extrabold uppercase tracking-wider text-slate-200">{label}</span>
          {urgent && (
            <span className="shrink-0 bg-[#ff2e74] px-1.5 py-0.5 font-pixel text-[8px] text-white">SẮP HẾT GIỜ!</span>
          )}
        </div>
        <div
          className={`shrink-0 font-pixel tabular-nums leading-none ${size === 'hero' ? 'text-xl xl:text-2xl' : 'text-base sm:text-lg'}`}
          style={{ color: urgent ? '#ff2e74' : warning ? '#ffd166' : '#ffffff' }}
        >
          {active ? formatClock(remainingSec) : '0S'}
        </div>
      </div>
      <div className={`mt-1.5 w-full overflow-hidden bg-white/10 ${size === 'hero' ? 'h-2.5' : 'h-1.5'}`}>
        <div
          className="h-full transition-[width] duration-100"
          style={{
            width: `${Math.round(progress * 100)}%`,
            background: urgent
              ? 'linear-gradient(90deg, #ff2e74, #ff7a59)'
              : warning
              ? 'linear-gradient(90deg, #ff9f1c, #ffd166)'
              : 'linear-gradient(90deg, #00e5ff, #10e58f)',
          }}
        />
      </div>
    </div>
  );
}

export function UrgentCountdownOverlay({ remainingSec, active }: { remainingSec: number; active: boolean }) {
  if (!active || remainingSec <= 0 || remainingSec > 5) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center">
      <div
        key={remainingSec}
        className="animate-burst-pop font-pixel text-[92px] font-bold text-[#ff2e74]/25 drop-shadow-[0_0_32px_rgba(255,46,116,0.6)] sm:text-[130px]"
      >
        {remainingSec}
      </div>
    </div>
  );
}
