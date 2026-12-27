import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { BookOpen, FastForward } from 'lucide-react';
import { ROUND_INFO, ROUND_NPC_HOST, type RoundType } from '../../../shared/types';
import { soundFX } from '../lib/sound';
import { SkystoneText } from './E7Assets';

interface RoundCutsceneProps {
  open: boolean;
  round: RoundType;
  pairCount: number;
  playerCount: number;
  eventTitle?: string;
  playAudio?: boolean;
  onComplete: () => void;
  onOpenRules: () => void;
  onSkipAll?: () => void;
}

type CutscenePhase = 'INTRO' | 'TITLE' | 'EXIT';

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const EASE_SNAPPY: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface CutsceneTheme {
  stageCode: string;
  accent: string;
  secondary: string;
  tagline: string;
  goText: string;
  panelClass: string;
  badges: { text: string; bg: string; fg: string }[];
}

const CUTSCENE_THEMES: Record<RoundType, CutsceneTheme> = {
  LOBBY: {
    stageCode: 'PROLOGUE // WINTER PLAZA',
    accent: '#00e5ff',
    secondary: '#ffd166',
    tagline: 'TẬP HỢP CẶP ĐÔI — SẴN SÀNG KHAI MẠC!',
    goText: 'WELCOME!',
    panelClass: 'arcade-panel-cyan',
    badges: [
      { text: '🎄 PLAZA', bg: '#10e58f', fg: '#040710' },
      { text: '🤝 DUO', bg: '#00e5ff', fg: '#040710' },
    ],
  },
  QUIZ: {
    stageCode: 'STAGE 01 / 08 // GAME START',
    accent: '#ff2e74',
    secondary: '#ffd166',
    tagline: '20 CÂU KHỞI ĐỘNG — CHẠY VÀO Ô A • B • C • D!',
    goText: "LET'S GO!",
    panelClass: 'arcade-panel-gold',
    badges: [
      { text: '▲ A', bg: '#ff2e74', fg: '#ffffff' },
      { text: '◆ B', bg: '#3b82f6', fg: '#ffffff' },
      { text: '● C', bg: '#ffd166', fg: '#040710' },
      { text: '■ D', bg: '#10e58f', fg: '#040710' },
    ],
  },
  OBSTACLE: {
    stageCode: 'STAGE 02 / 08 // CROSSWORD DECODE',
    accent: '#00e5ff',
    secondary: '#ffd166',
    tagline: '4 HÀNG NGANG — LẬT ẢNH — BẤM CHUÔNG CNV!',
    goText: 'DECODE!',
    panelClass: 'arcade-panel-cyan',
    badges: [
      { text: 'HÀNG 1', bg: '#00e5ff', fg: '#040710' },
      { text: 'HÀNG 2', bg: '#38bdf8', fg: '#040710' },
      { text: 'HÀNG 3', bg: '#ffd166', fg: '#040710' },
      { text: '🔔 CNV', bg: '#ff2e74', fg: '#ffffff' },
    ],
  },
  TERRITORY: {
    stageCode: 'STAGE 03 / 08 // FACTION CONQUEST',
    accent: '#10e58f',
    secondary: '#00e5ff',
    tagline: 'COVENANT VS MOONLIGHT — TÔ CHIẾM BẢN ĐỒ!',
    goText: 'CONQUER!',
    panelClass: 'arcade-panel',
    badges: [
      { text: '⚔️ COVENANT', bg: '#ff2e74', fg: '#ffffff' },
      { text: 'VS', bg: '#ffd166', fg: '#040710' },
      { text: '🌙 MOONLIGHT', bg: '#00e5ff', fg: '#040710' },
    ],
  },
  VIDEO_RUSH: {
    stageCode: 'STAGE 04 / 08 // TURBO ACCELERATION',
    accent: '#ffd166',
    secondary: '#ff2e74',
    tagline: 'ẢNH LỘ DẦN — GÕ NHANH NHẤT HỐT 300 SS!',
    goText: 'TURBO!',
    panelClass: 'arcade-panel-gold',
    badges: [
      { text: '⚡ #1 300 SS', bg: '#ffd166', fg: '#040710' },
      { text: '⚡ #2 220 SS', bg: '#00e5ff', fg: '#040710' },
      { text: '⚡ #3 150 SS', bg: '#10e58f', fg: '#040710' },
    ],
  },
  BOMB_PASS: {
    stageCode: 'STAGE 05 / 08 // HAZARD ALERT — 5 WAVES',
    accent: '#ff2e74',
    secondary: '#ffd166',
    tagline: '5 ĐỢT BOM — BÃO 10 BOM • QUÁ 10S NỔ NGAY!',
    goText: 'PASS IT!',
    panelClass: 'arcade-panel-pink',
    badges: [
      { text: '💣 BÃO 10 BOM', bg: '#ff2e74', fg: '#ffffff' },
      { text: '⏱️ GIỚI HẠN 10S', bg: '#ffd166', fg: '#040710' },
      { text: '🎁 HỘP VÀNG', bg: '#10e58f', fg: '#040710' },
    ],
  },
  GREED_FEAST: {
    stageCode: 'STAGE 06 / 08 // MINDGAME BANQUET',
    accent: '#ffd166',
    secondary: '#ff2e74',
    tagline: 'ĂN CHẮC • ĂN THAM • HAY PHÁ ĐÁM?',
    goText: 'FEAST!',
    panelClass: 'arcade-panel-gold',
    badges: [
      { text: '🛡️ ĂN CHẮC', bg: '#10e58f', fg: '#040710' },
      { text: '🍗 ĂN THAM', bg: '#ffd166', fg: '#040710' },
      { text: '😈 PHÁ ĐÁM', bg: '#ff2e74', fg: '#ffffff' },
    ],
  },
  GLASS_BRIDGE: {
    stageCode: 'STAGE 07 / 08 // SURVIVAL CIRCLE',
    accent: '#00e5ff',
    secondary: '#ff2e74',
    tagline: 'XOAY VÒNG 12 GIÂY — GÕ TÊN TƯỚNG ĐÚNG CHỦ ĐỀ, CHẬM TAY LÀ LOẠI!',
    goText: 'SURVIVE!',
    panelClass: 'arcade-panel-cyan',
    badges: [
      { text: '⏱️ 12 GIÂY', bg: '#00e5ff', fg: '#040710' },
      { text: '💀 1 MẠNG', bg: '#ff2e74', fg: '#ffffff' },
      { text: '🏆 +300 SS', bg: '#ffd166', fg: '#040710' },
    ],
  },
  SOULBURN_FINALE: {
    stageCode: 'STAGE 08 / 08 // SOULBURN OVERDRIVE',
    accent: '#00e5ff',
    secondary: '#ffd166',
    tagline: 'CHỌN GÓI 200 • 400 • 600 SS — SOULBURN ×2!',
    goText: 'SOULBURN!',
    panelClass: 'arcade-panel-cyan',
    badges: [
      { text: '200 SS', bg: '#10e58f', fg: '#040710' },
      { text: '400 SS', bg: '#00e5ff', fg: '#040710' },
      { text: '600 SS', bg: '#ff2e74', fg: '#ffffff' },
      { text: '🔥 ×2', bg: '#ffd166', fg: '#040710' },
    ],
  },
  SPLIT_STEAL: {
    stageCode: 'GRAND FINALE // 1V1 CHAMPION SHOWDOWN',
    accent: '#ff2e74',
    secondary: '#ffd166',
    tagline: 'CHỈ CẶP VÔ ĐỊCH #1 — CHIA ĐÔI 50/50 HAY CƯỚP SẠCH 100%?',
    goText: 'DECIDE!',
    panelClass: 'arcade-panel-pink',
    badges: [
      { text: '🤝 SPLIT 50/50', bg: '#10e58f', fg: '#040710' },
      { text: 'VS', bg: '#ffd166', fg: '#040710' },
      { text: '🗡️ STEAL 100%', bg: '#ff2e74', fg: '#ffffff' },
    ],
  },
  FINISHED: {
    stageCode: 'CEREMONY // HALL OF FAME',
    accent: '#ffd166',
    secondary: '#00e5ff',
    tagline: "VINH DANH NHÀ VÔ ĐỊCH OUTLAWYER'S WINTER DUO!",
    goText: 'CHAMPIONS!',
    panelClass: 'arcade-panel-gold',
    badges: [
      { text: '👑 TOP 1', bg: '#ffd166', fg: '#040710' },
      { text: '🥈 TOP 2', bg: '#00e5ff', fg: '#040710' },
      { text: '🥉 TOP 3', bg: '#ff2e74', fg: '#ffffff' },
    ],
  },
};

