import { useEffect, useMemo, useRef, useState } from 'react';
import { Crown, Lock, MessageSquare, Send, ShieldCheck, Swords, Flame, Sparkles } from 'lucide-react';
import type { ClientGameState, SplitStealChoice, SplitStealOutcome } from '../../../shared/types';
import { CountdownHUD } from './CountdownHUD';
import { E7Icon, HeroAvatar } from './E7Assets';
import { HeroCharacter, type CharacterMood } from './HeroCharacter';
import { PxEmoji } from './PxEmoji';

const PHASE_STEPS = [
  { id: 'SETUP', num: '01', label: 'GIỚI THIỆU' },
  { id: 'DEBATING', num: '02', label: 'TRANH LUẬN' },
  { id: 'DECIDING', num: '03', label: 'CHỐT BÍ MẬT' },
  { id: 'REVEALED', num: '04', label: 'MỞ HỘP' },
] as const;

const CROWD_QUICK_EMOJIS = ['🔥', '🗡️', '🤝', '😱', '😂', '💀', '👑', '🎉'];

function getStepIndex(status: ClientGameState['splitSteal']['runtime']['status']): number {
  if (status === 'SETUP') return 0;
  if (status === 'DEBATING') return 1;
  if (status === 'DECIDING' || status === 'LOCKED') return 2;
  return 3;
}

function getSlotPrizeTag(
  slot: 'A' | 'B',
  outcome: SplitStealOutcome | null,
  choices?: { A: SplitStealChoice | null; B: SplitStealChoice | null }
): { text: string; cls: string } | null {
  if (!outcome || !choices) return null;
  if (outcome === 'BOTH_SPLIT') {
    return { text: '🏆 NHẬN 50% PHẦN THƯỞNG', cls: 'border-[#10e58f] bg-[#10e58f]/20 text-[#10e58f]' };
  }
  if (outcome === 'BOTH_STEAL') {
    return { text: '💀 TRẮNG TAY 0% (GIVEAWAY)', cls: 'border-[#ff2e74] bg-[#ff2e74]/20 text-[#ff2e74]' };
  }
  const myPick = choices[slot];
  if (myPick === 'STEAL') {
    return { text: '🔥 CƯỚP TRỌN 100% PHẦN THƯỞNG!', cls: 'border-[#f97316] bg-[#f97316]/25 text-[#ffd166]' };
  }
  return { text: '💔 BỊ PHẢN BỘI — 0%', cls: 'border-[#ff2e74] bg-[#ff2e74]/20 text-[#ff8fb4]' };
}

/**
 * Animated Retro Pixel-Art Grand Gift Box that reacts to every Split/Steal phase & outcome!
 */
