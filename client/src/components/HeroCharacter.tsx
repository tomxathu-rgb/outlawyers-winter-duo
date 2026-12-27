import { getAdaptiveTextColor, type E7IconId, type HeroAvatarId } from '../../../shared/types';
import { E7Icon, HeroAvatar } from './E7Assets';

export type CharacterMood = 'idle' | 'walk' | 'cheer' | 'panic' | 'attack' | 'dizzy' | 'fall';

interface HeroCharacterProps {
  avatar: HeroAvatarId;
  name?: string;
  bodyColor: string;
  borderColor?: string;
  size?: number; // head size in px (default 34)
  mood?: CharacterMood;
  facing?: 'left' | 'right';
  slot?: 'A' | 'B' | null;
  factionIcon?: E7IconId | null;
  isSelf?: boolean;
  isLeader?: boolean;
  hat?: 'santa' | 'crown' | 'none';
  emoteText?: string | null;
  statusTag?: string | null;
  statusColor?: string;
  compactTag?: boolean;
  showBody?: boolean;
  className?: string;
}

const MOOD_ANIM: Record<CharacterMood, string> = {
  idle: 'animate-chibi-idle',
  walk: 'animate-chibi-walk',
  cheer: 'animate-chibi-cheer',
  panic: 'animate-chibi-panic',
  attack: 'animate-chibi-attack',
  dizzy: 'animate-chibi-dizzy',
  fall: 'animate-chibi-fall',
};

/**
 * Full miniature animated Chibi RPG character (head + festive hat/crown + tinted winter cloak body + animated boots + shadow + emotes).
 * Replaces static square avatars so players visibly walk, hop, panic, attack, celebrate, or fall on every round stage!
 */
