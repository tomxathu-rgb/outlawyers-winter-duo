import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, Crown, FastForward, Flame, RotateCcw, Sparkles, Star, Trophy, Zap } from 'lucide-react';
import type { ClientGameState, E7IconId, Pair } from '../../../shared/types';
import { soundFX } from '../lib/sound';
import { E7Icon, GuildCrest, HeroAvatar, SkystoneText, SSIcon } from './E7Assets';
import { LiveArena } from './LiveArena';
import { LeaderboardList } from './LeaderboardList';

interface AwardCeremonyStageProps {
  state: ClientGameState;
  /** When rendered in Player POV, pass the player's pair ID and 1-based rank to highlight their personal standing */
  myPairId?: string | null;
  myRank?: number | null;
  selfName?: string | null;
  /** Whether to trigger celebration SFX during the reveal sequence */
  playAudio?: boolean;
}

interface StatCardSpec {
  id: string;
  label: string;
  sublabel: string;
  value: number;
  suffix?: string;
  isSkystone?: boolean;
  accent: string;
  icon: E7IconId;
}

interface FireworkRocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  trail: { x: number; y: number }[];
}

interface FireworkSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  wobble: number;
  wobbleSpeed: number;
}

const FW_PALETTE = ['#ffd166', '#00e5ff', '#ff2e74', '#10e58f', '#fff3b0', '#c084fc'];

/** Animated integer counter for dramatic score & stat reveals */
function AnimatedNumber({ target, durationMs = 900 }: { target: number; durationMs?: number }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setVal(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);
  return <>{val.toLocaleString('vi-VN')}</>;
}