function AnimatedGiftBox({
  status,
  outcome,
}: {
  status: ClientGameState['splitSteal']['runtime']['status'];
  outcome: SplitStealOutcome | null;
}) {
  const isRumbling = status === 'DECIDING' || status === 'LOCKED';
  const isRevealed = status === 'REVEALED';
  const isFireSteal = isRevealed && outcome === 'ONE_STEAL';
  const isBothSplit = isRevealed && outcome === 'BOTH_SPLIT';
  const isBothSteal = isRevealed && outcome === 'BOTH_STEAL';

  const boxAnim = isRumbling
    ? 'animate-gift-rumble'
    : isBothSteal
    ? 'animate-chaos-glitch'
    : isFireSteal
    ? 'animate-arena-shake'
    : 'animate-gift-float';

  const frameCls = isFireSteal
    ? 'border-[#f97316] bg-[#2a0c04] shadow-[0_0_36px_rgba(249,115,22,0.75)]'
    : isBothSplit
    ? 'border-[#10e58f] bg-[#062418] shadow-[0_0_36px_rgba(16,229,143,0.65)]'
    : isBothSteal
    ? 'border-[#ff2e74] bg-[#280614] shadow-[0_0_36px_rgba(255,46,116,0.75)]'
    : 'border-[#ffd166] bg-[#1e1307] shadow-[0_0_26px_rgba(255,209,102,0.38)]';

  return (
    <div className={`relative my-2.5 flex h-28 w-32 items-center justify-center border-2 transition-all ${frameCls}`}>
      {/* Radiant light beam when BOTH_SPLIT */}
      {isBothSplit && (
        <div
          className="pointer-events-none absolute -top-6 left-1/2 h-24 w-24 -translate-x-1/2 opacity-80"
          style={{
            background: 'radial-gradient(circle at 50% 80%, rgba(255,209,102,0.75) 0%, rgba(16,229,143,0.35) 45%, transparent 72%)',
          }}
        />
      )}

      {/* Blazing fire aura when ONE_STEAL */}
      {isFireSteal && (
        <div
          className="pointer-events-none absolute -inset-2 opacity-90"
          style={{
            background: 'radial-gradient(circle at 50% 65%, rgba(255,209,102,0.6) 0%, rgba(249,115,22,0.5) 42%, rgba(255,46,116,0.28) 72%, transparent 90%)',
          }}
        />
      )}

      {/* Twinkling Pixel Sparkles around the Gift Box */}
      <span className="animate-gift-sparkle pointer-events-none absolute left-2 top-2 h-2 w-2 bg-[#ffd166]" style={{ animationDelay: '0ms' }} />
      <span className="animate-gift-sparkle pointer-events-none absolute right-2 top-3 h-1.5 w-1.5 bg-[#00e5ff]" style={{ animationDelay: '350ms' }} />
      <span className="animate-gift-sparkle pointer-events-none absolute bottom-2 left-3 h-1.5 w-1.5 bg-[#ff2e74]" style={{ animationDelay: '700ms' }} />
      <span className="animate-gift-sparkle pointer-events-none absolute bottom-3 right-2 h-2 w-2 bg-[#10e58f]" style={{ animationDelay: '1050ms' }} />

      {/* Pixel-Art Grand Christmas Gift Box SVG */}
      <div className={`relative z-10 ${boxAnim}`}>
        <svg width="78" height="72" viewBox="0 0 32 30" shapeRendering="crispEdges">
          {/* Blazing pixel flames erupting when ONE_STEAL */}
          {isFireSteal && (
            <g>
              <rect x="6" y="1" width="3" height="6" fill="#ff2e74" />
              <rect x="11" y="0" width="4" height="8" fill="#f97316" />
              <rect x="17" y="1" width="4" height="7" fill="#f97316" />
              <rect x="23" y="2" width="3" height="5" fill="#ff2e74" />
              <rect x="13" y="3" width="6" height="5" fill="#ffd166" />
              <rect x="15" y="5" width="2" height="3" fill="#fffbeb" />
            </g>
          )}

          {/* Golden stars erupting when BOTH_SPLIT */}
          {isBothSplit && (
            <g>
              <rect x="7" y="2" width="2" height="2" fill="#ffd166" />
              <rect x="15" y="0" width="2" height="4" fill="#fffbeb" />
              <rect x="14" y="1" width="4" height="2" fill="#ffd166" />
              <rect x="23" y="2" width="2" height="2" fill="#10e58f" />
            </g>
          )}

          {/* Shattered cracks / shards when BOTH_STEAL */}
          {isBothSteal ? (
            <g>
              {/* Left broken half */}
              <rect x="2" y="12" width="11" height="14" fill="#9f1239" />
              <rect x="6" y="12" width="3" height="14" fill="#ffd166" />
              <rect x="1" y="7" width="11" height="4" fill="#e11d48" />
              {/* Right broken half tilted away */}
              <rect x="19" y="13" width="11" height="13" fill="#881337" />
              <rect x="23" y="13" width="3" height="13" fill="#ffd166" />
              <rect x="20" y="8" width="11" height="4" fill="#be123c" />
              {/* Jagged explosion core */}
              <rect x="14" y="9" width="4" height="14" fill="#ff2e74" />
              <rect x="15" y="12" width="2" height="8" fill="#ffd166" />
              <rect x="12" y="4" width="2" height="3" fill="#ff2e74" />
              <rect x="19" y="3" width="2" height="3" fill="#ffd166" />
            </g>
          ) : (
            <>
              {/* Gift Box Base */}
              <rect x="4" y="13" width="24" height="15" fill={isFireSteal ? '#be123c' : '#b91c1c'} />
              <rect x="4" y="13" width="3" height="15" fill="#7f1d1d" />
              <rect x="25" y="13" width="3" height="15" fill="#7f1d1d" />
              {/* Vertical Gold Ribbon */}
              <rect x="14" y="13" width="4" height="15" fill="#ffd166" />
              <rect x="15" y="13" width="2" height="15" fill="#fff3b0" />
              {/* Horizontal Gold Trim */}
              <rect x="4" y="19" width="24" height="2" fill="#ffd166" />

              {/* Animated Lid + Bow */}
              <g className={isRevealed ? 'animate-gift-lid-pop' : ''}>
                {/* Ribbon Bow */}
                <rect x="9" y="4" width="5" height="4" fill="#ffd166" />
                <rect x="18" y="4" width="5" height="4" fill="#ffd166" />
                <rect x="10" y="5" width="3" height="2" fill="#fff3b0" />
                <rect x="19" y="5" width="3" height="2" fill="#fff3b0" />
                <rect x="14" y="5" width="4" height="3" fill="#f59e0b" />
                {/* Lid */}
                <rect x="2" y="8" width="28" height="5" fill="#ef4444" />
                <rect x="2" y="12" width="28" height="1" fill="#7f1d1d" />
                <rect x="14" y="8" width="4" height="5" fill="#ffd166" />
                <rect x="15" y="8" width="2" height="5" fill="#fff3b0" />
              </g>
            </>
          )}
        </svg>
      </div>
    </div>
  );
}

/**
 * Explosive Outcome Particle Overlay (different signature spectacle for BOTH_SPLIT, ONE_STEAL, BOTH_STEAL)
 */