export function HeroCharacter({
  avatar,
  name,
  bodyColor,
  borderColor,
  size = 34,
  mood = 'idle',
  facing = 'right',
  slot = null,
  factionIcon = null,
  isSelf = false,
  isLeader = false,
  hat = 'santa',
  emoteText = null,
  statusTag = null,
  statusColor = '#ffd166',
  compactTag = false,
  showBody = true,
  className = '',
}: HeroCharacterProps) {
  const frameColor = borderColor ?? (isSelf ? '#ffffff' : bodyColor);
  const tagBg = isSelf ? '#ffd166' : bodyColor;
  const tagFg = getAdaptiveTextColor(tagBg);
  const bodyW = Math.round(size * 0.92);
  const bodyH = Math.round(size * 0.64);
  const effectiveHat = isLeader ? 'crown' : hat;
  const isWalking = mood === 'walk';

  return (
    <div className={`relative flex flex-col items-center select-none ${className}`}>
      {/* Emote Speech Bubble */}
      {emoteText && (
        <div
          className="mb-0.5 whitespace-nowrap border bg-[#040710]/95 px-1.5 py-0.5 font-pixel text-[10px] shadow-[0_2px_8px_rgba(0,0,0,0.85)]"
          style={{ borderColor: bodyColor, color: '#ffd166' }}
        >
          {emoteText}
        </div>
      )}

      {/* Status Pill above character (e.g. 🔥x3, 💣, ⚡ 4.2s) */}
      {statusTag && !emoteText && (
        <div
          className="mb-0.5 whitespace-nowrap border bg-[#040710]/95 px-1.5 py-[1px] font-pixel text-[9px] font-bold shadow"
          style={{ borderColor: statusColor, color: statusColor }}
        >
          {statusTag}
        </div>
      )}

      {/* Animated Chibi Figure */}
      <div className={`relative flex flex-col items-center ${MOOD_ANIM[mood]}`}>
        {/* Comic Mood Overlay Particles */}
        {mood === 'panic' && (
          <span className="pointer-events-none absolute -right-2.5 -top-2 z-20 text-[11px] drop-shadow">💦</span>
        )}
        {mood === 'dizzy' && (
          <span className="pointer-events-none absolute -top-3.5 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap font-pixel text-[9px] text-[#ffd166] drop-shadow">
            ✦ ✧ ✦
          </span>
        )}
        {mood === 'cheer' && (
          <span className="pointer-events-none absolute -top-3.5 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap text-[10px] drop-shadow">
            ✨🎉✨
          </span>
        )}

        {/* Santa Hat or Golden Leader Crown */}
        {effectiveHat === 'crown' && (
          <svg
            width={Math.round(size * 0.62)}
            height={Math.round(size * 0.34)}
            viewBox="0 0 18 10"
            shapeRendering="crispEdges"
            className="-mb-1 z-20 drop-shadow-[0_1px_4px_rgba(255,209,102,0.85)]"
          >
            <rect x="2" y="7" width="14" height="3" fill="#f59e0b" />
            <rect x="2" y="4" width="14" height="3" fill="#ffd166" />
            <rect x="2" y="1" width="3" height="4" fill="#ffd166" />
            <rect x="7" y="0" width="4" height="5" fill="#fff3b0" />
            <rect x="13" y="1" width="3" height="4" fill="#ffd166" />
            <rect x="8" y="5" width="2" height="2" fill="#ff2e74" />
          </svg>
        )}

        {effectiveHat === 'santa' && (
          <svg
            width={Math.round(size * 0.78)}
            height={Math.round(size * 0.36)}
            viewBox="0 0 22 10"
            shapeRendering="crispEdges"
            className="-mb-1 z-20 drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]"
            style={{ transform: facing === 'left' ? 'scaleX(-1)' : undefined }}
          >
            {/* Red Santa cap */}
            <rect x="5" y="4" width="11" height="3" fill="#ef4444" />
            <rect x="7" y="2" width="9" height="2" fill="#dc2626" />
            <rect x="11" y="0" width="6" height="2" fill="#ef4444" />
            <rect x="16" y="2" width="3" height="2" fill="#dc2626" />
            {/* White pom-pom */}
            <rect x="18" y="3" width="3" height="3" fill="#f8fafc" />
            {/* Fluffy white trim */}
            <rect x="3" y="7" width="14" height="3" fill="#f8fafc" />
            <rect x="4" y="9" width="12" height="1" fill="#cbd5e1" />
          </svg>
        )}

        {/* Chibi Head (E7 Hero Face) */}
        <div
          className="relative z-10"
          style={{
            boxShadow: `0 0 ${isSelf ? 16 : 9}px ${frameColor}99`,
          }}
        >
          <HeroAvatar
            id={avatar}
            size={size}
            borderColor={frameColor}
            className={isSelf ? 'ring-2 ring-[#ffd166]' : ''}
          />

          {/* Pair Slot A / B Micro Badge */}
          {slot && (
            <span
              style={{ backgroundColor: bodyColor, color: getAdaptiveTextColor(bodyColor) }}
              className="absolute -left-1.5 -top-1.5 flex h-4 w-4 items-center justify-center border border-[#040710] font-pixel text-[9px] font-bold"
            >
              {slot}
            </span>
          )}

          {/* Optional Faction Crest Badge */}
          {factionIcon && (
            <div className="absolute -bottom-1 -right-1 bg-[#040710] p-[1px]">
              <E7Icon id={factionIcon} size={12} />
            </div>
          )}
        </div>

        {/* Pixel RPG Chibi Winter Body + Scarf + Swinging Arms & Boots */}
        {showBody && (
          <div
            className="relative -mt-[2px] flex flex-col items-center"
            style={{ transform: facing === 'left' ? 'scaleX(-1)' : undefined }}
          >
            <svg
              width={bodyW}
              height={bodyH}
              viewBox="0 0 24 16"
              shapeRendering="crispEdges"
              className="overflow-visible drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]"
            >
              {/* Festive winter scarf */}
              <rect x="5" y="0" width="14" height="3" fill="#ffffff" />
              <rect x="6" y="1" width="12" height="1" fill="#ff2e74" />
              <rect x="16" y="2" width="3" height="4" fill="#ff2e74" />

              {/* Left & Right arms (wave up if cheering/panicking!) */}
              <rect
                x="2"
                y={mood === 'cheer' || mood === 'panic' ? '0' : '3'}
                width="3"
                height="5"
                fill={bodyColor}
              />
              <rect
                x="2"
                y={mood === 'cheer' || mood === 'panic' ? '-1' : '7'}
                width="3"
                height="2"
                fill="#f8fafc"
              />
              <rect
                x="19"
                y={mood === 'cheer' || mood === 'panic' || mood === 'attack' ? '0' : '3'}
                width="3"
                height="5"
                fill={bodyColor}
              />
              <rect
                x="19"
                y={mood === 'cheer' || mood === 'panic' || mood === 'attack' ? '-1' : '7'}
                width="3"
                height="2"
                fill="#f8fafc"
              />

              {/* Winter Adventurer Tunic / Cloak */}
              <rect x="5" y="3" width="14" height="8" fill={bodyColor} />
              {/* Shading & Golden Belt */}
              <rect x="5" y="3" width="2" height="8" fill="#040710" opacity="0.28" />
              <rect x="17" y="3" width="2" height="8" fill="#040710" opacity="0.28" />
              <rect x="5" y="7" width="14" height="2" fill="#0f172a" />
              <rect x="10" y="7" width="4" height="2" fill="#ffd166" />
              {/* White fur trim at hem */}
              <rect x="5" y="10" width="14" height="1" fill="#e2e8f0" opacity="0.9" />

              {/* Tiny Sword Glint when attacking */}
              {mood === 'attack' && (
                <g>
                  <rect x="21" y="-4" width="2" height="7" fill="#e0f2fe" />
                  <rect x="20" y="2" width="4" height="1" fill="#ffd166" />
                </g>
              )}

              {/* Animated Boots */}
              <g className={isWalking ? 'animate-foot-l' : ''}>
                <rect x="6" y="11" width="4" height="4" fill="#1e293b" />
                <rect x="6" y="14" width="5" height="2" fill="#0f172a" />
              </g>
              <g className={isWalking ? 'animate-foot-r' : ''}>
                <rect x="14" y="11" width="4" height="4" fill="#1e293b" />
                <rect x="14" y="14" width="5" height="2" fill="#0f172a" />
              </g>
            </svg>

            {/* Snow Dust Puff when running */}
            {isWalking && (
              <div className="pointer-events-none absolute -left-2 bottom-0 flex gap-0.5 opacity-80">
                <span className="h-1.5 w-1.5 bg-[#e0f2fe]" />
                <span className="h-1 w-1 bg-[#bae6fd]" />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Ground Contact Shadow */}
      <div
        className="pointer-events-none -mt-0.5 bg-black/55"
        style={{
          width: Math.round(size * 0.9),
          height: 4,
          opacity: mood === 'fall' ? 0 : 0.7,
        }}
      />

      {/* Name Plate */}
      {name && (
        <div
          style={{ backgroundColor: tagBg, color: tagFg }}
          className={`mt-0.5 max-w-[92px] truncate px-1.5 py-[1px] font-bold shadow-[0_2px_4px_rgba(0,0,0,0.85)] ${
            compactTag ? 'text-[8px]' : 'text-[9px]'
          }`}
        >
          {name}
        </div>
      )}
    </div>
  );
}