/** Full-viewport retro pixel-arcade Fireworks + Golden Confetti canvas */
function PixelFireworksCanvas({ salvoSignal }: { salvoSignal: number }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rocketsRef = useRef<FireworkRocket[]>([]);
  const sparksRef = useRef<FireworkSpark[]>([]);
  const confettiRef = useRef<ConfettiPiece[]>([]);

  const spawnRocket = useCallback((width: number, height: number) => {
    const color = FW_PALETTE[Math.floor(Math.random() * FW_PALETTE.length)];
    rocketsRef.current.push({
      x: width * (0.12 + Math.random() * 0.76),
      y: height + 10,
      vx: (Math.random() - 0.5) * 1.4,
      vy: -(9.5 + Math.random() * 4.5),
      targetY: height * (0.12 + Math.random() * 0.34),
      color,
      trail: [],
    });
  }, []);

  // Trigger extra salvo whenever salvoSignal increments
  useEffect(() => {
    if (salvoSignal <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const count = 6;
    const timers: number[] = [];
    for (let i = 0; i < count; i++) {
      timers.push(
        window.setTimeout(() => {
          spawnRocket(canvas.width, canvas.height);
        }, i * 110)
      );
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [salvoSignal, spawnRocket]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    confettiRef.current = Array.from({ length: 48 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.5,
      vy: 0.9 + Math.random() * 1.6,
      size: Math.random() > 0.5 ? 6 : 4,
      color: FW_PALETTE[Math.floor(Math.random() * FW_PALETTE.length)],
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.03 + Math.random() * 0.04,
    }));

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    // Periodic ambient celebration fireworks
    const ambientTimer = window.setInterval(() => {
      if (rocketsRef.current.length < 8) {
        spawnRocket(width, height);
      }
    }, 1550);

    const explode = (rx: number, ry: number, baseColor: string) => {
      const count = 34;
      const altColor = FW_PALETTE[Math.floor(Math.random() * FW_PALETTE.length)];
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
        const speed = (i % 2 === 0 ? 3.2 : 1.9) + Math.random() * 2.2;
        sparksRef.current.push({
          x: rx,
          y: ry,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          maxLife: 38 + Math.floor(Math.random() * 24),
          size: i % 3 === 0 ? 5 : 3,
          color: i % 4 === 0 ? '#fffbeb' : i % 2 === 0 ? baseColor : altColor,
        });
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      // Update & render confetti
      for (const c of confettiRef.current) {
        c.wobble += c.wobbleSpeed;
        c.y += c.vy;
        c.x += c.vx + Math.sin(c.wobble) * 0.45;
        if (c.y > height + 12) {
          c.y = -12;
          c.x = Math.random() * width;
        }
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = c.color;
        const px = Math.round(c.x);
        const py = Math.round(c.y);
        const squash = Math.max(2, Math.round(Math.abs(Math.cos(c.wobble)) * c.size));
        ctx.fillRect(px, py, c.size, squash);
      }

      // Update & render rockets
      for (let i = rocketsRef.current.length - 1; i >= 0; i--) {
        const r = rocketsRef.current[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 7) r.trail.shift();
        r.x += r.vx;
        r.y += r.vy;
        r.vy *= 0.985;

        for (let t = 0; t < r.trail.length; t++) {
          const pt = r.trail[t];
          ctx.globalAlpha = ((t + 1) / r.trail.length) * 0.65;
          ctx.fillStyle = r.color;
          ctx.fillRect(Math.round(pt.x), Math.round(pt.y), 3, 3);
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#fffbeb';
        ctx.fillRect(Math.round(r.x) - 1, Math.round(r.y) - 1, 4, 4);

        if (r.y <= r.targetY || r.vy > -1.2) {
          explode(r.x, r.y, r.color);
          rocketsRef.current.splice(i, 1);
        }
      }

      // Update & render pixel sparks
      for (let i = sparksRef.current.length - 1; i >= 0; i--) {
        const s = sparksRef.current[i];
        s.life++;
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.965;
        s.vy = s.vy * 0.965 + 0.085;

        const alpha = Math.max(0, 1 - s.life / s.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);

        if (s.life >= s.maxLife) {
          sparksRef.current.splice(i, 1);
        }
      }

      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(ambientTimer);
      window.removeEventListener('resize', onResize);
    };
  }, [spawnRocket]);

  return <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-30" />;
}

export function AwardCeremonyStage({
  state,
  myPairId = null,
  myRank = null,
  selfName = null,
  playAudio = true,
}: AwardCeremonyStageProps) {
  const [revealStep, setRevealStep] = useState(0); // 0: intro, 1: 3rd, 2: 2nd, 3: 1st Champion, 4: stats & awards
  const [revealedStats, setRevealedStats] = useState(0);
  const [revealedAwards, setRevealedAwards] = useState(0);
  const [salvoSignal, setSalvoSignal] = useState(0);
  const [replayNonce, setReplayNonce] = useState(0);

  const pairs = state.pairs;
  const top3 = pairs.slice(0, 3);
  const champion = top3[0] ?? null;
  const runnerUp = top3[1] ?? null;
  const thirdPlace = top3[2] ?? null;

  const getPairMembers = useCallback(
    (pair: Pair | null) => {
      if (!pair) return [];
      return pair.memberIds
        .map((id) => state.players.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p));
    },
    [state.players]
  );

  // Build rich event-wide statistics to reveal one-by-one!
  const eventStats: StatCardSpec[] = useMemo(() => {
    const totalScore = pairs.reduce((acc, p) => acc + p.score, 0);
    const avgScore = pairs.length > 0 ? Math.round(totalScore / pairs.length) : 0;
    const topMargin =
      pairs.length >= 2 ? Math.max(0, pairs[0].score - pairs[1].score) : pairs[0]?.score ?? 0;
    const totalTiles = pairs.reduce((acc, p) => acc + (p.stats.tilesPainted ?? 0), 0);
    const totalBombs = pairs.reduce((acc, p) => acc + (p.stats.bombPasses ?? 0), 0);
    const totalBridge = pairs.reduce((acc, p) => acc + (p.stats.bridgeSteps ?? 0), 0);
    const totalSoulburn = pairs.reduce((acc, p) => acc + (p.stats.soulburnWins ?? 0), 0);
    const totalFeast = pairs.reduce((acc, p) => acc + (p.stats.greedFeastPoints ?? 0), 0);
    const totalDual = pairs.reduce((acc, p) => acc + (p.stats.dualAttacks ?? 0), 0);
    const totalVideo = pairs.reduce((acc, p) => acc + (p.stats.videoWins ?? 0), 0);
    const totalBuzz = pairs.reduce((acc, p) => acc + (p.stats.buzzWins ?? 0), 0);
    const totalER = pairs.reduce((acc, p) => acc + (p.stats.fifteenPercentER ?? 0), 0);

    const list: StatCardSpec[] = [
      {
        id: 'total-ss',
        label: 'TỔNG SKYSTONES TOÀN GIẢI',
        sublabel: `Tích lũy bởi ${pairs.length} cặp đấu`,
        value: totalScore,
        isSkystone: true,
        accent: '#ffd166',
        icon: 'skystone',
      },
      {
        id: 'avg-ss',
        label: 'ĐIỂM TRUNG BÌNH / CẶP',
        sublabel: `${state.players.length} Hero tham chiến`,
        value: avgScore,
        isSkystone: true,
        accent: '#00e5ff',
        icon: 'champion',
      },
      {
        id: 'margin',
        label: pairs.length >= 2 ? 'KHOẢNG CÁCH TOP 1 – TOP 2' : 'ĐIỂM NHÀ VÔ ĐỊCH',
        sublabel:
          pairs.length >= 2
            ? topMargin <= 150
              ? 'Rượt đuổi siêu kịch tính!'
              : 'Thống trị tuyệt đối!'
            : 'Độc tôn bảng vàng',
        value: topMargin,
        isSkystone: true,
        accent: '#ff2e74',
        icon: 'legend',
      },
      {
        id: 'total-tiles',
        label: 'TỔNG Ô LÃNH THỔ ĐÃ TÔ',
        sublabel: 'Vòng 3 • Covenant vs Moonlight',
        value: totalTiles,
        suffix: ' ô',
        accent: '#10e58f',
        icon: 'fire',
      },
      {
        id: 'total-bombs',
        label: 'TỔNG PHA CHUYỀN BOM',
        sublabel: 'Vòng 5 • 5 Đợt Bom Quà Nổ',
        value: totalBombs,
        suffix: ' pha',
        accent: '#ff2e74',
        icon: 'thief',
      },
      {
        id: 'total-feast',
        label: 'TỔNG ĐIỂM BÀN TIỆC',
        sublabel: 'Vòng 6 • Đấu Trí Garo',
        value: totalFeast,
        isSkystone: true,
        accent: '#ffd166',
        icon: 'gold',
      },
      {
        id: 'total-bridge',
        label: 'TỔNG LƯỢT SINH TỒN',
        sublabel: 'Vòng 7 • Vòng Tròn Sinh Tồn',
        value: totalBridge,
        suffix: ' chủ đề',
        accent: '#38bdf8',
        icon: 'ice',
      },
      {
        id: 'total-soulburn',
        label: 'CÂU SOULBURN CHUẨN XÁC',
        sublabel: 'Vòng 8 • Về Đích Soulburn',
        value: totalSoulburn,
        suffix: ' câu',
        accent: '#c084fc',
        icon: 'emperor',
      },
    ];

    if (totalDual > 0) {
      list.push({
        id: 'total-dual',
        label: 'TỔNG PHA DUAL ATTACK',
        sublabel: 'Vòng 1 • Cặp Đôi Ăn Ý',
        value: totalDual,
        suffix: ' pha',
        accent: '#ffd166',
        icon: 'warrior',
      });
    }
    if (totalBuzz > 0) {
      list.push({
        id: 'total-buzz',
        label: 'CHƯỚNG NGẠI VẬT ĐÃ GIẢI',
        sublabel: 'Vòng 2 • Olympia Giải Mã',
        value: totalBuzz,
        suffix: ' CNV',
        accent: '#00e5ff',
        icon: 'light',
      });
    }
    if (totalVideo > 0) {
      list.push({
        id: 'total-video',
        label: 'TOP 1 TĂNG TỐC',
        sublabel: 'Vòng 4 • Mắt Thần Tốc Độ',
        value: totalVideo,
        suffix: ' lần',
        accent: '#00e5ff',
        icon: 'galaxy',
      });
    }
    if (totalER > 0) {
      list.push({
        id: 'total-er',
        label: 'TỔNG LẦN DÍNH 15% ER',
        sublabel: 'Lệch sóng đồng đội siêu hài',
        value: totalER,
        suffix: ' lần',
        accent: '#ff2e74',
        icon: 'dark',
      });
    }

    return list;
  }, [pairs, state.players.length]);

  const awards = state.awards;
  const isAllRevealed =
    revealStep >= 4 && revealedStats >= eventStats.length && revealedAwards >= awards.length;

  // Orchestrate the dramatic theatrical reveal sequence
  useEffect(() => {
    setRevealStep(0);
    setRevealedStats(0);
    setRevealedAwards(0);

    const timers: number[] = [];

    // Step 1: 3rd place rises
    timers.push(
      window.setTimeout(() => {
        setRevealStep(1);
        if (playAudio) soundFX.pop();
      }, 450)
    );

    // Step 2: 2nd place rises
    timers.push(
      window.setTimeout(() => {
        setRevealStep(2);
        if (playAudio) soundFX.pop();
      }, 1450)
    );

    // Step 3: CHAMPION CORONATION!
    timers.push(
      window.setTimeout(() => {
        setRevealStep(3);
        setSalvoSignal((n) => n + 1);
        if (playAudio) {
          soundFX.victory();
          soundFX.fireworkPop();
          timers.push(window.setTimeout(() => soundFX.applause(), 450));
        }
      }, 2600)
    );

    // Step 4: Start sequential stats & awards reveal
    timers.push(
      window.setTimeout(() => {
        setRevealStep(4);
      }, 3900)
    );

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [replayNonce, playAudio]);

  // Sequentially pop in each Event Statistic one-by-one!
  useEffect(() => {
    if (revealStep < 4) return;
    if (revealedStats >= eventStats.length) return;
    const t = window.setTimeout(() => {
      setRevealedStats((n) => n + 1);
      if (playAudio) soundFX.pop();
    }, 420);
    return () => window.clearTimeout(t);
  }, [revealStep, revealedStats, eventStats.length, playAudio]);

  // After stats finish, sequentially pop in each Special Award one-by-one!
  useEffect(() => {
    if (revealStep < 4 || revealedStats < eventStats.length) return;
    if (revealedAwards >= awards.length) return;
    const t = window.setTimeout(() => {
      setRevealedAwards((n) => n + 1);
      if (playAudio) soundFX.fireworkPop();
    }, 520);
    return () => window.clearTimeout(t);
  }, [revealStep, revealedStats, eventStats.length, revealedAwards, awards.length, playAudio]);

  const handleRevealAll = () => {
    setRevealStep(4);
    setRevealedStats(eventStats.length);
    setRevealedAwards(awards.length);
    setSalvoSignal((n) => n + 1);
    if (playAudio) soundFX.fireworkPop();
  };

  const handleLaunchFireworks = () => {
    setSalvoSignal((n) => n + 1);
    if (playAudio) soundFX.fireworkPop();
  };

  const myPair = myPairId ? pairs.find((p) => p.id === myPairId) ?? null : null;
  const myMembers = getPairMembers(myPair);
  const myWonAwards = myPairId ? awards.filter((a) => a.pairId === myPairId) : [];

  const champMembers = getPairMembers(champion);
  const splitOutcome = state.splitSteal.runtime.outcome;
  const splitWinnerText = state.splitSteal.runtime.winnerText;

  return (
    <div className="relative space-y-5 pb-10">
      {/* Continuous Pixel Fireworks & Golden Confetti Canvas */}
      <PixelFireworksCanvas salvoSignal={salvoSignal} />

      {/* PERSONAL RANK SPOTLIGHT BANNER (PLAYER POV ONLY) */}
      {myPair && myRank && (
        <motion.div
          initial={{ opacity: 0, y: -14 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            borderColor: myRank === 1 ? '#ffd166' : myRank === 2 ? '#00e5ff' : myRank === 3 ? '#ff2e74' : myPair.color,
            boxShadow:
              myRank === 1
                ? '0 6px 0 #040710, 0 0 38px rgba(255,209,102,0.45)'
                : '0 6px 0 #040710',
          }}
          className={`relative overflow-hidden border-2 p-4 sm:p-5 ${
            myRank === 1
              ? 'arcade-panel-gold'
              : myRank === 2
              ? 'arcade-panel-cyan'
              : myRank === 3
              ? 'arcade-panel-pink'
              : 'arcade-panel'
          }`}
        >
          <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-20" />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="relative">
                <HeroAvatar
                  id={myPair.avatar}
                  size={64}
                  borderColor={myRank === 1 ? '#ffd166' : myPair.color}
                  className="ring-2 ring-white"
                />
                {myRank === 1 && (
                  <Crown className="absolute -right-2 -top-3 h-6 w-6 text-[#ffd166] drop-shadow-[0_2px_0_#040710]" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    style={{
                      backgroundColor:
                        myRank === 1 ? '#ffd166' : myRank === 2 ? '#00e5ff' : myRank === 3 ? '#ff2e74' : '#10e58f',
                      color: myRank === 3 ? '#ffffff' : '#040710',
                    }}
                    className="border-2 border-[#040710] px-2.5 py-0.5 font-pixel text-[10px] uppercase shadow-[0_2px_0_#040710]"
                  >
                    {myRank === 1
                      ? '👑 HẠNG #1 — NHÀ VÔ ĐỊCH!'
                      : myRank === 2
                      ? '🥈 HẠNG #2 — Á QUÂN!'
                      : myRank === 3
                      ? '🥉 HẠNG #3 — QUÝ QUÂN!'
                      : `🏅 HẠNG CỦA BẠN: #${myRank} / ${pairs.length}`}
                  </span>
                  {selfName && (
                    <span className="font-pixel text-[10px] uppercase text-slate-300">
                      HERO: {selfName}
                    </span>
                  )}
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <GuildCrest id={myPair.emblem} size={24} />
                  <h2 className="pixel-glitch-sm truncate font-display text-2xl font-extrabold uppercase text-white sm:text-3xl">
                    {myPair.name}
                  </h2>
                </div>
                <div className="mt-0.5 text-xs font-bold text-slate-300">
                  Đồng đội: {myMembers.map((m) => m.name).join(' & ') || '—'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {myWonAwards.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {myWonAwards.map((aw) => (
                    <span
                      key={aw.id}
                      style={{ borderColor: aw.accent, color: aw.accent }}
                      className="flex items-center gap-1 border-2 bg-[#040710] px-2.5 py-1 font-pixel text-[9px] uppercase"
                    >
                      <E7Icon id={aw.icon} size={14} /> {aw.title}
                    </span>
                  ))}
                </div>
              )}
              <div className="border-2 border-[#ffd166] bg-[#040710] px-4 py-2 text-right shadow-[0_4px_0_#040710]">
                <div className="font-pixel text-[9px] uppercase text-slate-400">TỔNG ĐIỂM CHUNG CUỘC</div>
                <div className="flex items-center justify-end gap-1.5 font-pixel text-xl text-[#ffd166] sm:text-2xl">
                  {myPair.score.toLocaleString('vi-VN')} <SSIcon size={20} />
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* GRAND ROYAL CHRISTMAS CEREMONY STAGE HEADER */}
      <div className="arcade-panel-gold relative overflow-hidden border-2 border-[#ffd166] p-4 shadow-[0_6px_0_#040710,0_0_40px_rgba(255,209,102,0.22)] sm:p-5">
        {/* Subtle Christmas Snow Village backdrop strip */}
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-22"
          style={{ backgroundImage: `url('/e7/splash/snow-village.png')` }}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(4,7,16,0.92) 0%, rgba(22,16,8,0.72) 50%, rgba(4,7,16,0.92) 100%)',
          }}
        />
        <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-20" />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="border-2 border-[#ffd166] bg-[#040710] p-2 shadow-[0_4px_0_#040710]">
              <E7Icon id="legend" size={34} />
            </div>
            <div>
              <div className="flex items-center gap-2 font-pixel text-[10px] uppercase tracking-[0.2em] text-[#00e5ff]">
                <Sparkles className="h-3.5 w-3.5 text-[#ffd166]" />
                {state.meta.title} • HALL OF FAME
              </div>
              <h1 className="pixel-glitch-title mt-0.5 font-display text-2xl font-extrabold uppercase text-[#ffd166] sm:text-4xl">
                🏆 LỄ TRAO GIẢI & VINH DANH NHÀ VÔ ĐỊCH
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLaunchFireworks}
              className="kahoot-btn kahoot-yellow flex items-center gap-1.5 px-3.5 py-2 text-xs uppercase"
            >
              <Sparkles className="h-4 w-4" /> BẮN PHÁO HOA
            </button>
            {!isAllRevealed && (
              <button
                type="button"
                onClick={handleRevealAll}
                className="kahoot-btn kahoot-cyan flex items-center gap-1.5 px-3.5 py-2 text-xs uppercase"
              >
                <FastForward className="h-4 w-4" /> HIỆN TẤT CẢ
              </button>
            )}
            <button
              type="button"
              onClick={() => setReplayNonce((n) => n + 1)}
              className="flex items-center gap-1.5 border-2 border-[#223863] bg-[#040710] px-3 py-2 text-xs font-bold uppercase text-slate-200 hover:border-[#ffd166] hover:text-[#ffd166]"
              title="Phát lại hiệu ứng trao giải từ đầu"
            >
              <RotateCcw className="h-3.5 w-3.5" /> PHÁT LẠI
            </button>
          </div>
        </div>
      </div>

      {/* CHAMPION THRONE HERO SHOWCASE (ERUPTS ON BEAT 3) */}
      <AnimatePresence>
        {champion && revealStep >= 3 && (
          <motion.section
            initial={{ opacity: 0, scale: 0.9, y: 28 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 220, damping: 20 }}
            className="arcade-panel-gold relative overflow-hidden border-4 border-[#ffd166] p-5 shadow-[0_10px_0_#040710,0_0_70px_rgba(255,209,102,0.45)] sm:p-8"
          >
            {/* Festive Christmas Backdrop inside Champion Throne */}
            <div
              className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-25"
              style={{ backgroundImage: `url('/e7/splash/xmas-2026.webp')` }}
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 75% 70% at 50% 45%, rgba(255, 209, 102, 0.28) 0%, rgba(16, 12, 6, 0.9) 65%, rgba(4, 7, 16, 0.96) 100%)',
              }}
            />

            {/* Rotating 12-Ray Golden Pixel Sunburst Halo */}
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 22, ease: 'linear' }}
              className="pointer-events-none absolute left-1/2 top-1/2 h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 opacity-20"
              style={{
                background:
                  'repeating-conic-gradient(from 0deg, #ffd166 0deg 10deg, transparent 10deg 30deg)',
              }}
            />

            {/* Dual Sweeping Concert Spotlights */}
            <motion.div
              animate={{ rotate: [-22, 16, -22] }}
              transition={{ repeat: Infinity, duration: 4.2, ease: 'easeInOut' }}
              style={{
                transformOrigin: 'top center',
                background:
                  'linear-gradient(180deg, rgba(255,209,102,0.34) 0%, rgba(255,209,102,0.04) 70%, transparent 100%)',
                clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)',
              }}
              className="pointer-events-none absolute -top-8 left-[15%] h-[130%] w-[36%]"
            />
            <motion.div
              animate={{ rotate: [22, -16, 22] }}
              transition={{ repeat: Infinity, duration: 4.6, ease: 'easeInOut' }}
              style={{
                transformOrigin: 'top center',
                background:
                  'linear-gradient(180deg, rgba(0,229,255,0.28) 0%, rgba(0,229,255,0.03) 70%, transparent 100%)',
                clipPath: 'polygon(42% 0%, 58% 0%, 100% 100%, 0% 100%)',
              }}
              className="pointer-events-none absolute -top-8 right-[15%] h-[130%] w-[36%]"
            />

            <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-20" />

            {/* Golden Corner Brackets */}
            <div className="pointer-events-none absolute left-2 top-2 h-6 w-6 border-l-4 border-t-4 border-[#ffd166]" />
            <div className="pointer-events-none absolute right-2 top-2 h-6 w-6 border-r-4 border-t-4 border-[#ffd166]" />
            <div className="pointer-events-none absolute bottom-2 left-2 h-6 w-6 border-b-4 border-l-4 border-[#ffd166]" />
            <div className="pointer-events-none absolute bottom-2 right-2 h-6 w-6 border-b-4 border-r-4 border-[#ffd166]" />

            <div className="relative z-10 flex flex-col items-center text-center">
              {/* Top Crown & Championship Ribbon */}
              <div className="flex items-center gap-3">
                <E7Icon id="legend" size={42} />
                <motion.div
                  animate={{ y: [0, -7, 0] }}
                  transition={{ repeat: Infinity, duration: 1.5, ease: 'easeInOut' }}
                  className="border-2 border-[#ffd166] bg-[#040710] px-4 py-1.5 shadow-[0_4px_0_#040710]"
                >
                  <div className="flex items-center gap-2 font-pixel text-xs uppercase tracking-[0.2em] text-[#ffd166] sm:text-sm">
                    <Crown className="h-5 w-5 text-[#ffd166]" />
                    NHÀ VÔ ĐỊCH TOÀN GIẢI • 1ST PLACE
                    <Crown className="h-5 w-5 text-[#ffd166]" />
                  </div>
                </motion.div>
                <E7Icon id="legend" size={42} />
              </div>

              {/* Champion Duo Members + Center Emblem */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-4 sm:gap-8">
                {champMembers.length > 0 ? (
                  champMembers.map((member, idx) => (
                    <motion.div
                      key={member.id}
                      initial={{ opacity: 0, x: idx === 0 ? -30 : 30 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.25 + idx * 0.14 }}
                      className="flex flex-col items-center"
                    >
                      <div className="relative">
                        <HeroAvatar
                          id={member.avatar || champion.avatar}
                          size={88}
                          borderColor="#ffd166"
                          className="ring-4 ring-[#ffd166]/60 shadow-[0_6px_0_#040710,0_0_28px_rgba(255,209,102,0.55)]"
                        />
                        <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 border-2 border-[#040710] bg-[#ffd166] px-2 py-0.5 font-pixel text-[9px] uppercase text-[#040710]">
                          SLOT {member.slot ?? (idx === 0 ? 'A' : 'B')}
                        </span>
                      </div>
                      <div className="mt-3 font-display text-base font-extrabold uppercase text-white sm:text-lg">
                        {member.name}
                      </div>
                    </motion.div>
                  ))
                ) : (
                  <HeroAvatar
                    id={champion.avatar}
                    size={96}
                    borderColor="#ffd166"
                    className="ring-4 ring-[#ffd166]/60 shadow-[0_6px_0_#040710]"
                  />
                )}
              </div>

              {/* Champion Pair Name + Guild Crest */}
              <div className="mt-4 flex items-center justify-center gap-3">
                <GuildCrest id={champion.emblem} size={40} />
                <h2 className="pixel-glitch-title font-display text-3xl font-extrabold uppercase tracking-wider text-[#ffd166] sm:text-5xl">
                  {champion.name}
                </h2>
                <GuildCrest id={champion.emblem} size={40} />
              </div>

              {/* Massive Animated Champion Score Box */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <div className="border-4 border-[#ffd166] bg-[#040710] px-6 py-2.5 shadow-[0_6px_0_#040710,0_0_28px_rgba(255,209,102,0.4)]">
                  <div className="flex items-center gap-2 font-pixel text-2xl text-[#ffd166] sm:text-4xl">
                    <Trophy className="h-7 w-7 text-[#ffd166]" />
                    <AnimatedNumber target={champion.score} durationMs={1100} />
                    <SSIcon size={28} />
                  </div>
                </div>

                {splitOutcome && (
                  <div
                    className={`border-2 px-4 py-2.5 text-left shadow-[0_4px_0_#040710] ${
                      splitOutcome === 'BOTH_SPLIT'
                        ? 'border-[#10e58f] bg-[#06241a]'
                        : splitOutcome === 'ONE_STEAL'
                        ? 'border-[#ff2e74] bg-[#2a0818]'
                        : 'border-[#ffd166] bg-[#241606]'
                    }`}
                  >
                    <div className="font-pixel text-[9px] uppercase text-[#00e5ff]">
                      CHUNG KẾT CHIA HAY CƯỚP
                    </div>
                    <div className="mt-0.5 font-display text-sm font-extrabold uppercase text-white">
                      {splitOutcome === 'BOTH_SPLIT'
                        ? '🤝 CẢ 2 SPLIT — CHIA ĐÔI 50/50!'
                        : splitOutcome === 'ONE_STEAL'
                        ? '🗡️ STEAL THÀNH CÔNG — ẴM TRỌN 100%!'
                        : '🎁 CẢ 2 STEAL — GIVEAWAY TOÀN SERVER!'}
                    </div>
                    {splitWinnerText && (
                      <div className="text-[11px] font-bold text-[#ffd166]">{splitWinnerText}</div>
                    )}
                  </div>
                )}
              </div>

              {/* Champion Quick Highlights */}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                {[
                  { label: 'Ô TÔ V3', val: `${champion.stats.tilesPainted ?? 0} ô`, show: (champion.stats.tilesPainted ?? 0) > 0 },
                  { label: 'TOP 1 V4', val: `${champion.stats.videoWins ?? 0} lần`, show: (champion.stats.videoWins ?? 0) > 0 },
                  { label: 'CHUYỀN BOM V5', val: `${champion.stats.bombPasses ?? 0} pha`, show: (champion.stats.bombPasses ?? 0) > 0 },
                  { label: 'BÀN TIỆC V6', val: `+${champion.stats.greedFeastPoints ?? 0} SS`, show: (champion.stats.greedFeastPoints ?? 0) > 0 },
                  { label: 'SINH TỒN V7', val: `${champion.stats.bridgeSteps ?? 0} chủ đề`, show: (champion.stats.bridgeSteps ?? 0) > 0 },
                  { label: 'SOULBURN V8', val: `${champion.stats.soulburnWins ?? 0} câu`, show: (champion.stats.soulburnWins ?? 0) > 0 },
                ]
                  .filter((item) => item.show)
                  .map((item) => (
                    <span
                      key={item.label}
                      className="border-2 border-[#ffd166]/60 bg-[#040710]/90 px-2.5 py-1 font-pixel text-[9px] uppercase text-slate-200"
                    >
                      <span className="text-[#ffd166]">{item.label}:</span>{' '}
                      <SkystoneText text={item.val} iconSize={11} />
                    </span>
                  ))}
              </div>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* STEPPED ARCADE TOP 3 PODIUM (SEQUENTIAL REVEAL: 3RD -> 2ND -> 1ST) */}
      {top3.length > 0 && (
        <section className="space-y-2.5">
          <div className="krillion-divider">BỤC VINH QUANG TOP 3 CHUNG CUỘC</div>
          <div className="grid items-end gap-3.5 md:grid-cols-3">
            {[
              { pair: runnerUp, rank: 2, minStep: 2, accent: '#00e5ff', bg: 'bg-[#07182c]/95', height: 'min-h-[215px]', tag: '🥈 2ND PLACE • Á QUÂN' },
              { pair: champion, rank: 1, minStep: 3, accent: '#ffd166', bg: 'bg-[#1f1606]/95', height: 'min-h-[255px]', tag: '👑 1ST PLACE • VÔ ĐỊCH' },
              { pair: thirdPlace, rank: 3, minStep: 1, accent: '#ff2e74', bg: 'bg-[#210918]/95', height: 'min-h-[190px]', tag: '🥉 3RD PLACE • QUÝ QUÂN' },
            ]
              .filter((slot) => Boolean(slot.pair))
              .map((slot) => {
                const pair = slot.pair!;
                const isVisible = revealStep >= slot.minStep;
                const isFirst = slot.rank === 1;
                const isMine = myPairId === pair.id;
                const members = getPairMembers(pair);
                return (
                  <div key={pair.id} className="relative">
                    {!isVisible ? (
                      <div
                        style={{ borderColor: `${slot.accent}55` }}
                        className={`arcade-panel flex flex-col items-center justify-center border-dashed p-4 text-center opacity-60 ${slot.height}`}
                      >
                        <Star className="mb-2 h-7 w-7 animate-pulse" style={{ color: slot.accent }} />
                        <div className="font-pixel text-[10px] uppercase tracking-widest" style={{ color: slot.accent }}>
                          {slot.tag}
                        </div>
                        <div className="mt-1 font-pixel text-xs text-slate-400">ĐANG CÔNG BỐ...</div>
                      </div>
                    ) : (
                      <motion.div
                        initial={{ opacity: 0, y: 42, scale: 0.92 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                        style={{
                          borderColor: slot.accent,
                          boxShadow: isFirst
                            ? '0 8px 0 #040710, 0 0 42px rgba(255,209,102,0.5)'
                            : `0 6px 0 #040710, 0 0 24px ${slot.accent}33`,
                        }}
                        className={`arcade-panel relative flex flex-col items-center justify-between overflow-hidden border-2 p-4 text-center ${slot.height} ${slot.bg}`}
                      >
                        <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-20" />

                        {isMine && (
                          <div className="absolute right-2 top-2 z-20 border border-[#10e58f] bg-[#040710] px-1.5 py-0.5 font-pixel text-[8px] uppercase text-[#10e58f]">
                            ĐỘI CỦA BẠN
                          </div>
                        )}

                        <div className="relative z-10 flex w-full flex-col items-center">
                          {isFirst && (
                            <motion.div
                              animate={{ y: [0, -4, 0] }}
                              transition={{ repeat: Infinity, duration: 1.4 }}
                            >
                              <Crown className="mb-1 h-7 w-7 text-[#ffd166]" />
                            </motion.div>
                          )}
                          <div
                            style={{ backgroundColor: slot.accent, color: slot.rank === 3 ? '#ffffff' : '#040710' }}
                            className="border-2 border-[#040710] px-3 py-0.5 font-pixel text-[9px] uppercase shadow-[0_2px_0_#040710]"
                          >
                            {slot.tag}
                          </div>

                          <div className="my-3 flex items-center justify-center gap-2">
                            <HeroAvatar
                              id={pair.avatar}
                              size={isFirst ? 68 : 54}
                              borderColor={pair.color}
                              className="ring-2 ring-white"
                            />
                          </div>

                          <div className="flex items-center justify-center gap-1.5">
                            <GuildCrest id={pair.emblem} size={22} />
                            <div className="pixel-glitch-sm font-display text-xl font-extrabold uppercase text-white sm:text-2xl">
                              {pair.name}
                            </div>
                          </div>

                          {members.length > 0 && (
                            <div className="mt-1 text-xs font-bold text-slate-300">
                              {members.map((m) => m.name).join(' • ')}
                            </div>
                          )}
                        </div>

                        {/* Stepped Arcade Pedestal Base */}
                        <div
                          style={{ borderColor: slot.accent }}
                          className="relative z-10 mt-3 w-full border-2 bg-[#040710] px-3 py-2 shadow-[0_3px_0_#040710]"
                        >
                          <div className="flex items-center justify-center gap-1.5 font-pixel text-base text-[#ffd166] sm:text-lg">
                            <AnimatedNumber target={pair.score} durationMs={950} /> <SSIcon size={16} />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </div>
                );
              })}
          </div>
        </section>
      )}

      {/* SEQUENTIAL EVENT STATISTICS (REVEALED ONE BY ONE!) */}
      {revealStep >= 4 && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="krillion-divider flex-1">
              📊 THỐNG KÊ TOÀN GIẢI ({Math.min(revealedStats, eventStats.length)}/{eventStats.length})
            </div>
            {revealedStats < eventStats.length && (
              <span className="animate-pulse font-pixel text-[9px] uppercase text-[#00e5ff]">
                ĐANG LẬT TỪNG CHỈ SỐ...
              </span>
            )}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <AnimatePresence>
              {eventStats.slice(0, revealedStats).map((st, idx) => (
                <motion.div
                  key={st.id}
                  initial={{ opacity: 0, y: 20, scale: 0.92 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                  style={{ borderColor: st.accent }}
                  className="arcade-panel relative overflow-hidden border-2 p-3.5 shadow-[0_5px_0_#040710]"
                >
                  <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-15" />
                  <div className="relative z-10 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-pixel text-[9px] uppercase tracking-wider" style={{ color: st.accent }}>
                        STAT #{String(idx + 1).padStart(2, '0')}
                      </div>
                      <div className="mt-0.5 font-display text-xs font-extrabold uppercase text-white sm:text-sm">
                        {st.label}
                      </div>
                    </div>
                    <div className="shrink-0 border border-white/20 bg-[#040710] p-1">
                      <E7Icon id={st.icon} size={24} />
                    </div>
                  </div>
                  <div className="relative z-10 mt-2.5 flex items-baseline gap-1 font-pixel text-xl text-[#ffd166] sm:text-2xl">
                    <AnimatedNumber target={st.value} durationMs={750} />
                    {st.isSkystone ? (
                      <SSIcon size={18} />
                    ) : (
                      st.suffix && <span className="text-sm text-slate-300">{st.suffix}</span>
                    )}
                  </div>
                  <div className="relative z-10 mt-1 text-[11px] font-bold text-slate-400">
                    {st.sublabel}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </section>
      )}

      {/* SEQUENTIAL HALL OF FAME SPECIAL AWARDS (REVEALED ONE BY ONE!) */}
      {revealStep >= 4 && awards.length > 0 && revealedStats >= eventStats.length && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="krillion-divider flex-1">
              🏅 DANH HIỆU ĐẶC BIỆT — HALL OF FAME ({Math.min(revealedAwards, awards.length)}/{awards.length})
            </div>
            {revealedAwards < awards.length && (
              <span className="animate-pulse font-pixel text-[9px] uppercase text-[#ffd166]">
                ĐANG XƯỚNG TÊN DANH HIỆU...
              </span>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <AnimatePresence>
              {awards.slice(0, revealedAwards).map((aw, idx) => {
                const winPair = pairs.find((p) => p.id === aw.pairId) ?? null;
                const winMembers = getPairMembers(winPair);
                const isMine = myPairId === aw.pairId;
                return (
                  <motion.div
                    key={aw.id}
                    initial={{ opacity: 0, scale: 0.86, y: 24 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ type: 'spring', stiffness: 280, damping: 20 }}
                    style={{
                      borderColor: aw.accent,
                      boxShadow: `0 5px 0 #040710, 0 0 22px ${aw.accent}28`,
                    }}
                    className="arcade-panel relative overflow-hidden border-2 p-3.5"
                  >
                    <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-15" />
                    <div className="relative z-10 flex items-center justify-between gap-2 border-b border-[#223863] pb-2">
                      <span
                        style={{ backgroundColor: aw.accent, color: '#040710' }}
                        className="px-2 py-0.5 font-pixel text-[8px] uppercase"
                      >
                        <Award className="mr-1 inline h-3 w-3" />
                        AWARD #{String(idx + 1).padStart(2, '0')}
                      </span>
                      {isMine && (
                        <span className="border border-[#10e58f] bg-[#040710] px-1.5 py-0.5 font-pixel text-[8px] text-[#10e58f]">
                          CỦA BẠN!
                        </span>
                      )}
                    </div>

                    <div className="relative z-10 mt-3 flex items-center gap-3">
                      <div className="relative shrink-0">
                        {winPair ? (
                          <HeroAvatar id={winPair.avatar} size={50} borderColor={aw.accent} />
                        ) : (
                          <div className="flex h-[50px] w-[50px] items-center justify-center border-2 border-[#ffd166] bg-[#040710]">
                            <E7Icon id={aw.icon} size={32} />
                          </div>
                        )}
                        <div className="absolute -bottom-1.5 -right-1.5 border border-[#040710] bg-[#040710] p-0.5">
                          <E7Icon id={aw.icon} size={18} />
                        </div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-pixel text-[10px] uppercase leading-tight" style={{ color: aw.accent }}>
                          {aw.title}
                        </div>
                        <div className="text-[11px] font-bold text-slate-400">{aw.subtitle}</div>
                        <div className="mt-1 truncate font-display text-base font-extrabold uppercase text-white">
                          {aw.pairName}
                        </div>
                        {winMembers.length > 0 && (
                          <div className="truncate text-[10px] font-bold text-slate-300">
                            {winMembers.map((m) => m.name).join(' & ')}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="relative z-10 mt-3 flex items-center justify-between border-2 border-[#223863] bg-[#040710] px-2.5 py-1.5">
                      <span className="font-pixel text-[9px] uppercase text-slate-400">THÀNH TÍCH</span>
                      <span className="font-pixel text-xs text-[#ffd166]">
                        <SkystoneText text={aw.valueLabel} iconSize={13} />
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </section>
      )}

      {/* FESTIVE CHRISTMAS CELEBRATION ARENA + FULL FINAL LEADERBOARD */}
      <section className="grid gap-4 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-7">
          <div className="krillion-divider">
            <Flame className="h-3.5 w-3.5 text-[#ffd166]" /> SÂN KHẤU GIÁNG SINH ĂN MỪNG CHUNG CUỘC
          </div>
          <LiveArena state={state} heightClass="h-[clamp(240px,34vh,360px)]" />
        </div>

        <div className="arcade-panel flex flex-col p-3.5 lg:col-span-5">
          <div className="mb-2.5 flex items-center justify-between gap-2 border-b-2 border-[#223863] pb-2">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-[#ffd166]" />
              <span className="font-display text-sm font-extrabold uppercase text-[#ffd166]">
                BẢNG XẾP HẠNG CHUNG CUỘC ({pairs.length} CẶP)
              </span>
            </div>
            {myRank && (
              <span className="border border-[#00e5ff] bg-[#040710] px-2 py-0.5 font-pixel text-[9px] text-[#00e5ff]">
                BẠN: #{myRank}
              </span>
            )}
          </div>
          <div className="max-h-[340px] flex-1 overflow-y-auto pr-1">
            <LeaderboardList pairs={pairs} players={state.players} highlightPairId={myPairId ?? undefined} />
          </div>
        </div>
      </section>
    </div>
  );
}