function OutcomeExplosionOverlay({ outcome }: { outcome: SplitStealOutcome }) {
  if (outcome === 'ONE_STEAL') {
    // BLAZING FIRE & BETRAYAL EXPLOSION!
    return (
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        {/* Initial fiery betrayal flash */}
        <div
          className="animate-betrayal-flash absolute inset-0"
          style={{
            background: 'radial-gradient(circle at 50% 50%, rgba(255,209,102,0.85) 0%, rgba(249,115,22,0.7) 45%, rgba(255,46,116,0.55) 100%)',
          }}
        />
        {/* Expanding fire shockwaves */}
        <div className="animate-bomb-shockwave absolute left-1/2 top-1/2 h-44 w-44 border-4 border-[#f97316]" />
        <div
          className="animate-bomb-shockwave absolute left-1/2 top-1/2 h-32 w-32 border-4 border-[#ffd166]"
          style={{ animationDelay: '140ms' }}
        />
        {/* Rising blazing embers & pixel flames across the bottom edge */}
        {Array.from({ length: 28 }, (_, i) => {
          const colors = ['#ff2e74', '#f97316', '#ffd166', '#ef4444', '#fff3b0'];
          return (
            <span
              key={i}
              style={{
                left: `${2 + (i * 3.55) % 96}%`,
                bottom: `${(i % 4) * 6}px`,
                width: `${i % 3 === 0 ? 10 : 7}px`,
                height: `${i % 3 === 0 ? 10 : 7}px`,
                backgroundColor: colors[i % colors.length],
                ['--fx' as string]: `${((i % 7) - 3) * 26}px`,
                ['--fy' as string]: `${-130 - (i % 5) * 45}px`,
                ['--fdur' as string]: `${0.95 + (i % 5) * 0.22}s`,
                animationDelay: `${(i % 8) * 110}ms`,
              }}
              className="animate-fire-ember absolute shadow-[0_0_10px_rgba(249,115,22,0.9)]"
            />
          );
        })}
        {/* Bottom blazing glow strip */}
        <div
          className="absolute inset-x-0 bottom-0 h-20 opacity-65"
          style={{
            background: 'linear-gradient(to top, rgba(249,115,22,0.65), rgba(255,46,116,0.28), transparent)',
          }}
        />
      </div>
    );
  }

  if (outcome === 'BOTH_SPLIT') {
    // GOLDEN VICTORY FIREWORKS & CONFETTI!
    const bursts = [
      { left: '22%', top: '26%', delay: '0ms' },
      { left: '78%', top: '24%', delay: '280ms' },
      { left: '50%', top: '18%', delay: '520ms' },
    ];
    return (
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        <div
          className="animate-betrayal-flash absolute inset-0"
          style={{
            background: 'radial-gradient(circle at 50% 45%, rgba(255,209,102,0.65) 0%, rgba(16,229,143,0.35) 55%, transparent 100%)',
          }}
        />
        {bursts.map((b, bi) => (
          <div key={bi} style={{ left: b.left, top: b.top }} className="absolute">
            {Array.from({ length: 12 }, (_, si) => {
              const angle = (si / 12) * Math.PI * 2;
              const dist = 56 + (si % 3) * 22;
              const sx = Math.round(Math.cos(angle) * dist);
              const sy = Math.round(Math.sin(angle) * dist);
              const colors = ['#ffd166', '#10e58f', '#00e5ff', '#fff3b0'];
              return (
                <span
                  key={si}
                  style={{
                    backgroundColor: colors[(si + bi) % colors.length],
                    ['--sx' as string]: `${sx}px`,
                    ['--sy' as string]: `${sy}px`,
                    animationDelay: `${parseInt(b.delay, 10) + (si % 3) * 60}ms`,
                  }}
                  className="animate-firework-spark absolute h-2 w-2 shadow-[0_0_8px_rgba(255,209,102,0.9)]"
                />
              );
            })}
          </div>
        ))}
        {/* Confetti shower */}
        {Array.from({ length: 24 }, (_, i) => (
          <span
            key={i}
            style={{
              left: `${3 + i * 4}%`,
              top: '-6px',
              backgroundColor: ['#ffd166', '#10e58f', '#00e5ff', '#ff2e74', '#fff3b0'][i % 5],
              ['--drift-x' as string]: `${((i % 7) - 3) * 28}px`,
              animationDelay: `${(i % 8) * 90}ms`,
            }}
            className="animate-confetti absolute h-2.5 w-2.5"
          />
        ))}
      </div>
    );
  }

  // BOTH_STEAL — CHAOTIC NUCLEAR IMPLOSION & GIVEAWAY SHOCKWAVE!
  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
      <div
        className="animate-betrayal-flash absolute inset-0"
        style={{
          background: 'radial-gradient(circle at 50% 50%, rgba(255,46,116,0.85) 0%, rgba(168,85,247,0.5) 50%, transparent 100%)',
        }}
      />
      <div className="animate-bomb-shockwave absolute left-1/2 top-1/2 h-48 w-48 border-4 border-[#ff2e74]" />
      <div
        className="animate-bomb-shockwave absolute left-1/2 top-1/2 h-36 w-36 border-4 border-[#a855f7]"
        style={{ animationDelay: '160ms' }}
      />
      {Array.from({ length: 18 }, (_, i) => {
        const angle = (i / 18) * Math.PI * 2;
        const dist = 90 + (i % 4) * 35;
        return (
          <span
            key={i}
            style={{
              left: '50%',
              top: '48%',
              backgroundColor: i % 3 === 0 ? '#ff2e74' : i % 3 === 1 ? '#ffd166' : '#a855f7',
              ['--sx' as string]: `${Math.round(Math.cos(angle) * dist)}px`,
              ['--sy' as string]: `${Math.round(Math.sin(angle) * dist)}px`,
              animationDelay: `${(i % 5) * 80}ms`,
            }}
            className="animate-firework-spark absolute h-2.5 w-2.5"
          />
        );
      })}
    </div>
  );
}

