import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, Music, SlidersHorizontal, Snowflake, Volume2, VolumeX } from 'lucide-react';
import {
  FACTION_INFO,
  ROUND_INFO,
  ROUND_ORDER_LIST,
  type ClientGameState,
  type GameSfxId,
  type SummonRevealPayload,
} from '../../../shared/types';
import { emitWithAck, getSocket } from '../lib/socket';
import { soundFX } from '../lib/sound';
import { useCountdown } from '../lib/useCountdown';
import { PixelWinterBackdrop } from '../components/PixelWinterBackdrop';
import { E7Icon, HeroAvatar, SkystoneText, SSIcon } from '../components/E7Assets';
import { LiveArena } from '../components/LiveArena';
import { SummonModal } from '../components/SummonModal';
import { LeaderboardList } from '../components/LeaderboardList';
import { VideoRushStage } from '../components/VideoRushStage';
import { CountdownHUD, UrgentCountdownOverlay } from '../components/CountdownHUD';
import { ChristmasGarland, ExplosionBanner } from '../components/FestiveEffects';
import { OlympiaObstacleBoard } from '../components/OlympiaObstacleBoard';
import { BombPassStage, GreedFeastStage } from '../components/NewGamesStage';
import { SurvivalCircleStage } from '../components/SurvivalCircleStage';
import { SoulburnFinaleStage } from '../components/SoulburnFinaleStage';
import { SplitStealStage } from '../components/SplitStealStage';
import { RoundCutscene } from '../components/RoundCutscene';
import { RoundRulesModal } from '../components/RoundRulesModal';
import { AwardCeremonyStage } from '../components/AwardCeremonyStage';
import { RoundVictoryOverlay, type RoundVictorySummary } from '../components/RoundVictoryOverlay';
import { StageControlBar } from '../components/StageControlBar';

const PIN_KEY = 'orbis_host_pin_v1';

