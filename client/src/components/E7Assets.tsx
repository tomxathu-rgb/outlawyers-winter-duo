import { Fragment } from 'react';
import { ROUND_NPC_HOST, type E7IconId, type GuildCrestId, type HeroAvatarId, type NpcId, type RoundType } from '../../../shared/types';
import { E7Icon } from './E7Icon';

export { E7Icon, rankIndexToIcon } from './E7Icon';

/** Inline Skystone icon replacing text "SS" — tight horizontal crop so it sits snug next to numbers */
export function SSIcon({ size = 14, className = '' }: { size?: number; className?: string }) {
  return <E7Icon id="skystone" size={size} className={`ml-[1px] inline-block align-[-2px] ${className}`} />;
}

/** Renders text where any standalone "SS" currency unit is replaced with the Skystone icon */
export function SkystoneText({
  text,
  iconSize = 14,
  className = '',
}: {
  text: string;
  iconSize?: number;
  className?: string;
}) {
  const parts = text.split(/(\s*\bSS\b)/g);
  return (
    <span className={className}>
      {parts.map((part, i) =>
        /^\s*SS$/.test(part) ? (
          <SSIcon key={i} size={iconSize} className="ml-[2px]" />
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      )}
    </span>
  );
}

export function NpcAvatar({
  id,
  size = 52,
  borderColor = '#ffd166',
  className = '',
}: {
  id: NpcId;
  size?: number;
  borderColor?: string;
  className?: string;
}) {
  const isWide = id === 'arky';
  return (
    <div
      style={{ width: size, height: size, borderColor }}
      className={`shrink-0 overflow-hidden border-2 bg-[#071226] shadow-[0_3px_12px_rgba(0,0,0,0.8)] ${className}`}
    >
      <img
        src={`/e7/npcs/${id}.png`}
        alt={id}
        className={`h-full w-full contrast-[1.04] ${isWide ? 'object-contain p-0.5' : 'object-cover object-top'}`}
        draggable={false}
      />
    </div>
  );
}

export function RoundNpcBanner({
  round,
  compact = false,
}: {
  round: RoundType;
  compact?: boolean;
}) {
  const info = ROUND_NPC_HOST[round];
  if (!info) return null;
  return (
    <div className={`flex items-center gap-2.5 border-2 border-[#ffd166]/60 bg-[#071226]/92 ${compact ? 'px-2 py-1' : 'px-3 py-1.5'}`}>
      <NpcAvatar id={info.npc} size={compact ? 28 : 34} borderColor="#ffd166" />
      <div className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="font-pixel text-[9px] uppercase text-[#ffd166]">{info.name}</span>
        <span className="truncate text-xs font-bold text-slate-200">"{info.quote}"</span>
      </div>
    </div>
  );
}

export function GuildCrest({
  id,
  size = 28,
  className = '',
}: {
  id: GuildCrestId;
  size?: number;
  className?: string;
}) {
  return (
    <img
      src={`/e7/crests/${id}.png`}
      alt={id}
      width={size}
      height={size}
      style={{ width: size, height: size }}
      className={`inline-block shrink-0 object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)] ${className}`}
      draggable={false}
    />
  );
}

export function HeroAvatar({
  id,
  size = 48,
  borderColor = '#00e5ff',
  className = '',
}: {
  id: HeroAvatarId | string;
  size?: number;
  borderColor?: string;
  className?: string;
}) {
  const isArky = id === 'arky';
  const src = isArky ? '/e7/icons/arky.png' : `/e7/faces/${id}.png`;
  return (
    <div
      style={{ width: size, height: size, borderColor }}
      className={`shrink-0 overflow-hidden border-2 bg-[#071226] shadow-[0_3px_10px_rgba(0,0,0,0.75)] ${className}`}
    >
      <img
        src={src}
        alt={id}
        className={`h-full w-full contrast-[1.04] ${isArky ? 'object-contain p-0.5' : 'object-cover object-top'}`}
        draggable={false}
      />
    </div>
  );
}

export type { E7IconId };