const SPEED_STREAKS = Array.from({ length: 16 }, (_, i) => ({
  id: i,
  top: `${5 + ((i * 6.2) % 90)}%`,
  width: `${16 + (i % 4) * 10}%`,
  delay: (i % 6) * 0.14,
  duration: 0.72 + (i % 4) * 0.22,
}));

const PIXEL_SPARKS = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: `${(i * 4.3 + 2) % 96}%`,
  top: `${(i * 11.7 + 5) % 90}%`,
  size: i % 3 === 0 ? 8 : 5,
  delay: (i % 8) * 0.16,
}));

export function RoundCutscene({
  open,
  round,
  pairCount,
  playerCount,
  eventTitle = "OUTLAWYER'S WINTER DUO",
  playAudio = true,
  onComplete,
  onOpenRules,
  onSkipAll,
}: RoundCutsceneProps) {
  const [phase, setPhase] = useState<CutscenePhase>('INTRO');
  const reduceMotion = useReducedMotion();
  const playAudioRef = useRef(playAudio);
  playAudioRef.current = playAudio;

  useEffect(() => {
    if (!open) return;
    setPhase('INTRO');
    if (playAudioRef.current) soundFX.cutsceneForRound(round);

    // Rich 5.9s broadcast pacing: INTRO (1.25s) -> TITLE (3.65s) -> EXIT (1.0s) -> Rules Modal
    const t1 = window.setTimeout(() => setPhase('TITLE'), 1250);
    const t2 = window.setTimeout(() => setPhase('EXIT'), 4900);
    const t3 = window.setTimeout(() => onComplete(), 5900);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [open, round, onComplete]);

  const theme = CUTSCENE_THEMES[round];
  const info = ROUND_INFO[round];
  const npc = ROUND_NPC_HOST[round];
  const isExiting = phase === 'EXIT';

  const isHorizontalSplit = round === 'TERRITORY' || round === 'SPLIT_STEAL' || round === 'GLASS_BRIDGE';
  const isHazardTheme = round === 'BOMB_PASS';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key={`cutscene-shell-${round}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.34, ease: EASE_OUT }}
          className="pointer-events-auto fixed inset-0 z-[95] h-dvh w-screen overflow-hidden bg-[#040812] select-none"
        >
          {/* Full-Screen Radial Energy Glow */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle at 50% 50%, ${theme.accent}2e 0%, #050a14 58%, #02040a 100%)`,
            }}
          />

          {/* GPU-Accelerated Scrolling Retro Pixel Grid (transform only, no backgroundPosition paint) */}
          {!reduceMotion && (
            <motion.div
              animate={{ x: [0, 48], y: [0, 48] }}
              transition={{ repeat: Infinity, duration: 2.4, ease: 'linear' }}
              className="pointer-events-none absolute -inset-12 opacity-20 will-change-transform"
              style={{
                backgroundImage: `linear-gradient(to right, ${theme.accent}55 1px, transparent 1px), linear-gradient(to bottom, ${theme.secondary}44 1px, transparent 1px)`,
                backgroundSize: '48px 48px',
              }}
            />
          )}

          {/* Phase Impact Chromatic Flash */}
          <motion.div
            key={`flash-${phase}`}
            initial={{ opacity: phase === 'TITLE' ? 0.52 : 0.28 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.48, ease: EASE_OUT }}
            style={{
              background: `radial-gradient(circle at 50% 50%, ${phase === 'EXIT' ? theme.secondary : theme.accent}99 0%, transparent 70%)`,
            }}
            className="pointer-events-none absolute inset-0 z-[15]"
          />

          {/* Full-Screen High-Speed Neon Streaks */}
          {!reduceMotion && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {SPEED_STREAKS.map((s) => (
                <motion.div
                  key={s.id}
                  initial={{ x: '-35vw', opacity: 0 }}
                  animate={{ x: '135vw', opacity: [0, 0.9, 0] }}
                  transition={{
                    repeat: Infinity,
                    duration: s.duration,
                    delay: s.delay,
                    ease: 'linear',
                  }}
                  style={{
                    top: s.top,
                    width: s.width,
                    backgroundColor: s.id % 2 === 0 ? theme.accent : theme.secondary,
                    boxShadow: `0 0 14px ${s.id % 2 === 0 ? theme.accent : theme.secondary}`,
                  }}
                  className="absolute left-0 h-[3px] will-change-transform"
                />
              ))}
            </div>
          )}

          {/* Expanding Retro Shockwave Energy Frames */}
          {!reduceMotion && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              {[0, 0.65, 1.3].map((delay) => (
                <motion.div
                  key={delay}
                  initial={{ scale: 0.3, opacity: 0.7 }}
                  animate={{ scale: 2.8, opacity: 0 }}
                  transition={{ repeat: Infinity, duration: 2.1, delay, ease: 'easeOut' }}
                  style={{ borderColor: delay === 0.65 ? theme.secondary : theme.accent }}
                  className="absolute h-64 w-64 border-4 will-change-transform"
                />
              ))}
            </div>
          )}

          {/* Twinkling Pixel Sparks Across Full Viewport */}
          {!reduceMotion && (
            <div className="pointer-events-none absolute inset-0">
              {PIXEL_SPARKS.map((sp) => (
                <motion.div
                  key={sp.id}
                  animate={{ opacity: [0.15, 1, 0.15], scale: [0.75, 1.35, 0.75] }}
                  transition={{ repeat: Infinity, duration: 1.4, delay: sp.delay }}
                  style={{
                    left: sp.left,
                    top: sp.top,
                    width: sp.size,
                    height: sp.size,
                    backgroundColor: sp.id % 3 === 0 ? '#ffd166' : sp.id % 2 === 0 ? theme.accent : theme.secondary,
                  }}
                  className="absolute"
                />
              ))}
            </div>
          )}

          {/* Round-specific Full-Screen Animated Shutters */}
          {isHorizontalSplit ? (
            <>
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: isExiting ? '-100%' : '0%' }}
                transition={{ duration: isExiting ? 0.62 : 0.44, ease: EASE_OUT }}
                className="absolute inset-y-0 left-0 w-1/2 border-r-4 bg-[#050a14]/84 will-change-transform"
                style={{ borderColor: theme.accent }}
              >
                <div className="crt-scanlines absolute inset-0 opacity-35" />
              </motion.div>
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: isExiting ? '100%' : '0%' }}
                transition={{ duration: isExiting ? 0.62 : 0.44, ease: EASE_OUT }}
                className="absolute inset-y-0 right-0 w-1/2 border-l-4 bg-[#050a14]/84 will-change-transform"
                style={{ borderColor: theme.secondary }}
              >
                <div className="crt-scanlines absolute inset-0 opacity-35" />
              </motion.div>
            </>
          ) : (
            <>
              <motion.div
                initial={{ y: '-100%' }}
                animate={{ y: isExiting ? '-100%' : '0%' }}
                transition={{ duration: isExiting ? 0.62 : 0.44, ease: EASE_OUT }}
                className="absolute inset-x-0 top-0 h-1/2 border-b-4 bg-[#050a14]/84 will-change-transform"
                style={{ borderColor: theme.accent }}
              >
                <div className="crt-scanlines absolute inset-0 opacity-35" />
                {isHazardTheme && (
                  <div
                    className="absolute inset-x-0 bottom-0 h-4 opacity-95"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(-45deg, #ffd166 0, #ffd166 12px, #040710 12px, #040710 24px)',
                    }}
                  />
                )}
              </motion.div>
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: isExiting ? '100%' : '0%' }}
                transition={{ duration: isExiting ? 0.62 : 0.44, ease: EASE_OUT }}
                className="absolute inset-x-0 bottom-0 h-1/2 border-t-4 bg-[#050a14]/84 will-change-transform"
                style={{ borderColor: theme.secondary }}
              >
                <div className="crt-scanlines absolute inset-0 opacity-35" />
                {isHazardTheme && (
                  <div
                    className="absolute inset-x-0 top-0 h-4 opacity-95"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(-45deg, #ff2e74 0, #ff2e74 12px, #040710 12px, #040710 24px)',
                    }}
                  />
                )}
              </motion.div>
            </>
          )}

          {/* Full-Screen Corner HUD Telemetry Bars */}
          <motion.div
            initial={{ y: -24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.35, ease: EASE_OUT }}
            className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between border-b-2 border-[#223863] bg-[#040710]/92 px-6 py-3 font-pixel text-[10px] uppercase tracking-widest text-slate-300"
          >
            <span>{eventTitle}</span>
            <span style={{ color: theme.accent }}>{theme.stageCode}</span>
          </motion.div>
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.35, ease: EASE_OUT }}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-between border-t-2 border-[#223863] bg-[#040710]/92 px-6 py-3 font-pixel text-[10px] uppercase tracking-widest text-[#ffd166]"
          >
            <span>{pairCount} CẶP ĐẤU LOCKED IN</span>
            <span>{playerCount} HERO READY • LUẬT CHƠI HIỆN NGAY SAU ĐÂY</span>
          </motion.div>

          {/* Center Full-Screen Stage Card with Smooth AnimatePresence Handoffs */}
          <div className="relative z-10 flex h-full w-full items-center justify-center p-5">
            <AnimatePresence mode="wait">
              {phase === 'INTRO' && (
                <motion.div
                  key="phase-intro"
                  initial={{ opacity: 0, clipPath: 'inset(0% 50% 0% 50%)' }}
                  animate={{ opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' }}
                  exit={{ opacity: 0, clipPath: 'inset(0% 0% 100% 0%)' }}
                  transition={{ duration: 0.3, ease: EASE_SNAPPY }}
                  className="arcade-panel relative px-9 py-7 text-center shadow-[0_10px_0_#040710]"
                  style={{
                    borderColor: theme.accent,
                    boxShadow: `0 10px 0 #040710, 0 0 36px ${theme.accent}44`,
                    ['--tech-beam' as string]: theme.accent,
                    ['--tech-glow' as string]: `${theme.accent}55`,
                  }}
                >
                  <div className="tech-hud-scanline" />
                  {/* Retro Corner Brackets */}
                  <div className="pointer-events-none absolute -left-1.5 -top-1.5 h-4 w-4 border-l-4 border-t-4" style={{ borderColor: theme.secondary }} />
                  <div className="pointer-events-none absolute -right-1.5 -top-1.5 h-4 w-4 border-r-4 border-t-4" style={{ borderColor: theme.secondary }} />
                  <div className="pointer-events-none absolute -bottom-1.5 -left-1.5 h-4 w-4 border-b-4 border-l-4" style={{ borderColor: theme.secondary }} />
                  <div className="pointer-events-none absolute -bottom-1.5 -right-1.5 h-4 w-4 border-b-4 border-r-4" style={{ borderColor: theme.secondary }} />

                  <div className="font-pixel text-xs uppercase tracking-[0.22em]" style={{ color: theme.accent }}>
                    ► {theme.stageCode} ◄
                  </div>
                  <div className="mt-2.5 font-display text-2xl font-extrabold uppercase text-[#ffd166] sm:text-4xl">
                    {pairCount} CẶP ĐẤU • {playerCount} HERO SẴN SÀNG!
                  </div>
                  <div className="mx-auto mt-3.5 h-1.5 w-48 overflow-hidden bg-[#040710]">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 1.05, ease: 'linear' }}
                      style={{ backgroundColor: theme.accent, transformOrigin: 'left' }}
                      className="h-full w-full"
                    />
                  </div>
                </motion.div>
              )}

              {phase === 'TITLE' && (
                <motion.div
                  key="phase-title"
                  initial={{ opacity: 0, clipPath: 'inset(0% 0% 100% 0%)' }}
                  animate={{ opacity: 1, clipPath: 'inset(0% 0% 0% 0%)' }}
                  exit={{ opacity: 0, clipPath: 'inset(100% 0% 0% 0%)' }}
                  transition={{ duration: 0.34, ease: EASE_SNAPPY }}
                  style={{
                    borderColor: theme.accent,
                    boxShadow: `0 12px 0 #040710, 0 0 64px ${theme.accent}52`,
                    ['--tech-beam' as string]: theme.accent,
                    ['--tech-glow' as string]: `${theme.accent}55`,
                  }}
                  className={`${theme.panelClass} relative w-full max-w-3xl p-6 text-center sm:p-10`}
                >
                  <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-20" />
                  <div className="tech-hud-scanline" />
                  {/* Corner Brackets */}
                  <div className="pointer-events-none absolute left-2 top-2 h-5 w-5 border-l-4 border-t-4" style={{ borderColor: theme.secondary }} />
                  <div className="pointer-events-none absolute right-2 top-2 h-5 w-5 border-r-4 border-t-4" style={{ borderColor: theme.secondary }} />
                  <div className="pointer-events-none absolute bottom-2 left-2 h-5 w-5 border-b-4 border-l-4" style={{ borderColor: theme.secondary }} />
                  <div className="pointer-events-none absolute bottom-2 right-2 h-5 w-5 border-b-4 border-r-4" style={{ borderColor: theme.secondary }} />

                  <div className="relative z-10 space-y-5">
                    {/* NPC Host Cut-in Badge */}
                    <motion.div
                      initial={{ opacity: 0, x: -12, clipPath: 'inset(0 100% 0 0)' }}
                      animate={{ opacity: 1, x: 0, clipPath: 'inset(0 0% 0 0)' }}
                      transition={{ delay: 0.06, duration: 0.26, ease: EASE_SNAPPY }}
                      className="tech-tile-reveal inline-flex items-center gap-2.5 border-2 bg-[#040710] px-4 py-1.5 font-pixel text-[10px] uppercase tracking-[0.18em] sm:text-xs"
                      style={{
                        borderColor: theme.accent,
                        color: theme.accent,
                        ['--reveal-delay' as string]: '60ms',
                        ['--tech-glow' as string]: `${theme.accent}55`,
                      }}
                    >
                      <img
                        src={`/e7/npcs/${npc.npc}.png`}
                        alt={npc.name}
                        className="h-7 w-7 border-2 border-white/40 object-cover"
                      />
                      <span>{theme.stageCode}</span>
                      <span className="hidden border-l border-[#223863] pl-2 text-[#ffd166] sm:inline">
                        HOST: {npc.name}
                      </span>
                    </motion.div>

                    {/* Lead Round Title */}
                    <motion.h1
                      initial={{ opacity: 0, clipPath: 'inset(0 100% 0 0)', x: -14 }}
                      animate={{ opacity: 1, clipPath: 'inset(0 0% 0 0)', x: 0 }}
                      transition={{ delay: 0.12, duration: 0.32, ease: EASE_SNAPPY }}
                      className="pixel-glitch-title font-display text-4xl font-extrabold uppercase leading-none sm:text-6xl"
                    >
                      {info.title}
                    </motion.h1>

                    {/* Support Tagline */}
                    <motion.p
                      initial={{ opacity: 0, clipPath: 'inset(0 100% 0 0)' }}
                      animate={{ opacity: 1, clipPath: 'inset(0 0% 0 0)' }}
                      transition={{ delay: 0.2, duration: 0.28, ease: EASE_SNAPPY }}
                      className="font-display text-sm font-extrabold uppercase tracking-wider text-[#ffd166] sm:text-lg"
                    >
                      <SkystoneText text={theme.tagline} iconSize={16} />
                    </motion.p>

                    {/* Staggered Motif Badges — Cyber-HUD Scan Lock */}
                    <div className="mx-auto flex flex-wrap items-center justify-center gap-2.5 pt-1">
                      {theme.badges.map((b, i) => {
                        const d = 0.26 + i * 0.08;
                        return (
                          <motion.div
                            key={b.text}
                            initial={{ opacity: 0, x: -10, clipPath: 'inset(0 100% 0 0)' }}
                            animate={{ opacity: 1, x: 0, clipPath: 'inset(0 0% 0 0)' }}
                            transition={{ delay: d, duration: 0.26, ease: EASE_SNAPPY }}
                            style={{
                              backgroundColor: b.bg,
                              color: b.fg,
                              ['--reveal-delay' as string]: `${Math.round(d * 1000)}ms`,
                              ['--tech-glow' as string]: 'rgba(255, 255, 255, 0.55)',
                            }}
                            className="tech-tile-reveal border-2 border-[#040710] px-3.5 py-1.5 font-pixel text-[10px] font-bold uppercase shadow-[0_3px_0_#040710] sm:text-xs"
                          >
                            <SkystoneText text={b.text} iconSize={13} />
                          </motion.div>
                        );
                      })}
                    </div>

                    {/* GPU scaleX Pixel Progress Sweep Bar */}
                    <div className="mx-auto max-w-lg overflow-hidden border-2 border-[#223863] bg-[#040710] p-1">
                      <motion.div
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: 3.55, ease: 'linear' }}
                        style={{
                          background: `linear-gradient(90deg, ${theme.accent}, ${theme.secondary})`,
                          transformOrigin: 'left',
                        }}
                        className="h-3 w-full will-change-transform"
                      />
                    </div>

                    {/* Action buttons: Open Rules immediately or Skip straight into arena */}
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.36, duration: 0.28, ease: EASE_OUT }}
                      className="flex flex-wrap items-center justify-center gap-3 pt-1"
                    >
                      <button
                        type="button"
                        onClick={onOpenRules}
                        className="kahoot-btn kahoot-cyan flex items-center gap-1.5 px-5 py-2.5 text-xs uppercase"
                      >
                        <BookOpen className="h-4 w-4" /> XEM LUẬT CHƠI NGAY
                      </button>
                      <button
                        type="button"
                        onClick={onSkipAll ?? onComplete}
                        className="arcade-btn-hover flex items-center gap-1.5 border-2 border-[#223863] bg-[#040710] px-4 py-2.5 text-xs font-bold uppercase text-slate-300 hover:border-white hover:text-white"
                      >
                        <FastForward className="h-4 w-4" /> BỎ QUA
                      </button>
                    </motion.div>
                  </div>
                </motion.div>
              )}

              {phase === 'EXIT' && (
                <motion.div
                  key="phase-exit"
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: [0, 1, 1, 0], scale: [0.85, 1.12, 1.04, 1.24] }}
                  transition={{ duration: 0.92, times: [0, 0.22, 0.7, 1], ease: EASE_OUT }}
                  style={{
                    borderColor: theme.accent,
                    boxShadow: `0 10px 0 #040710, 0 0 56px ${theme.accent}77`,
                  }}
                  className="border-4 bg-[#040710]/96 px-12 py-6"
                >
                  <div
                    className="pixel-glitch-title font-display text-5xl font-extrabold uppercase sm:text-7xl"
                    style={{ color: theme.accent }}
                  >
                    {theme.goText}
                  </div>
                  <div className="mt-1.5 text-center font-pixel text-[10px] uppercase tracking-[0.2em] text-[#ffd166]">
                    ► ĐANG MỞ LUẬT CHƠI ◄
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