export function SplitStealStage({
  state,
  compact = false,
  selfPlayerId = null,
  canMoveCrowd = false,
  onMove,
  canComment = false,
  onComment,
}: {
  state: ClientGameState;
  compact?: boolean;
  selfPlayerId?: string | null;
  canMoveCrowd?: boolean;
  onMove?: (x: number, y: number) => void;
  canComment?: boolean;
  onComment?: (text: string) => Promise<void> | void;
}) {
  const ss = state.splitSteal.runtime;
  const cfg = state.splitSteal.config;
  const champPair = state.pairs.find((p) => p.id === ss.championPairId) ?? state.pairs[0] ?? null;
  const champMembers = champPair
    ? champPair.memberIds
        .map((id) => state.players.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
    : [];
  const champA = champMembers.find((m) => m.slot === 'A') ?? champMembers[0] ?? null;
  const champB = champMembers.find((m) => m.slot === 'B') ?? champMembers[1] ?? null;
  const activeStepIdx = getStepIndex(ss.status);

  const [commentDraft, setCommentDraft] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const [clickPing, setClickPing] = useState<{ id: number; x: number; y: number } | null>(null);
  const crowdFloorRef = useRef<HTMLDivElement | null>(null);
  const lastMoveRef = useRef(0);
  const playersRef = useRef(state.players);
  playersRef.current = state.players;
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  // Spectators / crowd players (everyone connected except the 2 champions on stage)
  const crowdPlayers = useMemo(() => {
    const champIds = new Set(champMembers.map((m) => m.id));
    return state.players.filter((p) => p.connected && !champIds.has(p.id));
  }, [state.players, champMembers]);

  // Latest real-time comments (last 5 shown cleanly in the non-obstructing ticker below the crowd)
  const recentComments = useMemo(() => (state.allChat ?? []).slice(-6), [state.allChat]);

  // Smooth WASD/Arrow movement for spectators on the bottom crowd floor
  useEffect(() => {
    if (!canMoveCrowd || !selfPlayerId) return;
    const held = new Set<string>();
    const moveKeys = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'A', 'd', 'D', 'w', 'W', 's', 'S']);

    const stepMove = () => {
      if (held.size === 0 || !onMoveRef.current) return;
      const self = playersRef.current.find((p) => p.id === selfPlayerId);
      if (!self) return;
      let dx = 0;
      let dy = 0;
      if (held.has('ArrowLeft') || held.has('a') || held.has('A')) dx -= 1;
      if (held.has('ArrowRight') || held.has('d') || held.has('D')) dx += 1;
      if (held.has('ArrowUp') || held.has('w') || held.has('W')) dy -= 1;
      if (held.has('ArrowDown') || held.has('s') || held.has('S')) dy += 1;
      if (dx === 0 && dy === 0) return;
      const nowMs = Date.now();
      if (nowMs - lastMoveRef.current < 85) return;
      lastMoveRef.current = nowMs;
      onMoveRef.current(
        Math.max(5, Math.min(95, self.x + dx * 5.2)),
        Math.max(18, Math.min(86, self.y + dy * 6))
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!moveKeys.has(e.key)) return;
      e.preventDefault();
      held.add(e.key);
      stepMove();
    };
    const onKeyUp = (e: KeyboardEvent) => held.delete(e.key);
    const onBlur = () => held.clear();

    const ticker = window.setInterval(stepMove, 95);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.clearInterval(ticker);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [canMoveCrowd, selfPlayerId]);

  const handleCrowdFloorClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canMoveCrowd || !onMove || !crowdFloorRef.current) return;
    const rect = crowdFloorRef.current.getBoundingClientRect();
    const x = Math.max(5, Math.min(95, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(18, Math.min(86, ((e.clientY - rect.top) / rect.height) * 100));
    setClickPing({ id: Date.now(), x, y });
    onMove(x, y);
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = commentDraft.trim();
    if (!text || sendingComment || !onComment) return;
    setSendingComment(true);
    try {
      await onComment(text);
      setCommentDraft('');
    } finally {
      setSendingComment(false);
    }
  };

  const renderContestantCard = (slot: 'A' | 'B', player: typeof champA) => {
    const isLocked = ss.lockedSlots[slot];
    const revealedChoice = ss.status === 'REVEALED' ? ss.choices?.[slot] ?? null : null;
    const prizeTag = ss.status === 'REVEALED' ? getSlotPrizeTag(slot, ss.outcome, ss.choices) : null;
    const isStealWinner = ss.status === 'REVEALED' && ss.outcome === 'ONE_STEAL' && revealedChoice === 'STEAL';
    const isBetrayed = ss.status === 'REVEALED' && ss.outcome === 'ONE_STEAL' && revealedChoice === 'SPLIT';
    const isSplitWinner = ss.status === 'REVEALED' && ss.outcome === 'BOTH_SPLIT';
    const accent = slot === 'A' ? '#00e5ff' : '#ff2e74';

    return (
      <div
        style={{
          borderColor:
            isStealWinner
              ? '#f97316'
              : ss.status === 'REVEALED'
              ? revealedChoice === 'SPLIT'
                ? '#10e58f'
                : '#ff2e74'
              : isLocked
              ? '#10e58f'
              : accent,
        }}
        className={`arcade-card-hover relative flex flex-col items-center justify-between border-2 bg-[#040710]/95 p-4 text-center shadow-[0_4px_0_#040710] ${
          isStealWinner
            ? 'animate-flame-border ring-2 ring-[#ffd166]'
            : isSplitWinner
            ? 'ring-2 ring-[#10e58f] shadow-[0_0_24px_rgba(16,229,143,0.4)]'
            : isBetrayed
            ? 'opacity-80'
            : ''
        }`}
      >
        <div className="flex w-full items-center justify-between gap-2">
          <span
            style={{ backgroundColor: accent }}
            className="px-2 py-0.5 font-pixel text-[9px] uppercase text-[#040710]"
          >
            PARTNER {slot}
          </span>
          {isStealWinner && (
            <span className="animate-urgent-pulse border border-[#ffd166] bg-[#f97316] px-1.5 py-0.5 font-pixel text-[9px] text-[#040710]">
              🔥 KẺ PHẢN BỘI 100%
            </span>
          )}
          {isLocked && ss.status !== 'REVEALED' && (
            <span className="flex items-center gap-1 border border-[#10e58f] bg-[#10e58f]/15 px-1.5 py-0.5 font-pixel text-[9px] text-[#10e58f]">
              <Lock className="h-2.5 w-2.5" /> LOCKED
            </span>
          )}
        </div>

        <div className="my-3 flex flex-col items-center">
          {/* Live champion speech bubble if they type during debate */}
          {player?.emote?.text && (
            <div
              style={{ borderColor: accent }}
              className="mb-1.5 max-w-[190px] truncate border bg-[#040710] px-2 py-0.5 font-pixel text-[10px] text-[#ffd166] shadow"
            >
              {player.emote.text}
            </div>
          )}
          {champPair && (
            <HeroAvatar
              id={player?.avatar ?? champPair.avatar}
              size={compact ? 56 : 72}
              borderColor={isStealWinner ? '#f97316' : champPair.color}
              className={isStealWinner ? 'ring-2 ring-[#ffd166]' : 'ring-2 ring-white/80'}
            />
          )}
          <div className="mt-2 font-display text-lg font-extrabold uppercase text-white sm:text-xl">
            {player?.name ?? `Chưa có Partner ${slot}`}
          </div>
          <div className="text-[11px] font-bold text-slate-400">
            {champPair?.name ?? 'Cặp Vô Địch'}
          </div>
        </div>

        {/* Sealed / Revealed Decision Box */}
        <div className="w-full">
          {ss.status === 'REVEALED' && revealedChoice ? (
            <div className="space-y-2">
              <div
                className={`border-2 py-3 font-display text-2xl font-extrabold uppercase shadow-[0_4px_0_#040710] ${
                  revealedChoice === 'SPLIT'
                    ? 'border-[#10e58f] bg-[#10e58f] text-[#040710]'
                    : isStealWinner
                    ? 'border-[#ffd166] bg-[#f97316] text-[#040710]'
                    : 'border-[#ff2e74] bg-[#ff2e74] text-white'
                }`}
              >
                {revealedChoice === 'SPLIT' ? '🤝 SPLIT' : '🗡️ STEAL'}
              </div>
              {prizeTag && (
                <div className={`border px-2 py-1 text-[11px] font-extrabold uppercase ${prizeTag.cls}`}>
                  {prizeTag.text}
                </div>
              )}
            </div>
          ) : ss.status === 'SETUP' ? (
            <div className="border-2 border-[#223863] bg-[#0a1224] py-3 font-pixel text-[10px] uppercase text-slate-400">
              CHỜ BẮT ĐẦU
            </div>
          ) : ss.status === 'DEBATING' ? (
            <div className="animate-urgent-pulse border-2 border-[#ffd166] bg-[#ffd166]/10 py-3 font-pixel text-[10px] uppercase text-[#ffd166]">
              🗣️ ĐANG TRANH LUẬN
            </div>
          ) : isLocked ? (
            <div className="border-2 border-[#10e58f] bg-[#10e58f]/15 py-3 font-pixel text-[10px] uppercase text-[#10e58f]">
              🔒 ĐÃ KHÓA BÍ MẬT
            </div>
          ) : (
            <div className="animate-urgent-pulse border-2 border-[#ffd166] bg-[#2a1d06] py-3 font-pixel text-[10px] uppercase text-[#ffd166]">
              ⏳ ĐANG CHỌN...
            </div>
          )}
        </div>
      </div>
    );
  };

  const stageRevealCls =
    ss.status === 'REVEALED' && ss.outcome === 'ONE_STEAL'
      ? 'animate-flame-border animate-arena-shake'
      : ss.status === 'REVEALED' && ss.outcome === 'BOTH_STEAL'
      ? 'animate-chaos-glitch border-[#ff2e74] shadow-[0_6px_0_#040710,0_0_34px_rgba(255,46,116,0.65)]'
      : ss.status === 'REVEALED' && ss.outcome === 'BOTH_SPLIT'
      ? 'border-[#10e58f] shadow-[0_6px_0_#040710,0_0_34px_rgba(16,229,143,0.55)]'
      : '';

  return (
    <div className="space-y-2.5">
      {/* Countdown / Status HUD */}
      <CountdownHUD
        endsAt={ss.status === 'DEBATING' ? ss.endsAt : null}
        startedAt={ss.startedAt}
        durationSec={cfg.debateDurationSec}
        serverTime={state.serverTime}
        size="compact"
        label="THỜI GIAN TRANH LUẬN SPLIT OR STEAL"
        idleLabel={
          ss.status === 'SETUP'
            ? `👑 CHUNG KẾT CẶP VÔ ĐỊCH #1 — CHỜ MC MỞ TRANH LUẬN`
            : ss.status === 'DECIDING'
            ? '🔒 ĐANG CHỐT QUYẾT ĐỊNH BÍ MẬT (CHỈ CẶP VÔ ĐỊCH #1)'
            : ss.status === 'LOCKED'
            ? '🔒 CẢ HAI ĐÃ KHÓA BÍ MẬT — SẴN SÀNG MỞ HỘP!'
            : '🎁 ĐÃ CÔNG BỐ KẾT QUẢ CHUNG KẾT!'
        }
      />

      {/* Main Retro Pixel-Arcade Showdown Stage */}
      <div className={`arcade-panel-gold relative overflow-hidden p-4 ${stageRevealCls}`}>
        <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-20" />

        {/* Explosive Outcome Visual Spectacle Overlay */}
        {ss.status === 'REVEALED' && ss.outcome && <OutcomeExplosionOverlay outcome={ss.outcome} />}

        <div className="relative z-10 space-y-3.5">
          {/* Phase Stepper + Champion Team Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#223863] pb-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center border-2 border-[#ffd166] bg-[#1f1606] shadow-[0_3px_0_#040710]">
                <Crown className="h-6 w-6 text-[#ffd166]" />
              </div>
              <div>
                <div className="font-pixel text-[9px] uppercase tracking-wider text-[#ffd166]">
                  CHUNG KẾT ĐỘC QUYỀN • CẶP VÔ ĐỊCH #1
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-xl font-extrabold uppercase text-white sm:text-2xl">
                    {champPair?.name ?? 'Chưa xác định'}
                  </span>
                  {champPair && (
                    <span className="inline-flex items-center gap-1 border border-[#ffd166] bg-[#040710] px-2 py-0.5 font-pixel text-[10px] text-[#ffd166]">
                      {champPair.score.toLocaleString('vi-VN')} <E7Icon id="skystone" size={12} />
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* 4-Step Flow Indicator */}
            <div className="flex flex-wrap gap-1.5">
              {PHASE_STEPS.map((st, idx) => {
                const isDone = idx < activeStepIdx;
                const isCurrent = idx === activeStepIdx;
                return (
                  <div
                    key={st.id}
                    className={`border px-2 py-1 font-pixel text-[9px] uppercase ${
                      isCurrent
                        ? 'border-[#ffd166] bg-[#ffd166] text-[#040710]'
                        : isDone
                        ? 'border-[#10e58f] bg-[#10e58f]/15 text-[#10e58f]'
                        : 'border-[#223863] bg-[#040710] text-slate-500'
                    }`}
                  >
                    {st.num}. {st.label}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 1v1 Showdown: Partner A vs Animated Grand Gift Box vs Partner B */}
          <div className="grid items-stretch gap-3 md:grid-cols-3">
            {renderContestantCard('A', champA)}

            {/* Center Animated Grand Prize Gift Box */}
            <div className="arcade-card-hover flex flex-col items-center justify-center border-2 border-[#ffd166] bg-[#120d05]/95 p-4 text-center shadow-[0_4px_0_#040710]">
              <div className="inline-flex items-center gap-1 bg-[#ffd166] px-2.5 py-0.5 font-pixel text-[9px] uppercase text-[#040710]">
                <Sparkles className="h-3 w-3" /> PHẦN THƯỞNG CHUNG KẾT
              </div>

              <AnimatedGiftBox status={ss.status} outcome={ss.outcome} />

              <div className="font-display text-base font-extrabold uppercase text-[#ffd166] sm:text-lg">
                {cfg.prizeTitle}
              </div>
              <div className="mt-1 text-xs font-bold text-slate-300">
                {ss.status === 'REVEALED' && ss.outcome
                  ? ss.outcome === 'BOTH_SPLIT'
                    ? '🎆 CHIA ĐÔI 50 / 50 — CHIẾN THẮNG TRỌN VẸN!'
                    : ss.outcome === 'ONE_STEAL'
                    ? '🔥 BÙNG CHÁY PHẢN BỘI — CƯỚP SẠCH 100%!'
                    : '💥 NỔ TUNG HỘP QUÀ — GIVEAWAY CẢ SERVER!'
                  : ss.status === 'LOCKED'
                  ? '⚡ HỘP QUÀ ĐANG RUNG CHUYỂN — SẴN SÀNG MỞ!'
                  : 'Chia đôi cùng đồng đội hay phản bội ăn trọn 100%?'}
              </div>
            </div>

            {renderContestantCard('B', champB)}
          </div>

          {/* Outcome Reveal Banner OR 3-Case Payoff Rules */}
          {ss.status === 'REVEALED' && ss.outcome ? (
            <div
              className={`border-2 p-4 text-center shadow-[0_4px_0_#040710] ${
                ss.outcome === 'BOTH_SPLIT'
                  ? 'border-[#10e58f] bg-[#061f16]/95'
                  : ss.outcome === 'ONE_STEAL'
                  ? 'animate-flame-border border-[#f97316] bg-[#2a0c05]/95'
                  : 'border-[#ff2e74] bg-[#240815]/95'
              }`}
            >
              <div className="pixel-glitch-title font-display text-2xl font-extrabold uppercase sm:text-3xl">
                {ss.outcome === 'ONE_STEAL'
                  ? `🔥 ${cfg.outcomes[ss.outcome].title} 🔥`
                  : ss.outcome === 'BOTH_SPLIT'
                  ? `🎆 ${cfg.outcomes[ss.outcome].title} 🎆`
                  : `💥 ${cfg.outcomes[ss.outcome].title} 💥`}
              </div>
              <div className="mt-1.5 text-base font-extrabold text-white sm:text-lg">
                {ss.winnerText}
              </div>
              <div className="mt-1 text-xs text-slate-300">
                {cfg.outcomes[ss.outcome].subtitle}
              </div>
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-3">
              <div className="arcade-card-hover border-2 border-[#10e58f]/60 bg-[#061c15]/90 p-2.5 text-center">
                <div className="flex items-center justify-center gap-1.5 font-pixel text-[9px] text-[#10e58f]">
                  <ShieldCheck className="h-3.5 w-3.5" /> SPLIT + SPLIT
                </div>
                <div className="mt-1 text-xs font-extrabold text-white">Chia đôi 50% / 50%</div>
                <div className="text-[11px] text-slate-400">Cả hai đồng đội cùng nhận thưởng</div>
              </div>
              <div className="arcade-card-hover border-2 border-[#ffd166]/60 bg-[#1f1606]/90 p-2.5 text-center">
                <div className="flex items-center justify-center gap-1.5 font-pixel text-[9px] text-[#ffd166]">
                  <Swords className="h-3.5 w-3.5" /> 1 STEAL • 1 SPLIT
                </div>
                <div className="mt-1 text-xs font-extrabold text-white">STEAL ăn 100% • SPLIT 0%</div>
                <div className="text-[11px] text-slate-400">Kẻ phản bội hốt trọn phần thưởng</div>
              </div>
              <div className="arcade-card-hover border-2 border-[#ff2e74]/60 bg-[#240917]/90 p-2.5 text-center">
                <div className="flex items-center justify-center gap-1.5 font-pixel text-[9px] text-[#ff2e74]">
                  <Flame className="h-3.5 w-3.5" /> STEAL + STEAL
                </div>
                <div className="mt-1 text-xs font-extrabold text-white">Cả 2 mất trắng 0%</div>
                <div className="text-[11px] text-slate-400">Toàn bộ giải thưởng Giveaway cả server!</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ================================================================= */}
      {/* BOTTOM LIVE CROWD FLOOR & REAL-TIME COMMENTS (NON-OBSTRUCTING!)   */}
      {/* ================================================================= */}
      <div className="arcade-panel-cyan overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#00e5ff]/40 bg-[#040710] px-3 py-1.5">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-3.5 w-3.5 text-[#00e5ff]" />
            <span className="font-pixel text-[9px] uppercase text-[#00e5ff]">
              KHÁN ĐÀI TRỰC TIẾP • BÌNH LUẬN THỜI GIAN THỰC ({crowdPlayers.length} KHÁN GIẢ)
            </span>
          </div>
          {canMoveCrowd && (
            <span className="font-pixel text-[9px] uppercase text-[#ffd166]">
              CLICK / WASD ĐỂ DI CHUYỂN AVATAR Ở KHÁN ĐÀI
            </span>
          )}
        </div>

        {/* Interactive Crowd Avatar Floor */}
        <div
          ref={crowdFloorRef}
          onClick={handleCrowdFloorClick}
          className={`relative w-full overflow-hidden bg-[#060f20] select-none ${
            compact ? 'h-[155px] sm:h-[175px]' : 'h-[190px] sm:h-[220px]'
          } ${canMoveCrowd ? 'cursor-crosshair' : ''}`}
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 0%, rgba(255,209,102,0.16) 0%, transparent 65%), linear-gradient(to right, rgba(0,229,255,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(0,229,255,0.08) 1px, transparent 1px)',
            backgroundSize: '100% 100%, 36px 36px, 36px 36px',
          }}
        >
          <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-15" />

          {crowdPlayers.length === 0 ? (
            <div className="flex h-full items-center justify-center font-pixel text-[10px] uppercase text-slate-500">
              KHÁN ĐÀI ĐANG CHỜ KHÁN GIẢ VÀO CỔ VŨ...
            </div>
          ) : (
            crowdPlayers.map((pl) => {
              const pair = pl.pairId ? state.pairs.find((x) => x.id === pl.pairId) : null;
              const isSelf = pl.id === selfPlayerId;
              const bodyHex = pair?.color ?? '#00e5ff';
              const displayAvatar = pair?.avatar ?? pl.avatar;
              const mood: CharacterMood =
                ss.status === 'REVEALED'
                  ? ss.outcome === 'BOTH_SPLIT'
                    ? 'cheer'
                    : 'panic'
                  : 'idle';
              const clampedY = Math.max(26, Math.min(82, pl.y));
              return (
                <div
                  key={pl.id}
                  style={{
                    left: `${pl.x}%`,
                    top: `${clampedY}%`,
                    transform: 'translate3d(-50%, -62%, 0)',
                    position: 'absolute',
                    transition: 'left 320ms cubic-bezier(0.23, 1, 0.32, 1), top 320ms cubic-bezier(0.23, 1, 0.32, 1)',
                    zIndex: isSelf ? 25 : pl.emote?.text ? 22 : Math.round(10 + clampedY * 0.1),
                  }}
                  className="pointer-events-none"
                >
                  <HeroCharacter
                    avatar={displayAvatar}
                    name={pl.name}
                    bodyColor={bodyHex}
                    borderColor={isSelf ? '#ffffff' : bodyHex}
                    size={isSelf ? 34 : 28}
                    mood={mood}
                    slot={pl.slot}
                    isSelf={isSelf}
                    hat="santa"
                    emoteText={pl.emote?.text ?? null}
                    compactTag
                  />
                </div>
              );
            })
          )}

          {clickPing && (
            <div
              key={clickPing.id}
              style={{ left: `${clickPing.x}%`, top: `${clickPing.y}%` }}
              className="animate-burst-pop pointer-events-none absolute z-30 -ml-2.5 -mt-2.5 h-5 w-5 border-2 border-[#00e5ff] bg-[#00e5ff]/20"
            />
          )}
        </div>

        {/* Non-obstructing Real-Time Comment Ticker Strip */}
        <div className="border-t-2 border-[#223863] bg-[#040710]/95 px-3 py-2">
          {recentComments.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {recentComments.map((m) => (
                <div
                  key={m.id}
                  style={{ borderColor: m.color }}
                  className="inline-flex max-w-full items-center gap-1.5 border bg-[#0a1224] px-2 py-0.5 text-xs"
                >
                  <HeroAvatar id={m.avatar} size={16} borderColor={m.color} className="shrink-0" />
                  <span className="shrink-0 font-bold" style={{ color: m.color }}>
                    {m.senderName}:
                  </span>
                  <span className="truncate text-slate-100">{m.text}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-[11px] font-bold text-slate-500">
              Chưa có bình luận nào — hãy thả bình luận cổ vũ bên dưới để hiện trực tiếp trên đầu avatar!
            </div>
          )}
        </div>

        {/* Live Comment Input for Players */}
        {canComment && onComment && (
          <div className="border-t border-[#223863] bg-[#071022] px-3 py-2">
            <div className="mb-1.5 flex items-center gap-1 overflow-x-auto">
              {CROWD_QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => setCommentDraft((prev) => (prev.length < 135 ? `${prev}${em}` : prev))}
                  className="shrink-0 border border-[#223863] bg-[#0a1224] p-0.5 hover:border-[#00e5ff]"
                  title={`Chèn ${em}`}
                >
                  <PxEmoji emoji={em} size={16} />
                </button>
              ))}
            </div>
            <form onSubmit={handleCommentSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                placeholder="Bình luận trực tiếp (hiện ngay trên màn hình & đầu avatar)..."
                maxLength={140}
                className="min-w-0 flex-1 border-2 border-[#223863] bg-[#040710] px-3 py-1.5 text-xs font-bold text-white placeholder-slate-500 outline-none focus:border-[#00e5ff]"
              />
              <button
                type="submit"
                disabled={!commentDraft.trim() || sendingComment}
                className="kahoot-btn kahoot-cyan flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-xs uppercase"
              >
                <Send className="h-3.5 w-3.5" /> GỬI
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