export function StagePage() {
  const [pin, setPin] = useState(() => sessionStorage.getItem(PIN_KEY) || '');
  const [stageAuthed, setStageAuthed] = useState(false);
  const [pinErr, setPinErr] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [state, setState] = useState<ClientGameState | null>(null);
  const [soundOn, setSoundOn] = useState(true);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [bgmOn, setBgmOn] = useState(false);
  const [sfxVol, setSfxVol] = useState(() => Math.round(soundFX.sfxVolume * 100));
  const [bgmVol, setBgmVol] = useState(() => Math.round(soundFX.bgmVolume * 100));
  const [showMixer, setShowMixer] = useState(false);
  const mixerRef = useRef<HTMLDivElement | null>(null);
  const [snowOn, setSnowOn] = useState(true);
  const [activeSummon, setActiveSummon] = useState<SummonRevealPayload | null>(null);
  const [visibleToast, setVisibleToast] = useState<ClientGameState['recentToast']>(null);
  const [showCutscene, setShowCutscene] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [mcOpen, setMcOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('mc') === '1';
  });
  const [mcAuthed, setMcAuthed] = useState(false);
  const [dismissedVictoryKey, setDismissedVictoryKey] = useState<string | null>(null);
  const prevRoundRef = useRef<string | null>(null);
  const prevToastId = useRef<string | null>(null);
  const prevTickRef = useRef(0);
  const prevTerrFeedIdRef = useRef<string | null>(null);
  const lastTerrPopAt = useRef(0);
  const prevQuizStatusRef = useRef<string | null>(null);
  const prevObsRevealedCountRef = useRef<number>(0);
  const prevFeastPhaseRef = useRef<string | null>(null);
  const handleCutsceneDone = useCallback(() => {
    setShowCutscene(false);
    if (prevRoundRef.current !== 'FINISHED') {
      setRulesOpen(true);
    }
  }, []);
  const handleCutsceneSkipAll = useCallback(() => {
    setShowCutscene(false);
    setRulesOpen(false);
  }, []);

  // Reset Obstacle revealed row count when switching puzzles so flip SFX always fires
  useEffect(() => {
    prevObsRevealedCountRef.current = 0;
  }, [state?.round, state?.obstacle?.puzzleIndex]);

  useEffect(() => {
    if (!showMixer) return;
    const onDocDown = (e: MouseEvent) => {
      if (mixerRef.current && !mixerRef.current.contains(e.target as Node)) {
        setShowMixer(false);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, [showMixer]);

  // Trigger a distinct cutscene whenever transitioning into ANY new round!
  useEffect(() => {
    if (!state) return;
    if (prevRoundRef.current !== null && prevRoundRef.current !== state.round && state.round !== 'LOBBY') {
      setShowCutscene(true);
      setRulesOpen(false);
    }
    prevRoundRef.current = state.round;
  }, [state?.round]);

  // Auto-expire bottom toast banner even when no new state update arrives
  useEffect(() => {
    const t = state?.recentToast;
    if (!t) {
      setVisibleToast(null);
      return;
    }
    const remaining = 4000 - (Date.now() - t.timestamp);
    if (remaining <= 0) {
      setVisibleToast(null);
      return;
    }
    setVisibleToast(t);
    const timer = setTimeout(() => setVisibleToast((cur) => (cur?.id === t.id ? null : cur)), remaining);
    return () => clearTimeout(timer);
  }, [state?.recentToast?.id, state?.recentToast?.timestamp]);

  // Auto-unlock Web Audio on first click/key anywhere on Stage while soundOn is true
  useEffect(() => {
    if (!soundOn) {
      soundFX.setEnabled(false);
      return;
    }
    const unlockNow = () => {
      if (soundFX.unlock(true)) setAudioUnlocked(true);
    };
    window.addEventListener('pointerdown', unlockNow, { once: true });
    window.addEventListener('keydown', unlockNow, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockNow);
      window.removeEventListener('keydown', unlockNow);
    };
  }, [soundOn]);

  // Live mid-round gameplay SFX (Territory paints/steals, Quiz reveal, Obstacle flip, Feast reveal)
  useEffect(() => {
    if (!state || !soundOn) return;

    const topTerrEv = state.territory.runtime.feed[0];
    if (state.round === 'TERRITORY' && topTerrEv && topTerrEv.id !== prevTerrFeedIdRef.current) {
      const now = Date.now();
      if (prevTerrFeedIdRef.current !== null && now - lastTerrPopAt.current > 200) {
        lastTerrPopAt.current = now;
        if (topTerrEv.stolen) soundFX.territorySteal();
        else soundFX.pop();
      }
      prevTerrFeedIdRef.current = topTerrEv.id;
    }

    if (state.round === 'QUIZ') {
      const st = state.quiz.runtime.status;
      if (prevQuizStatusRef.current && prevQuizStatusRef.current !== 'REVEALED' && st === 'REVEALED') {
        soundFX.quizReveal();
      }
      prevQuizStatusRef.current = st;
    }

    if (state.round === 'OBSTACLE' && state.obstacle) {
      const cnt = state.obstacle.rows.filter((r) => r.status === 'REVEALED').length;
      if (cnt > prevObsRevealedCountRef.current) {
        soundFX.obstacleFlip();
      }
      prevObsRevealedCountRef.current = cnt;
    }

    if (state.round === 'GREED_FEAST') {
      const ph = state.greedFeast.runtime.phase;
      if (prevFeastPhaseRef.current && prevFeastPhaseRef.current !== 'REVEAL' && ph === 'REVEAL') {
        soundFX.feastReveal();
      }
      prevFeastPhaseRef.current = ph;
    }
  }, [
    state?.round,
    state?.territory.runtime.feed[0]?.id,
    state?.quiz.runtime.status,
    state?.obstacle?.rows,
    state?.greedFeast.runtime.phase,
    soundOn,
  ]);

  useEffect(() => {
    const socket = getSocket();
    const onState = (s: ClientGameState) => setState(s);
    const onSummon = (payload: SummonRevealPayload) => { setActiveSummon(payload); };
    const onSoulburnAudio = (payload: { playing?: boolean }) => {
      soundFX.setExternalDuck(Boolean(payload?.playing));
    };
    const onStageSfx = (payload: { sfx?: GameSfxId }) => {
      if (payload?.sfx && soundFX.enabled) soundFX.playEventSfx(payload.sfx);
    };
    const onSkipCutscene = () => {
      setShowCutscene(false);
      setRulesOpen(false);
    };
    const joinStage = () => {
      const saved = sessionStorage.getItem(PIN_KEY);
      if (!saved) return;
      void emitWithAck('stage:join', { pin: saved }).then((res) => {
        if (res.ok) {
          setStageAuthed(true);
          setPinErr('');
        } else {
          sessionStorage.removeItem(PIN_KEY);
          setStageAuthed(false);
        }
      });
    };
    socket.on('state:update', onState);
    socket.on('summon:reveal', onSummon);
    socket.on('soulburn:audioControl', onSoulburnAudio);
    socket.on('stage:sfx', onStageSfx);
    socket.on('cutscene:skip', onSkipCutscene);
    socket.on('connect', joinStage);
    joinStage();
    return () => {
      socket.off('state:update', onState);
      socket.off('summon:reveal', onSummon);
      socket.off('soulburn:audioControl', onSoulburnAudio);
      socket.off('stage:sfx', onStageSfx);
      socket.off('cutscene:skip', onSkipCutscene);
      socket.off('connect', joinStage);
      soundFX.setExternalDuck(false);
      soundFX.setBgm(false);
    };
  }, []);

  useEffect(() => {
    const t = state?.recentToast;
    if (!t || t.id === prevToastId.current) return;
    prevToastId.current = t.id;
    if (!soundOn) return;
    if (t.sfx) soundFX.playEventSfx(t.sfx);
  }, [state?.recentToast?.id, soundOn]);

  useEffect(() => { if (state && state.lastSummon === null) setActiveSummon(null); }, [state?.lastSummon]);

  const activeEndsAt = useMemo(() => {
    if (!state) return null;
    if (state.round === 'QUIZ') return state.quiz.runtime.endsAt;
    if (state.round === 'OBSTACLE') return state.obstacle?.endsAt ?? null;
    if (state.round === 'TERRITORY') return state.territory.runtime.endsAt;
    if (state.round === 'VIDEO_RUSH') return state.videoRush.runtime.endsAt;
    if (state.round === 'BOMB_PASS') return state.bombPass.runtime.endsAt;
    if (state.round === 'GREED_FEAST') return state.greedFeast.runtime.endsAt;
    if (state.round === 'GLASS_BRIDGE') return state.survivalCircle.runtime.turnEndsAt;
    if (state.round === 'SOULBURN_FINALE') return state.soulburnFinale.runtime.endsAt;
    if (state.round === 'SPLIT_STEAL') return state.splitSteal.runtime.endsAt;
    return null;
  }, [state]);

  // Compute prominent Round Victory + Team Leaderboard summary when a round concludes
  const roundVictorySummary = useMemo<RoundVictorySummary | null>(() => {
    if (!state) return null;
    const sorted = [...state.pairs].sort((a, b) => b.score - a.score);
    const leader = sorted[0] ?? null;

    if (state.round === 'QUIZ') {
      const rt = state.quiz.runtime;
      if (rt.status === 'REVEALED' && rt.questionIndex + 1 >= state.contentCounts.quiz) {
        return {
          key: `quiz-done-${rt.questionIndex}`,
          roundTag: 'VÒNG 1 • KHỞI ĐỘNG',
          headline: 'HOÀN THÀNH VÒNG 1!',
          subline: leader ? `${leader.name} tạm dẫn đầu với ${leader.score.toLocaleString()} SS!` : 'Hoàn thành 20 câu hỏi!',
          accent: '#ff2e74',
          winnerPairId: leader?.id,
          highlights: [
            { label: 'SỐ CÂU', value: `${state.contentCounts.quiz} CÂU`, color: '#00e5ff' },
            ...(leader ? [{ label: 'TOP 1 HIỆN TẠI', value: `${leader.score.toLocaleString()} SS`, color: '#ffd166' }] : []),
          ],
        };
      }
    }

    if (state.round === 'OBSTACLE' && state.obstacle?.keywordRevealed) {
      const obs = state.obstacle;
      const solver = obs.keywordSolvedByPairId
        ? state.pairs.find((p) => p.id === obs.keywordSolvedByPairId) ?? null
        : null;
      return {
        key: `obs-done-${obs.puzzleIndex}-${obs.keywordSolvedByPairId ?? 'rev'}`,
        roundTag: 'VÒNG 2 • CHƯỚNG NGẠI VẬT',
        headline: solver ? `${solver.name} CHINH PHỤC CNV!` : 'ĐÃ LẬT TỪ KHÓA CNV!',
        subline: `Từ khóa: "${obs.mainKeyword ?? obs.keywordSolvedText ?? ''}"${solver ? ` — ${solver.name} xuất sắc giải mã!` : ''}`,
        accent: '#00e5ff',
        winnerPairId: solver?.id ?? leader?.id,
        highlights: [
          { label: 'TỪ KHÓA', value: (obs.mainKeyword ?? obs.keywordSolvedText ?? '').toUpperCase(), color: '#10e58f' },
          ...(solver ? [{ label: 'ĐỘI GIẢI MÃ', value: solver.name, color: '#ffd166' }] : []),
        ],
      };
    }

    if (state.round === 'TERRITORY' && state.territory.runtime.phase === 'FINISHED' && state.territory.runtime.summary) {
      const sum = state.territory.runtime.summary;
      const winLabel =
        sum.winningFaction === 'TIE'
          ? 'HAI PHE HÒA NHAU!'
          : `${FACTION_INFO[sum.winningFaction].name.toUpperCase()} TOÀN THẮNG!`;
      return {
        key: `terr-done-${sum.covenantScore}-${sum.moonlightScore}`,
        roundTag: 'VÒNG 3 • CHIẾM LÃNH THỔ',
        headline: winLabel,
        subline:
          sum.winningFaction === 'TIE'
            ? `Tỉ số ${sum.covenantScore} - ${sum.moonlightScore} (${sum.covenantTiles} vs ${sum.moonlightTiles} ô)`
            : `Tỉ số ${sum.covenantScore} - ${sum.moonlightScore} — Toàn phe thắng nhận +${state.territory.winningFactionBonus} SS/đội!`,
        accent: sum.winningFaction === 'covenant' ? '#ff2e74' : '#00e5ff',
        winnerPairId: leader?.id,
        highlights: [
          { label: 'COVENANT', value: `${sum.covenantTiles} Ô (${sum.covenantScore})`, color: '#ff2e74' },
          { label: 'MOONLIGHT', value: `${sum.moonlightTiles} Ô (${sum.moonlightScore})`, color: '#00e5ff' },
        ],
      };
    }

    if (state.round === 'VIDEO_RUSH') {
      const rt = state.videoRush.runtime;
      if (rt.status === 'REVEALED' && rt.itemIndex + 1 >= state.contentCounts.videoRush) {
        const topSpeed = rt.rankedResults.find((r) => r.verdict === 'CORRECT');
        const speedPair = topSpeed ? state.pairs.find((p) => p.id === topSpeed.pairId) : null;
        return {
          key: `vr-done-${rt.itemIndex}`,
          roundTag: 'VÒNG 4 • TĂNG TỐC',
          headline: 'HOÀN THÀNH VÒNG 4!',
          subline: speedPair
            ? `Về nhất câu cuối: ${speedPair.name} (${(topSpeed!.elapsedMs / 1000).toFixed(2)}s)!`
            : 'Đã hoàn thành tất cả các chặng Tăng Tốc!',
          accent: '#ffd166',
          winnerPairId: speedPair?.id ?? leader?.id,
          highlights: [
            { label: 'ĐÁP ÁN CUỐI', value: rt.revealedAnswer ?? state.videoRush.item?.answer ?? '—', color: '#10e58f' },
          ],
        };
      }
    }

    if (state.round === 'BOMB_PASS') {
      const bp = state.bombPass.runtime;
      if (bp.phase === 'EXPLODED' && (bp.currentWave ?? 0) >= (bp.totalWaves ?? 5)) {
        const topPasser = [...state.pairs].sort(
          (a, b) => (bp.passesByPair[b.id] ?? 0) - (bp.passesByPair[a.id] ?? 0)
        )[0];
        return {
          key: `bomb-done-${bp.currentWave}-${bp.passCount}`,
          roundTag: 'VÒNG 5 • BOM QUÀ NỔ',
          headline: 'KẾT THÚC 5 ĐỢT BOM!',
          subline: topPasser
            ? `Vua Chuyền Bom: ${topPasser.name} (${bp.passesByPair[topPasser.id] ?? 0} pha chuyền)!`
            : 'Các đội đã sống sót qua 5 đợt bom!',
          accent: '#ff2e74',
          winnerPairId: topPasser?.id ?? leader?.id,
          highlights: [
            { label: 'TỔNG CHUYỀN', value: `${bp.passCount} PHA`, color: '#ffd166' },
            ...(topPasser ? [{ label: 'VUA NÉM BOM', value: topPasser.name, color: '#10e58f' }] : []),
          ],
        };
      }
    }

    if (state.round === 'GREED_FEAST' && state.greedFeast.runtime.phase === 'FINISHED') {
      return {
        key: `feast-done-${state.greedFeast.runtime.history.length}`,
        roundTag: 'VÒNG 6 • BÀN TIỆC THAM LAM',
        headline: 'KẾT THÚC BÀN TIỆC!',
        subline: leader
          ? `${leader.name} đang dẫn đầu BXH với ${leader.score.toLocaleString()} SS!`
          : '4 hiệp đấu trí đã khép lại!',
        accent: '#ffd166',
        winnerPairId: leader?.id,
        highlights: [
          { label: 'SỐ HIỆP', value: `${state.greedFeast.totalRounds} HIỆP`, color: '#ffd166' },
        ],
      };
    }

    if (state.round === 'SOULBURN_FINALE' && state.soulburnFinale.runtime.phase === 'TURN_DONE') {
      const lastTurn = state.soulburnFinale.runtime.completedTurns[state.soulburnFinale.runtime.completedTurns.length - 1];
      return {
        key: `sb-turn-${lastTurn?.completedAt ?? state.soulburnFinale.runtime.completedTurns.length}`,
        roundTag: 'VÒNG 8 • VỀ ĐÍCH SOULBURN',
        headline: lastTurn ? `HOÀN THÀNH LƯỢT: ${lastTurn.pairName}!` : 'HOÀN THÀNH LƯỢT VỀ ĐÍCH!',
        subline: lastTurn
          ? `Tổng điểm lượt: ${lastTurn.totalDelta >= 0 ? '+' : ''}${lastTurn.totalDelta} SS (${lastTurn.correctCount}/3 câu đúng${lastTurn.soulburnHit ? ' • 🔥 SOULBURN TRÚNG!' : ''})`
          : 'Cập nhật Bảng Xếp Hạng mới nhất!',
        accent: '#22d3ee',
        winnerPairId: lastTurn?.pairId ?? leader?.id,
        highlights: lastTurn
          ? [
              { label: 'ĐIỂM LƯỢT', value: `${lastTurn.totalDelta >= 0 ? '+' : ''}${lastTurn.totalDelta} SS`, color: lastTurn.totalDelta >= 0 ? '#10e58f' : '#ff2e74' },
              { label: 'CHÍNH XÁC', value: `${lastTurn.correctCount}/3 CÂU`, color: '#ffd166' },
            ]
          : undefined,
      };
    }

    return null;
  }, [state]);

  const countdown = useCountdown(activeEndsAt, state?.serverTime);
  useEffect(() => {
    if (!state) return;
    const isUrgent = Boolean(activeEndsAt && countdown > 0 && countdown <= 7);
    soundFX.setGameContext(state.round, isUrgent, false);
  }, [state?.round, activeEndsAt, countdown]);

  useEffect(() => {
    prevTickRef.current = 0;
  }, [activeEndsAt]);

  useEffect(() => {
    if (!soundOn || !activeEndsAt) return;
    if (countdown > 0 && countdown !== prevTickRef.current && countdown <= 5) {
      prevTickRef.current = countdown;
      soundFX.tick(countdown <= 3);
    } else if (countdown === 0 && prevTickRef.current === 1) {
      prevTickRef.current = 0;
      soundFX.timeUp();
    }
  }, [countdown, activeEndsAt, soundOn]);

  // Restore BGM smoothly when Round 8 question countdown reaches 0 or phase leaves QUESTION_OPEN
  useEffect(() => {
    if (!state) return;
    if (state.round !== 'SOULBURN_FINALE' || state.soulburnFinale.runtime.phase !== 'QUESTION_OPEN') {
      soundFX.setExternalDuck(false);
      return;
    }
    if (activeEndsAt && countdown === 0) {
      soundFX.setExternalDuck(false);
    }
  }, [state?.round, state?.soulburnFinale.runtime.phase, activeEndsAt, countdown]);

  if (!stageAuthed) {
    return (
      <div className="relative flex min-h-dvh items-center justify-center bg-[#050a14] p-4">
        <PixelWinterBackdrop snowEnabled />
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const trimmed = pin.trim();
            if (!trimmed) return;
            setAuthBusy(true);
            const res = await emitWithAck('stage:join', { pin: trimmed });
            setAuthBusy(false);
            if (!res.ok) {
              setPinErr(res.error || 'Sai mật khẩu!');
              return;
            }
            sessionStorage.setItem(PIN_KEY, trimmed);
            setStageAuthed(true);
            setPinErr('');
          }}
          className="arcade-panel-cyan relative z-10 w-full max-w-sm p-6 text-center"
        >
          <E7Icon id="legend" size={44} />
          <h1 className="pixel-glitch-sm mt-2 font-display text-2xl font-bold uppercase">SÂN KHẤU // STAGE</h1>
          <p className="mt-1 text-xs text-slate-400">Nhập mật khẩu BTC để mở màn hình chiếu.</p>
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Nhập mật khẩu..."
            autoFocus
            className="mt-4 w-full border-2 border-[#223863] bg-[#040710] px-4 py-3 text-center font-pixel text-xl text-[#ffd166] outline-none focus:border-[#00e5ff]"
          />
          {pinErr && (
            <div className="mt-2 border border-[#ff2e74] bg-[#ff2e74]/20 px-2 py-1 text-xs font-bold text-white">
              {pinErr}
            </div>
          )}
          <button
            type="submit"
            disabled={authBusy}
            className="kahoot-btn kahoot-cyan mt-4 w-full py-3 text-sm uppercase disabled:opacity-50"
          >
            {authBusy ? 'ĐANG MỞ...' : 'MỞ SÂN KHẤU'}
          </button>
        </form>
      </div>
    );
  }

  if (!state) {
    return <div className="flex min-h-screen items-center justify-center bg-[#050a14] font-pixel text-xs text-[#00e5ff]">CONNECTING STAGE...</div>;
  }

  const rMeta = ROUND_INFO[state.round];
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const renderMain = () => {
    // LOBBY: Big Cozy Christmas Plaza Gathering!
    if (state.round === 'LOBBY') {
      return (
        <div className="flex flex-col gap-3 xl:flex-row xl:items-start">
          <div className="min-w-0 flex-1 space-y-2.5">
            <LiveArena state={state} heightClass="h-[clamp(400px,66vh,660px)]" />
            <div className="arcade-panel-cyan flex flex-wrap items-center justify-between gap-2 px-3.5 py-2">
              <div className="text-xs font-bold uppercase text-slate-200">
                THAM GIA: <span className="font-mono text-[#00e5ff]">{origin}/arena</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-bold text-[#10e58f]">{state.connectedPlayerCount} HERO ĐANG QUÂY QUẦN</span>
                <span className="border-2 border-[#ffd166] bg-[#040710] px-2.5 py-0.5 font-pixel text-sm text-[#ffd166]">
                  MÃ PHÒNG: {state.roomCode}
                </span>
              </div>
            </div>
          </div>
          <div className="arcade-panel flex w-full flex-col p-2.5 xl:sticky xl:top-2 xl:max-h-[calc(100dvh-110px)] xl:w-[290px] xl:shrink-0 2xl:w-[310px]">
            <div className="krillion-divider mb-2 shrink-0">CẶP ĐÔI ({state.pairs.length})</div>
            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
              <LeaderboardList pairs={state.pairs} players={state.players} compact playSfx={soundOn} />
            </div>
          </div>
        </div>
      );
    }

    // R1: QUIZ (Big Run-to-Zone Arena + Hero Countdown!)
    if (state.round === 'QUIZ') {
      const q = state.quiz.question;
      const rt = state.quiz.runtime;
      return (
        <div className="flex flex-col gap-3 xl:flex-row xl:items-start">
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="arcade-panel-pink space-y-1.5 px-4 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-xs font-extrabold uppercase text-[#ffd166]">
                  CÂU {rt.questionIndex + 1}/{state.contentCounts.quiz} • {q?.points ?? 0} <SSIcon size={13} /> • CHẠY VÀO Ô A / B / C / D
                </span>
                <span className="border border-[#00e5ff]/60 bg-[#040710] px-2.5 py-0.5 text-xs font-bold text-[#00e5ff]">
                  {rt.submittedPlayerIds.length}/{state.connectedPlayerCount} ĐÃ CHỌN
                </span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-display text-lg font-extrabold leading-snug text-white sm:text-xl xl:text-2xl">
                  {q?.prompt || 'Sẵn sàng!'}
                </h2>
                {q?.relatedImages && q.relatedImages.length > 0 && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    {q.relatedImages.slice(0, 4).map((src, i) => (
                      <img
                        key={i}
                        src={src}
                        alt=""
                        className="h-10 w-10 border-2 border-[#ffd166] bg-[#040710] object-cover sm:h-12 sm:w-12"
                      />
                    ))}
                  </div>
                )}
              </div>
              <CountdownHUD
                endsAt={rt.status === 'OPEN' ? rt.endsAt : null}
                startedAt={rt.startedAt}
                durationSec={q?.timeLimitSec ?? 10}
                serverTime={state.serverTime}
                label="ĐẾM NGƯỢC R1"
                idleLabel={rt.status === 'IDLE' ? 'CHỌN CÂU ĐỂ BẮT ĐẦU' : rt.status === 'LOCKED' ? 'ĐÃ HẾT GIỜ!' : undefined}
                size="compact"
              />
            </div>

            <LiveArena state={state} heightClass="h-[clamp(300px,46vh,480px)]" />

            {/* Kahoot-Style 4-Option Bar with Geometric Shapes & Live Vote Bars */}
            {q && rt.status !== 'IDLE' && (
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                {q.options.map((opt, idx) => {
                  const shapes = ['▲', '◆', '●', '■'];
                  const letters = ['A', 'B', 'C', 'D'];
                  const styles = [
                    'border-[#ff2e74] bg-[#2a0818] text-white',
                    'border-[#3b82f6] bg-[#0a1b3d] text-white',
                    'border-[#ffd166] bg-[#261d06] text-white',
                    'border-[#10e58f] bg-[#06241a] text-white',
                  ];
                  const barColors = ['#ff2e74', '#3b82f6', '#ffd166', '#10e58f'];
                  const count = rt.zoneCounts[idx] ?? 0;
                  const totalVotes = Math.max(1, rt.zoneCounts.reduce((a, b) => a + b, 0));
                  const pct = Math.round((count / totalVotes) * 100);
                  const isCorrect = rt.status === 'REVEALED' && q.correctIndex === idx;
                  const isDimmed = rt.status === 'REVEALED' && q.correctIndex !== idx;
                  return (
                    <div
                      key={idx}
                      className={`relative overflow-hidden border-2 px-3 py-2 shadow-[0_3px_0_#040710] transition-all ${styles[idx]} ${
                        isCorrect ? 'ring-4 ring-[#10e58f] brightness-125' : isDimmed ? 'opacity-40' : ''
                      }`}
                    >
                      <div
                        className="pointer-events-none absolute inset-y-0 left-0 opacity-25 transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: barColors[idx] }}
                      />
                      <div className="relative z-10 flex items-center justify-between gap-1.5">
                        <span className="inline-flex h-5 w-5 items-center justify-center border border-white/30 bg-black/40 font-pixel text-[10px]">
                          {shapes[idx]}
                        </span>
                        <span className="font-pixel text-[9px] text-[#ffd166]">
                          {isCorrect ? '✓ ĐÚNG!' : `${letters[idx]} • ${count} (${pct}%)`}
                        </span>
                      </div>
                      <div className="relative z-10 mt-1 font-display text-xs font-extrabold leading-tight sm:text-sm">
                        {opt}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {rt.status === 'REVEALED' && rt.results.length > 0 && (
              <div className="arcade-panel flex flex-wrap items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold">
                <span className="font-pixel text-[9px] text-[#ffd166]">KẾT QUẢ CÂU:</span>
                {rt.results.filter((r) => r.pointsAwarded > 0).slice(0, 6).map((r) => (
                  <span key={r.pairId} className="border border-[#10e58f] bg-[#10e58f]/15 px-2 py-0.5 text-[#10e58f]">
                    ✓ {r.pairName} (+{r.pointsAwarded})
                  </span>
                ))}
              </div>
            )}

            {rt.status === 'REVEALED' && q?.funFact && (
              <div className="arcade-panel-gold px-3.5 py-2 text-xs font-bold text-[#ffd166] sm:text-sm">✨ {q.funFact}</div>
            )}
          </div>
          <div className="arcade-panel flex w-full flex-col p-2.5 xl:sticky xl:top-2 xl:max-h-[calc(100dvh-110px)] xl:w-[290px] xl:shrink-0 2xl:w-[310px]">
            <div className="krillion-divider mb-2 shrink-0">BẢNG XẾP HẠNG</div>
            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
              <LeaderboardList pairs={state.pairs} players={state.players} compact playSfx={soundOn} />
            </div>
          </div>
        </div>
      );
    }

    // R2: OLYMPIA VƯỢT CHƯỚNG NGẠI VẬT
    if (state.round === 'OBSTACLE' && state.obstacle) {
      return (
        <div className="flex flex-col gap-3 xl:flex-row xl:items-start">
          <div className="min-w-0 flex-1">
            <OlympiaObstacleBoard state={state} />
          </div>
          <div className="arcade-panel flex w-full flex-col p-2.5 xl:sticky xl:top-2 xl:max-h-[calc(100dvh-110px)] xl:w-[290px] xl:shrink-0 2xl:w-[310px]">
            <div className="krillion-divider mb-2 shrink-0">BẢNG XẾP HẠNG</div>
            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
              <LeaderboardList pairs={state.pairs} players={state.players} compact playSfx={soundOn} />
            </div>
          </div>
        </div>
      );
    }

    // R3: BIG 14x8 (112 TILES!) TERRITORY WAR FOR ~30 PLAYERS
    if (state.round === 'TERRITORY') {
      const rt = state.territory.runtime;
      let cov = 0; let moon = 0;
      for (const t of rt.grid) { if (t.ownerFaction === 'covenant') cov++; else if (t.ownerFaction === 'moonlight') moon++; }
      const total = Math.max(1, rt.grid.length);
      return (
        <div className="flex flex-col gap-3 xl:flex-row xl:items-start">
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="arcade-panel space-y-1.5 p-2.5">
              <div className="grid items-center gap-2 md:grid-cols-12">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase text-[#ff2e74] sm:text-sm md:col-span-4">
                  <E7Icon id="bm" size={20} />
                  <span>COVENANT: {cov}/{total} ({Math.round((cov / total) * 100)}%)</span>
                </div>
                <div className="md:col-span-4">
                  <CountdownHUD
                    endsAt={rt.phase === 'BLITZ' ? rt.endsAt : null}
                    startedAt={rt.startedAt}
                    durationSec={state.territory.blitzDurationSec}
                    serverTime={state.serverTime}
                    label={`BLITZ ${state.territory.cols}×${state.territory.rows} (${total} Ô)`}
                    idleLabel={rt.phase === 'IDLE' ? `${state.territory.blitzDurationSec}S SẴN SÀNG` : 'ĐÃ KẾT THÚC'}
                    size="compact"
                  />
                </div>
                <div className="flex items-center justify-end gap-2 text-xs font-extrabold uppercase text-[#00e5ff] sm:text-sm md:col-span-4">
                  <span>MOONLIGHT: {moon}/{total} ({Math.round((moon / total) * 100)}%)</span>
                  <E7Icon id="galaxy" size={20} />
                </div>
              </div>
              <div className="flex h-3.5 w-full overflow-hidden border-2 border-[#223863] bg-[#040710]">
                <div className="h-full bg-gradient-to-r from-[#ff2e74] to-[#ff6b9d] transition-all duration-300" style={{ width: `${(cov / total) * 100}%` }} />
                <div className="ml-auto h-full bg-gradient-to-l from-[#00e5ff] to-[#38bdf8] transition-all duration-300" style={{ width: `${(moon / total) * 100}%` }} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold uppercase text-slate-300">
                <span>Mỗi ô: <strong className="text-[#ffd166]">+25 <SSIcon size={12} /></strong> • Giáp đất địch: <strong className="text-[#ff8fb4]">TÔ ĐÈ CƯỚP THẲNG!</strong></span>
                <span className="border border-[#ffd166]/60 bg-[#1a1306] px-2 py-0.5 text-[#ffd166]">
                  🏆 THƯỞNG CHIẾN THẮNG TOÀN PHE: +{state.territory.winningFactionBonus} <SSIcon size={12} /> / ĐỘI
                </span>
              </div>
            </div>

            {rt.phase === 'FINISHED' && rt.summary && (
              <div className="arcade-panel-gold p-2.5 text-center font-display text-lg font-extrabold text-[#ffd166] sm:text-xl">
                🏆 {rt.summary.winningFaction === 'TIE'
                  ? `HÒA ${rt.summary.covenantScore} - ${rt.summary.moonlightScore}`
                  : (
                    <>
                      {FACTION_INFO[rt.summary.winningFaction].name.toUpperCase()} CHIẾN THẮNG ({rt.summary.covenantScore} - {rt.summary.moonlightScore}) — TOÀN PHE +{state.territory.winningFactionBonus} <SSIcon size={18} /> / ĐỘI!
                    </>
                  )}
              </div>
            )}

            <LiveArena state={state} heightClass="h-[clamp(380px,62vh,640px)]" showTerritoryGrid />

            {rt.feed.length > 0 && (
              <div className="arcade-panel flex flex-wrap gap-1.5 px-2.5 py-1.5 text-[11px] font-bold">
                {rt.feed.slice(0, 6).map((ev) => (
                  <span key={ev.id} className="inline-flex items-center gap-1.5 border border-[#223863] bg-[#040710] px-2 py-0.5">
                    <E7Icon id={ev.faction === 'covenant' ? 'bm' : 'galaxy'} size={13} />
                    <span className={ev.faction === 'covenant' ? 'text-[#ff2e74]' : 'text-[#00e5ff]'}>{ev.playerName}</span>
                    <span className="text-slate-300">{ev.stolen ? 'cướp' : 'tô'} +{ev.tilesPainted}</span>
                    {ev.streak >= 3 && <span className="text-[#ffd166]">🔥x{ev.streak}</span>}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="arcade-panel flex w-full flex-col p-2.5 xl:sticky xl:top-2 xl:max-h-[calc(100dvh-110px)] xl:w-[290px] xl:shrink-0 2xl:w-[310px]">
            <div className="krillion-divider mb-2 shrink-0">BẢNG XẾP HẠNG</div>
            <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
              <LeaderboardList pairs={state.pairs} players={state.players} compact playSfx={soundOn} />
            </div>
          </div>
        </div>
      );
    }

    // R4: VIDEO RUSH (Big 16:9 Olympia Slow Reveal + Hero Countdown!)
    if (state.round === 'VIDEO_RUSH' && state.videoRush.item) {
      const item = state.videoRush.item;
      const rt = state.videoRush.runtime;
      return (
        <div className="flex flex-col gap-3 xl:flex-row xl:items-start">
          <div className="arcade-panel-gold min-w-0 flex-1 space-y-2.5 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold uppercase">
              <span className="font-display text-base text-[#ffd166] sm:text-lg">{item.title}</span>
              <span className="border border-[#00e5ff] bg-[#040710] px-2.5 py-0.5 text-[#00e5ff]">
                {rt.submittedPairIds.length}/{state.pairs.length} CẶP ĐÃ NỘP
              </span>
            </div>
            <CountdownHUD
              endsAt={rt.status === 'PLAYING' ? rt.endsAt : null}
              startedAt={rt.startedAt}
              durationSec={item.durationSec}
              serverTime={state.serverTime}
              label="VÒNG 4 • TĂNG TỐC"
              idleLabel={rt.status === 'IDLE' ? 'CHỌN CÂU ĐỂ BẮT ĐẦU' : rt.status === 'LOCKED' ? 'ĐÃ HẾT GIỜ!' : undefined}
              size="compact"
            />
            <VideoRushStage item={item} status={rt.status} startedAt={rt.startedAt} serverTime={state.serverTime} state={state} />
          </div>
          <div className="arcade-panel flex w-full flex-col p-2.5 xl:sticky xl:top-2 xl:max-h-[calc(100dvh-110px)] xl:w-[290px] xl:shrink-0 2xl:w-[310px]">
            <div className="krillion-divider mb-2 shrink-0">{rt.status === 'REVEALED' ? 'BXH TỐC ĐỘ' : 'TOP'}</div>
            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
              {rt.status === 'REVEALED' ? (
                <div className="space-y-1.5">
                  {rt.rankedResults.map((s) => {
                    const pr = state.pairs.find((p) => p.id === s.pairId);
                    return (
                      <div key={s.pairId} className={`flex items-center justify-between gap-2 border-2 px-2.5 py-2 text-xs ${s.verdict === 'CORRECT' ? 'border-[#10e58f] bg-[#10e58f]/15' : 'border-[#ff2e74]/40 opacity-65'}`}>
                        <div className="flex min-w-0 items-center gap-2">
                          {pr && <HeroAvatar id={pr.avatar} size={30} borderColor={pr.color} />}
                          <div className="min-w-0">
                            <div className="truncate font-bold text-white">{s.speedRank ? `#${s.speedRank} ` : ''}{pr?.name}</div>
                            <div className="truncate text-[10px] text-slate-300">"{s.text}" • {(s.elapsedMs / 1000).toFixed(2)}s</div>
                          </div>
                        </div>
                        <div className="shrink-0 font-pixel text-xs text-[#ffd166]">{s.verdict === 'CORRECT' ? `+${s.pointsAwarded}` : '0'}</div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <LeaderboardList pairs={state.pairs} players={state.players} compact playSfx={soundOn} />
              )}
            </div>
          </div>
        </div>
      );
    }

    // R5 / R6 / R7 / R8: NEW GAMES (BOMB PASS, GREED FEAST, SURVIVAL CIRCLE, SOULBURN FINALE)
    if (
      state.round === 'BOMB_PASS' ||
      state.round === 'GREED_FEAST' ||
      state.round === 'GLASS_BRIDGE' ||
      state.round === 'SOULBURN_FINALE'
    ) {
      return (
        <div className="flex flex-col gap-3 xl:flex-row xl:items-start">
          <div className="min-w-0 flex-1">
            {state.round === 'BOMB_PASS' && <BombPassStage state={state} />}
            {state.round === 'GREED_FEAST' && <GreedFeastStage state={state} />}
            {state.round === 'GLASS_BRIDGE' && <SurvivalCircleStage state={state} />}
            {state.round === 'SOULBURN_FINALE' && <SoulburnFinaleStage state={state} />}
          </div>
          <div className="arcade-panel flex w-full flex-col p-2.5 xl:sticky xl:top-2 xl:max-h-[calc(100dvh-110px)] xl:w-[290px] xl:shrink-0 2xl:w-[310px]">
            <div className="krillion-divider mb-2 shrink-0">BẢNG ĐIỂM TRỰC TIẾP</div>
            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
              <LeaderboardList pairs={state.pairs} players={state.players} compact playSfx={soundOn} />
            </div>
          </div>
        </div>
      );
    }

    // R9: SPLIT OR STEAL — Dedicated 1v1 Champion Showdown Stage
    if (state.round === 'SPLIT_STEAL') {
      return <SplitStealStage state={state} />;
    }

    // FINISHED: Full-Stage Grand Pixel-Arcade Award Ceremony!
    if (state.round === 'FINISHED') {
      return <AwardCeremonyStage state={state} playAudio={soundOn} />;
    }

    return (
      <div className="arcade-panel mx-auto my-auto max-w-md p-6 text-center">
        <div className="font-pixel text-xs uppercase text-[#ffd166]">ĐANG TẢI NỘI DUNG VÒNG...</div>
        <p className="mt-2 text-xs text-slate-300">Chờ MC chọn câu hỏi hoặc mở lượt thi đấu.</p>
      </div>
    );
  };

  return (
    <div className={`relative flex min-h-dvh flex-col px-3 pt-4 sm:px-6 sm:pt-5 ${mcOpen && mcAuthed ? 'pb-20' : 'pb-5'}`}>
      <PixelWinterBackdrop snowEnabled={snowOn} />
      <ChristmasGarland count={24} />
      <div className="relative z-10 mx-auto mt-3 flex w-full max-w-[1600px] flex-1 flex-col">
        <header className="relative z-20 mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-2 border-[#223863] pb-2.5 pt-1.5">
          <div className="flex min-w-0 items-center gap-2">
            <E7Icon id="arky" size={22} />
            <div className="min-w-0">
              <div className="truncate font-display text-base font-extrabold uppercase leading-none text-white sm:text-lg" style={{ color: rMeta.color }}>
                {rMeta.title}
              </div>
              <div className="mt-0.5 truncate text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {state.meta.title} • {state.connectedPlayerCount} HERO • {rMeta.short}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {state.round !== 'FINISHED' && (
              <button
                type="button"
                onClick={() => setRulesOpen(true)}
                title="Mở bảng giới thiệu luật chơi vòng này"
                className="arcade-btn-hover flex items-center gap-1 border-2 border-[#00e5ff] bg-[#06182c] px-2.5 py-1 text-[10px] font-bold uppercase text-[#00e5ff] hover:bg-[#00e5ff] hover:text-[#040710]"
              >
                <BookOpen className="h-3.5 w-3.5" /> <span>LUẬT CHƠI</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setMcOpen((v) => !v)}
              title={mcAuthed ? 'Ẩn/Hiện thanh điều khiển MC trên Stage' : 'Mở khóa điều khiển MC trực tiếp trên Stage'}
              className={`arcade-btn-hover flex items-center gap-1 border-2 px-2.5 py-1 text-[10px] font-bold uppercase ${
                mcAuthed
                  ? mcOpen
                    ? 'border-[#10e58f] bg-[#10e58f] text-[#040710]'
                    : 'border-[#10e58f] bg-[#06241a] text-[#10e58f] hover:bg-[#10e58f] hover:text-[#040710]'
                  : 'border-[#ff2e74] bg-[#2a0818] text-[#ff8fb4] hover:bg-[#ff2e74] hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" /> <span>{mcAuthed ? 'MC ON' : 'MC'}</span>
            </button>
            <div className="border-2 border-[#ffd166] bg-[#040710] px-2 py-0.5 font-pixel text-[10px] text-[#ffd166]">
              #{state.roomCode}
            </div>
            <button
              onClick={() => setSnowOn((v) => !v)}
              title="Bật/Tắt Tuyết"
              className={`arcade-btn-hover border-2 p-1.5 ${
                snowOn
                  ? 'border-[#00e5ff] bg-[#06182c] text-[#00e5ff]'
                  : 'border-[#223863] bg-[#040710] text-slate-400 hover:border-[#00e5ff]/60'
              }`}
            >
              <Snowflake className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => {
                const n = !bgmOn;
                soundFX.setBgm(n);
                setBgmOn(n);
              }}
              title={bgmOn ? 'Tắt nhạc nền tự động theo vòng' : 'Bật nhạc nền tự động theo vòng'}
              className={`arcade-btn-hover flex items-center gap-1 border-2 px-2 py-1 text-[10px] font-bold uppercase ${
                bgmOn
                  ? 'border-[#10e58f] bg-[#06241a] text-[#10e58f]'
                  : 'border-[#223863] bg-[#040710] text-slate-300 hover:border-[#10e58f]/60'
              }`}
            >
              <Music className="h-3.5 w-3.5" /> <span className="hidden sm:inline">{bgmOn ? 'BGM ON' : 'BGM'}</span>
            </button>
            <div ref={mixerRef} className="relative">
              <button
                type="button"
                onClick={() => setShowMixer((v) => !v)}
                title="Chỉnh âm lượng SFX / BGM cho livestream"
                className={`arcade-btn-hover flex items-center gap-1 border-2 px-2 py-1 text-[10px] font-bold uppercase ${
                  showMixer
                    ? 'border-[#00e5ff] bg-[#00e5ff] text-[#040710]'
                    : 'border-[#223863] bg-[#040710] text-slate-300 hover:border-[#00e5ff]/60'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
              </button>
              {showMixer && (
                <div className="arcade-panel-cyan !bg-[#071224] absolute right-0 top-full z-50 mt-2 w-60 space-y-2.5 p-3">
                  <div className="krillion-divider text-[#00e5ff]">MIXER STREAM</div>
                  <label className="block space-y-2 border border-[#223863] bg-[#040710] p-2.5 text-[10px] font-bold uppercase text-[#ffd166]">
                    <div className="flex items-center justify-between">
                      <span className="font-pixel text-[10px]">SFX</span>
                      <span className="border border-[#ffd166]/40 bg-[#241b06] px-1.5 py-0.5 font-pixel text-[9px] text-[#ffd166]">
                        {sfxVol}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={sfxVol}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setSfxVol(v);
                        soundFX.setSfxVolume(v / 100);
                      }}
                      style={{ '--slider-color': '#ffd166', '--slider-pct': `${sfxVol}%` } as React.CSSProperties}
                      className="arcade-slider"
                    />
                  </label>
                  <label className="block space-y-2 border border-[#223863] bg-[#040710] p-2.5 text-[10px] font-bold uppercase text-[#10e58f]">
                    <div className="flex items-center justify-between">
                      <span className="font-pixel text-[10px]">BGM</span>
                      <span className="border border-[#10e58f]/40 bg-[#06241a] px-1.5 py-0.5 font-pixel text-[9px] text-[#10e58f]">
                        {bgmVol}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={bgmVol}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setBgmVol(v);
                        soundFX.setBgmVolume(v / 100);
                      }}
                      style={{ '--slider-color': '#10e58f', '--slider-pct': `${bgmVol}%` } as React.CSSProperties}
                      className="arcade-slider"
                    />
                  </label>
                </div>
              )}
            </div>
            <button
              onClick={() => {
                const n = !soundOn;
                soundFX.setEnabled(n);
                setSoundOn(n);
                if (n) setAudioUnlocked(true);
              }}
              className={`arcade-btn-hover flex items-center gap-1 border-2 px-2 py-1 text-[10px] font-bold ${
                soundOn
                  ? audioUnlocked
                    ? 'border-[#ffd166] bg-[#241b06] text-[#ffd166]'
                    : 'animate-pulse border-[#00e5ff] bg-[#06182c] text-[#00e5ff]'
                  : 'border-[#223863] bg-[#040710] text-slate-400 hover:border-[#ffd166]/60'
              }`}
            >
              {soundOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{soundOn ? (audioUnlocked ? 'SFX' : 'BẬT SFX') : 'OFF'}</span>
            </button>
          </div>
        </header>
        <main className="relative z-10 flex min-h-0 flex-1 flex-col">
          <div key={state.round} className="flex min-h-0 flex-1 flex-col">
            {renderMain()}
          </div>
        </main>
      </div>
      <UrgentCountdownOverlay remainingSec={countdown} active={Boolean(activeEndsAt && countdown > 0 && countdown <= 5)} />
      <ExplosionBanner toast={state.recentToast} />
      <AnimatePresence>
        {visibleToast && (
          <motion.div
            key={visibleToast.id}
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            className={`fixed bottom-4 left-1/2 z-40 -translate-x-1/2 px-5 py-2 text-center ${
              visibleToast.kind === 'dual'
                ? 'arcade-panel-gold'
                : visibleToast.kind === 'er' || visibleToast.kind === 'danger'
                ? 'arcade-panel-pink'
                : visibleToast.kind === 'warning'
                ? 'arcade-panel-gold'
                : visibleToast.kind === 'success'
                ? 'arcade-panel border-[#10e58f] shadow-[0_4px_0_#040710]'
                : 'arcade-panel-cyan'
            }`}
          >
            <div
              className={`font-pixel text-[11px] uppercase ${
                visibleToast.kind === 'dual' || visibleToast.kind === 'warning'
                  ? 'text-[#ffd166]'
                  : visibleToast.kind === 'er' || visibleToast.kind === 'danger'
                  ? 'text-[#ff8fb4]'
                  : visibleToast.kind === 'success'
                  ? 'text-[#10e58f]'
                  : 'text-[#00e5ff]'
              }`}
            >
              <SkystoneText text={visibleToast.title} iconSize={13} />
            </div>
            {visibleToast.message && (
              <div className="text-xs font-bold text-white">
                <SkystoneText text={visibleToast.message} iconSize={13} />
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <SummonModal
        summon={activeSummon}
        playAudio={soundOn}
        candidates={state.players
          .filter((p) => !p.isBot)
          .map((p) => ({ id: p.id, name: p.name, avatar: p.avatar }))}
        onDismiss={() => setActiveSummon(null)}
      />
      <RoundCutscene
        open={showCutscene}
        round={state.round}
        pairCount={state.pairs.length}
        playerCount={state.connectedPlayerCount}
        eventTitle={state.meta.title}
        playAudio={soundOn}
        onComplete={handleCutsceneDone}
        onOpenRules={handleCutsceneDone}
        onSkipAll={handleCutsceneSkipAll}
      />
      {state.round !== 'FINISHED' && (
        <RoundRulesModal open={rulesOpen} round={state.round} onClose={() => setRulesOpen(false)} />
      )}
      <RoundVictoryOverlay
        summary={roundVictorySummary && dismissedVictoryKey !== roundVictorySummary.key ? roundVictorySummary : null}
        state={state}
        playAudio={soundOn}
        onClose={() => setDismissedVictoryKey(roundVictorySummary?.key ?? null)}
      />
      {roundVictorySummary && dismissedVictoryKey === roundVictorySummary.key && (
        <button
          type="button"
          onClick={() => setDismissedVictoryKey(null)}
          className="kahoot-btn kahoot-yellow fixed bottom-4 right-4 z-40 px-4 py-2 text-xs uppercase shadow-[0_4px_0_#040710]"
        >
          🏆 XEM TỔNG KẾT &amp; BXH
        </button>
      )}
      <StageControlBar
        state={state}
        open={mcOpen}
        onOpenChange={setMcOpen}
        onAuthedChange={setMcAuthed}
      />
    </div>
  );
}
