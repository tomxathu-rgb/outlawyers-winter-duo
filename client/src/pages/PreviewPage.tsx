import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Bot, ChevronDown, ChevronRight, Eye, Gamepad2, ListChecks, Monitor, Play, RotateCcw, Search, Square, User, Users, X } from 'lucide-react';
import { ROUND_INFO, ROUND_ORDER_LIST, type ClientGameState, type RoundType } from '../../../shared/types';
import { emitWithAck, getSocket } from '../lib/socket';
import { soundFX } from '../lib/sound';
import { E7Icon } from '../components/E7Assets';
import { RoundRulesModal } from '../components/RoundRulesModal';
import { ArcadeAudioPlayer } from '../components/SoulburnMediaBox';

type PovLayout = 'STAGE_ONLY' | 'STAGE_SOLO' | 'DUAL_PLAYER' | 'STAGE_DUAL';

interface R8PreviewQuestion {
  id: string;
  tier: 200 | 400 | 600;
  category: string;
  prompt: string;
  answer: string;
  acceptedAnswers: string[];
  hint: string;
  hostNote: string;
  mediaType: string;
  mediaUrl?: string;
  timeLimitSec: number;
  needsHostReview: boolean;
  used: boolean;
}

const PIN_KEY = 'orbis_host_pin_v1';

const ROUND_BTNS = ROUND_ORDER_LIST.map((id) => ({ id, label: ROUND_INFO[id].short, title: ROUND_INFO[id].title }));

export function PreviewPage() {
  const [pin, setPin] = useState(sessionStorage.getItem(PIN_KEY) || '');
  const [authed, setAuthed] = useState(false);
  const [pinErr, setPinErr] = useState('');
  const [state, setState] = useState<ClientGameState | null>(null);
  const [pov, setPov] = useState<PovLayout>('STAGE_SOLO');
  const [iframeKey, setIframeKey] = useState(0);
  const [statusMsg, setStatusMsg] = useState('Sẵn sàng chiếu trực tiếp!');
  const [showRoundMenu, setShowRoundMenu] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [r8PreviewOpen, setR8PreviewOpen] = useState(false);
  const [r8Questions, setR8Questions] = useState<R8PreviewQuestion[]>([]);
  const [r8Loading, setR8Loading] = useState(false);
  const [r8TierFilter, setR8TierFilter] = useState<'ALL' | 200 | 400 | 600>('ALL');
  const [r8Search, setR8Search] = useState('');
  const roundMenuRef = useRef<HTMLDivElement | null>(null);

  const openR8Preview = async () => {
    setR8PreviewOpen(true);
    setR8Loading(true);
    try {
      const hostPin = pin || sessionStorage.getItem(PIN_KEY) || '';
      const res = await fetch(`/api/round8/questions?t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'x-host-pin': hostPin },
      });
      const data = await res.json();
      if (data?.ok && Array.isArray(data.questions)) {
        setR8Questions(data.questions);
      } else {
        setStatusMsg(data?.error || 'Không có quyền xem kho câu Về Đích!');
      }
    } catch {
      setStatusMsg('Không tải được kho câu Về Đích!');
    } finally {
      setR8Loading(false);
    }
  };

  // Ensure parent Preview shell never plays leftover BGM/SFX on top of Stage/Player iframes
  useEffect(() => {
    soundFX.setBgm(false);
    soundFX.setEnabled(false);
  }, []);

  useEffect(() => {
    if (!showRoundMenu) return;
    const onDocClick = (e: MouseEvent) => {
      if (roundMenuRef.current && !roundMenuRef.current.contains(e.target as Node)) {
        setShowRoundMenu(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [showRoundMenu]);

  const authenticateHost = async (overridePin?: string): Promise<boolean> => {
    const candidate = (overridePin ?? sessionStorage.getItem(PIN_KEY) ?? '').trim();
    if (!candidate) return false;
    const res = await emitWithAck('host:auth', { pin: candidate });
    if (res.ok) {
      sessionStorage.setItem(PIN_KEY, candidate);
      setAuthed(true);
      setPinErr('');
      return true;
    }
    return false;
  };

  useEffect(() => {
    const socket = getSocket();
    const onState = (s: ClientGameState) => setState(s);
    const doAuth = async () => {
      const saved = sessionStorage.getItem(PIN_KEY);
      if (!saved) return;
      const ok = await authenticateHost(saved);
      if (!ok) {
        sessionStorage.removeItem(PIN_KEY);
        setAuthed(false);
      }
    };
    socket.on('state:update', onState);
    socket.on('connect', doAuth);
    void doAuth();
    return () => {
      socket.off('state:update', onState);
      socket.off('connect', doAuth);
    };
  }, []);

  const act = async (event: string, payload?: unknown, msg?: string) => {
    let res = await emitWithAck(event, payload);
    if (!res.ok && res.error === 'No host auth.') {
      const authed = await authenticateHost();
      if (authed) {
        res = await emitWithAck(event, payload);
      }
    }
    if (!res.ok) setStatusMsg(`Lỗi: ${res.error || event}`);
    else if (msg) setStatusMsg(msg);
  };

  const curRoundIdx = state ? ROUND_ORDER_LIST.indexOf(state.round) : -1;
  const nextRoundId: RoundType | null =
    curRoundIdx >= 0 && curRoundIdx + 1 < ROUND_ORDER_LIST.length ? ROUND_ORDER_LIST[curRoundIdx + 1] : null;

  const renderQuick = () => {
    if (!state) return null;
    if (state.round === 'LOBBY') return (
      <>
        <button onClick={() => act('host:botSeed', { count: 6 }, 'Đã tạo 6 cặp Bot!')} className="kahoot-btn kahoot-cyan px-2.5 py-1 text-[10px] uppercase">+6 CẶP</button>
        <button onClick={() => act('host:botSeed', { count: 15 }, 'Đã tạo đủ 15 cặp Bot (30 Hero)!')} className="kahoot-btn kahoot-yellow px-2.5 py-1 text-[10px] uppercase">+15 CẶP (30 HERO)</button>
        <button onClick={() => act('host:assignFactions', { mode: 'snake' }, 'Đã chia 2 phe!')} className="border border-[#00e5ff] px-2 py-1 text-[10px] font-bold text-[#00e5ff]">CHIA 2 PHE</button>
      </>
    );
    if (state.round === 'QUIZ') {
      const isLastQ = state.quiz.runtime.questionIndex + 1 >= state.contentCounts.quiz;
      return (
        <>
          <button
            disabled={state.quiz.runtime.status === 'OPEN'}
            onClick={() => act('host:quizOpen', undefined, 'Mở R1: Đếm ngược & chạy vào ô A/B/C/D!')}
            className="kahoot-btn kahoot-yellow px-2.5 py-1 text-[10px] uppercase disabled:opacity-45"
          >
            {state.quiz.runtime.status === 'OPEN' ? '⏳ ĐANG CHẠY...' : 'MỞ CÂU'}
          </button>
          {!isLastQ ? (
            <button
              disabled={state.quiz.runtime.status === 'OPEN'}
              onClick={() => act('host:quizSelect', { index: state.quiz.runtime.questionIndex + 1 }, `Sang câu #${state.quiz.runtime.questionIndex + 2}!`)}
              className="kahoot-btn kahoot-green px-2.5 py-1 text-[10px] uppercase disabled:opacity-45"
            >
              CÂU TIẾP (#{state.quiz.runtime.questionIndex + 2}/{state.contentCounts.quiz}) »
            </button>
          ) : (
            <button
              disabled={state.quiz.runtime.status === 'OPEN'}
              onClick={() => act('host:setRound', { round: 'OBSTACLE' }, 'Chuyển sang Vòng 2: Ô Chữ!')}
              className="kahoot-btn kahoot-cyan px-3 py-1 text-[10px] uppercase disabled:opacity-45"
            >
              QUA VÒNG 2 (Ô CHỮ) →
            </button>
          )}
        </>
      );
    }
    if (state.round === 'OBSTACLE') {
      const nextRow = state.obstacle?.rows.findIndex((r) => r.status === 'HIDDEN');
      const isRowOpen = state.obstacle?.activeRowIndex !== null && state.obstacle?.rows[state.obstacle.activeRowIndex]?.status === 'OPEN';
      return (
        <>
          {nextRow !== undefined && nextRow >= 0 && (
            <button
              disabled={Boolean(isRowOpen)}
              onClick={() => act('host:obstacleOpenRow', { rowIndex: nextRow }, `Mở hàng ngang #${nextRow + 1}!`)}
              className="kahoot-btn kahoot-yellow px-2.5 py-1 text-[10px] uppercase disabled:opacity-45"
            >
              {isRowOpen ? '⏳ ĐANG CHẠY...' : `MỞ HÀNG #${nextRow + 1}`}
            </button>
          )}
          <button onClick={() => act('host:obstacleSelect', { index: ((state.obstacle?.puzzleIndex ?? 0) + 1) % state.contentCounts.obstacles }, 'Đổi bộ CNV tiếp!')} className="border border-[#223863] px-2 py-1 text-[10px] font-bold">BỘ TIẾP »</button>
        </>
      );
    }
    if (state.round === 'TERRITORY') {
      const durationSec = state.territory.blitzDurationSec;
      const totalTiles = state.territory.cols * state.territory.rows;
      const running = state.territory.runtime.phase === 'BLITZ';
      return (
        <button
          disabled={running}
          onClick={() => act('host:territoryStart', undefined, `BẮT ĐẦU ${durationSec}S CHIẾM LÃNH THỔ ${totalTiles} Ô!`)}
          className="kahoot-btn kahoot-green px-2.5 py-1 text-[10px] uppercase disabled:opacity-45"
        >
          {running ? '⏳ ĐANG CHIẾM LÃNH THỔ...' : `BẮT ĐẦU ${durationSec}S`}
        </button>
      );
    }
    if (state.round === 'VIDEO_RUSH') {
      const isPlaying = state.videoRush.runtime.status === 'PLAYING';
      const isLast = state.videoRush.runtime.itemIndex + 1 >= state.contentCounts.videoRush;
      return (
        <>
          <button
            disabled={isPlaying}
            onClick={() => act('host:videoStart', undefined, 'Đang phát Splash/Video lộ dần!')}
            className="kahoot-btn kahoot-yellow px-2.5 py-1 text-[10px] uppercase disabled:opacity-45"
          >
            {isPlaying ? '⏳ ĐANG PHÁT...' : 'PHÁT'}
          </button>
          {!isLast ? (
            <button
              disabled={isPlaying}
              onClick={() => act('host:videoSelect', { index: state.videoRush.runtime.itemIndex + 1 }, 'Clip tiếp!')}
              className="kahoot-btn kahoot-green px-2.5 py-1 text-[10px] uppercase disabled:opacity-45"
            >
              CLIP TIẾP »
            </button>
          ) : (
            <button
              disabled={isPlaying}
              onClick={() => act('host:setRound', { round: 'BOMB_PASS' }, 'Chuyển sang Vòng 5: Bom Quà!')}
              className="kahoot-btn kahoot-cyan px-3 py-1 text-[10px] uppercase disabled:opacity-45"
            >
              QUA VÒNG 5 (BOM QUÀ) →
            </button>
          )}
        </>
      );
    }
    if (state.round === 'BOMB_PASS') {
      const bp = state.bombPass.runtime;
      const isRunning = bp.phase === 'ACTIVE';
      const curWave = bp.currentWave ?? 0;
      const totalWaves = bp.totalWaves ?? 5;
      const allDone = bp.phase === 'EXPLODED' && curWave >= totalWaves;
      return (
        <>
          <button
            disabled={isRunning}
            onClick={() => act('host:bombStart', undefined, `💣 Đã thả Bom Quà Đợt ${allDone ? 1 : curWave + 1}/${totalWaves}!`)}
            className="kahoot-btn kahoot-red px-2.5 py-1 text-[10px] uppercase disabled:opacity-45"
          >
            {isRunning
              ? `⏳ ĐỢT ${curWave}/${totalWaves} ĐANG CHẠY...`
              : allDone
              ? '💣 CHƠI LẠI TỪ ĐỢT 1'
              : `💣 THẢ BOM ĐỢT ${curWave + 1}/${totalWaves}`}
          </button>
          {allDone && (
            <button
              onClick={() => act('host:setRound', { round: 'GREED_FEAST' }, 'Chuyển sang Vòng 6: Bàn Tiệc!')}
              className="kahoot-btn kahoot-cyan px-3 py-1 text-[10px] uppercase"
            >
              QUA VÒNG 6 (BÀN TIỆC) →
            </button>
          )}
        </>
      );
    }
    if (state.round === 'GREED_FEAST') {
      const rt = state.greedFeast.runtime;
      const running = rt.phase === 'DISCUSS' || rt.phase === 'LOCK';
      return (
        <>
          <button
            disabled={running}
            onClick={() => act('host:greedStart', undefined, '🍗 Mở Hiệp 1/4 Bàn Tiệc!')}
            className="kahoot-btn kahoot-yellow px-2.5 py-1 text-[10px] uppercase disabled:opacity-45"
          >
            {running ? '⏳ ĐANG CHẠY HIỆP...' : '🍗 BẮT ĐẦU 4 HIỆP'}
          </button>
          {rt.phase === 'REVEAL' && (
            <button onClick={() => act('host:greedNext', undefined, 'Hiệp tiếp theo!')} className="kahoot-btn kahoot-green px-2.5 py-1 text-[10px] uppercase">
              HIỆP TIẾP »
            </button>
          )}
        </>
      );
    }
    if (state.round === 'GLASS_BRIDGE') {
      const sc = state.survivalCircle;
      const rt = sc.runtime;
      return (
        <>
          {state.pairs.length === 0 && (
            <button
              onClick={() => act('host:botSeed', { count: 6 }, 'Đã tạo 6 cặp Bot để test Vòng Tròn Sinh Tồn!')}
              className="kahoot-btn kahoot-cyan px-2.5 py-1 text-[10px] uppercase"
            >
              +6 CẶP TEST
            </button>
          )}
          <select
            value={rt.topicIndex}
            onChange={(e) =>
              act('host:survivalSelectTopic', { topicIndex: Number(e.target.value) }, `Chọn Chủ đề #${Number(e.target.value) + 1}`)
            }
            className="max-w-[200px] border-2 border-[#223863] bg-[#040710] px-2 py-1 text-[10px] font-bold text-white outline-none focus:border-[#00e5ff]"
          >
            {sc.topics.map((t, idx) => (
              <option key={t.id} value={idx}>
                #{t.index} {t.title}
              </option>
            ))}
          </select>
          <button
            onClick={() => act('host:survivalStartPause')}
            className={`kahoot-btn px-3 py-1 text-[10px] uppercase ${
              rt.phase === 'RUNNING' ? 'kahoot-yellow' : 'kahoot-green'
            }`}
          >
            {rt.phase === 'RUNNING'
              ? '⏸ TẠM DỪNG'
              : rt.phase === 'PAUSED'
              ? '▶ TIẾP TỤC'
              : '▶ BẮT ĐẦU VÒNG'}
          </button>
          <button
            onClick={() => act('host:survivalNextTopic', undefined, 'Đã sang chủ đề tiếp theo!')}
            className="kahoot-btn kahoot-blue px-2.5 py-1 text-[10px] uppercase"
          >
            CHỦ ĐỀ TIẾP →
          </button>
          <button
            onClick={() => act('host:survivalReset', undefined, 'Đã reset chủ đề!')}
            className="kahoot-btn kahoot-red px-2.5 py-1 text-[10px] uppercase"
          >
            ↺ RESET
          </button>
          {(rt.phase === 'RUNNING' || rt.phase === 'PAUSED') && (
            <button
              onClick={() => act('host:survivalOverride', {}, 'Host duyệt tay!')}
              className="kahoot-btn kahoot-cyan px-2.5 py-1 text-[10px] uppercase"
            >
              + DUYỆT TAY
            </button>
          )}
        </>
      );
    }
    if (state.round === 'SOULBURN_FINALE') {
      const sb = state.soulburnFinale.runtime;
      const firstPair = state.pairs[0];
      const humanPair = state.pairs.find((p) => !p.isBot) ?? firstPair;
      const canInvite = !sb.activePairId || sb.phase === 'IDLE' || sb.phase === 'TURN_DONE';
      const canRevealAns = sb.phase === 'QUESTION_OPEN' || sb.phase === 'LOCKED' || sb.phase === 'STEAL' || sb.phase === 'JUDGED';
      return (
        <>
          {state.pairs.length === 0 && (
            <button onClick={() => act('host:botSeed', { count: 6 }, 'Đã tạo 6 cặp Bot để test Vòng 8!')} className="kahoot-btn kahoot-cyan px-2.5 py-1 text-[10px] uppercase">+6 CẶP TEST</button>
          )}
          {humanPair && canInvite && (
            <button onClick={() => act('host:soulburnSelectPair', { pairId: humanPair.id }, `Mời ${humanPair.name} lên sàn test!`)} className="kahoot-btn kahoot-yellow px-2.5 py-1 text-[10px] uppercase">MỜI ĐỘI TÔI</button>
          )}
          {firstPair && firstPair.id !== humanPair?.id && canInvite && (
            <button onClick={() => act('host:soulburnSelectPair', { pairId: firstPair.id }, `Mời ${firstPair.name} lên sàn!`)} className="kahoot-btn kahoot-cyan px-2.5 py-1 text-[10px] uppercase">MỜI ĐỘI #1</button>
          )}
          {sb.phase === 'PACK_SELECT' && (
            <button onClick={() => act('host:soulburnSetPack', { pack: sb.pack, confirm: true }, `Đã chốt gói ${sb.pack.join('-')} SS!`)} className="kahoot-btn kahoot-green px-2.5 py-1 text-[10px] uppercase">CHỐT GÓI ({sb.pack.join('-')})</button>
          )}
          {sb.phase === 'READY' && (
            <>
              {!sb.soulburnUsed && <button onClick={() => act('host:soulburnToggleArm', { armed: !sb.soulburnArmed })} className="kahoot-btn kahoot-cyan px-2.5 py-1 text-[10px] uppercase">🔥 SOULBURN</button>}
              <button onClick={() => act('host:soulburnOpen', undefined, 'Mở câu hỏi Về Đích!')} className="kahoot-btn kahoot-yellow px-2.5 py-1 text-[10px] uppercase">MỞ CÂU</button>
            </>
          )}
          {canRevealAns && !sb.answerRevealed && (
            <button
              onClick={() => act('host:soulburnRevealAnswer', undefined, '👁️ Đã mở đáp án lên sân khấu!')}
              className="flex items-center gap-1 border-2 border-[#ffd166] bg-[#1a1306] px-2.5 py-1 text-[10px] font-bold uppercase text-[#ffd166] hover:bg-[#ffd166] hover:text-[#040710]"
            >
              <Eye className="h-3 w-3" /> MỞ ĐÁP ÁN
            </button>
          )}
          {(sb.phase === 'QUESTION_OPEN' || sb.phase === 'LOCKED') && (
            <>
              <button onClick={() => act('host:soulburnJudge', { correct: true }, 'Chấm ĐÚNG!')} className="kahoot-btn kahoot-green px-2.5 py-1 text-[10px] uppercase">✅ ĐÚNG</button>
              <button onClick={() => act('host:soulburnJudge', { correct: false }, 'Chấm SAI!')} className="kahoot-btn kahoot-red px-2.5 py-1 text-[10px] uppercase">❌ SAI</button>
              <button onClick={() => act('host:soulburnSkip', undefined, 'Bỏ qua câu này!')} className="border border-[#ffd166] bg-[#1a1406] px-2 py-1 text-[10px] font-bold uppercase text-[#ffd166]">⏭ BỎ QUA</button>
            </>
          )}
          {sb.phase === 'STEAL' && (
            <>
              {sb.stealBuzzPairId && (
                <>
                  <button onClick={() => act('host:soulburnStealJudge', { correct: true }, 'Chấm CƯỚP ĐÚNG!')} className="kahoot-btn kahoot-green px-2.5 py-1 text-[10px] uppercase">✅ CƯỚP ĐÚNG</button>
                  <button onClick={() => act('host:soulburnStealJudge', { correct: false }, 'Chấm CƯỚP SAI!')} className="kahoot-btn kahoot-red px-2.5 py-1 text-[10px] uppercase">❌ CƯỚP SAI</button>
                </>
              )}
              <button onClick={() => act('host:soulburnCloseSteal', undefined, 'Đã đóng pha cướp điểm!')} className="border border-[#ffd166] bg-[#1a1406] px-2 py-1 text-[10px] font-bold uppercase text-[#ffd166]">ĐÓNG CƯỚP</button>
            </>
          )}
          {sb.phase === 'JUDGED' && (
            <button onClick={() => act('host:soulburnNext', undefined, 'Câu tiếp theo!')} className="kahoot-btn kahoot-cyan px-2.5 py-1 text-[10px] uppercase">TIẾP »</button>
          )}
          {sb.activePairId && (
            <button onClick={() => act('host:soulburnReset', undefined, 'Đã reset vòng Về Đích!')} className="border border-[#223863] bg-[#040710] px-2 py-1 text-[10px] font-bold uppercase text-slate-300">RESET R8</button>
          )}
        </>
      );
    }
    if (state.round === 'SPLIT_STEAL') {
      const humanPair = state.pairs.find((p) => !p.isBot) ?? state.pairs[0];
      return (
        <>
          {humanPair && state.splitSteal.runtime.championPairId !== humanPair.id && (
            <button onClick={() => act('host:splitStealChampion', { pairId: humanPair.id }, `Đã chọn ${humanPair.name} làm Vô Địch để test!`)} className="kahoot-btn kahoot-green px-2.5 py-1 text-[10px] uppercase">👑 CHỌN ĐỘI TÔI</button>
          )}
          <button onClick={() => act('host:splitStealStart', undefined, 'Mở 60s tranh luận!')} className="kahoot-btn kahoot-yellow px-2.5 py-1 text-[10px] uppercase">1. MỞ 60S</button>
          <button onClick={() => act('host:splitStealOpenChoice', undefined, 'Mở chốt bí mật!')} className="kahoot-btn kahoot-cyan px-2.5 py-1 text-[10px] uppercase">2. MỞ CHỐT</button>
          <button disabled={!state.splitSteal.runtime.lockedSlots.A || !state.splitSteal.runtime.lockedSlots.B} onClick={() => act('host:splitStealReveal', undefined, 'ĐÃ MỞ HỘP!')} className="kahoot-btn kahoot-red px-2.5 py-1 text-[10px] uppercase disabled:opacity-40">3. MỞ HỘP</button>
          <button onClick={() => act('host:splitStealReset', undefined, 'Đã reset!')} className="border border-[#223863] bg-[#040710] px-2 py-1 text-[10px] font-bold uppercase text-slate-300">RESET</button>
        </>
      );
    }
    return null;
  };

  if (!authed) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#050a14] p-4">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await authenticateHost(pin);
            if (!ok) setPinErr('Sai mã PIN MC!');
          }}
          className="arcade-panel-cyan w-full max-w-sm p-6 text-center"
        >
          <E7Icon id="arky" size={44} />
          <h1 className="pixel-glitch-sm mt-2 font-display text-2xl font-bold uppercase">LIVE PREVIEW // MC</h1>
          <p className="mt-1 text-xs text-slate-400">Trang điều khiển &amp; test đa POV — yêu cầu mã PIN MC.</p>
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Nhập PIN MC..."
            autoFocus
            className="mt-4 w-full border-2 border-[#223863] bg-[#040710] px-4 py-3 text-center font-pixel text-xl text-[#ffd166] outline-none focus:border-[#00e5ff]"
          />
          {pinErr && <div className="mt-2 border border-[#ff2e74] bg-[#ff2e74]/20 px-2 py-1 text-xs font-bold text-white">{pinErr}</div>}
          <button type="submit" className="kahoot-btn kahoot-cyan mt-4 w-full py-3 text-sm uppercase">
            MỞ LIVE PREVIEW
          </button>
          <Link to="/" className="mt-3 inline-block text-xs text-[#00e5ff] hover:underline">
            ← TRANG CHỦ
          </Link>
        </form>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#040710] text-white">
      <header className="shrink-0 space-y-2.5 border-b-2 border-[#00e5ff] bg-[#071226] px-4 pb-2.5 pt-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <Link to="/" className="arcade-btn-hover border border-[#223863] bg-[#040710] px-2.5 py-1 text-[10px] font-bold text-[#00e5ff]">← HOME</Link>
            <E7Icon id="arky" size={20} />
            <span className="font-display text-xs font-bold uppercase text-[#ffd166]">OUTLAWYER&apos;S WINTER LIVE</span>
            <span className="hidden text-[10px] font-bold text-[#10e58f] xl:inline">• {statusMsg}</span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'STAGE_ONLY', label: 'FULL STAGE', icon: Monitor },
                { id: 'STAGE_SOLO', label: 'STAGE + TEST SOLO', icon: User },
                { id: 'DUAL_PLAYER', label: '2 POV CÙNG TEAM', icon: Users },
                { id: 'STAGE_DUAL', label: 'STAGE + 2 POV', icon: Gamepad2 },
              ] as const
            ).map((btn) => (
              <button
                key={btn.id}
                onClick={() => setPov(btn.id)}
                className={`arcade-btn-hover flex items-center gap-1 border px-2.5 py-1 text-[9px] font-bold uppercase ${
                  pov === btn.id ? 'border-[#00e5ff] bg-[#00e5ff] text-[#040710]' : 'border-[#223863] bg-[#0a1224] text-slate-300'
                }`}
              >
                <btn.icon className="h-3 w-3" /> {btn.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => act('host:botSeed', { count: 15 }, 'Đã đảm bảo đủ 15 cặp Bot (30 Hero)!')}
              title="Thêm 15 cặp Bot giả lập (30 Hero)"
              className="arcade-btn-hover flex items-center gap-1 border border-[#ffd166] bg-[#ffd166]/10 px-2.5 py-1 text-[10px] font-bold text-[#ffd166] hover:bg-[#ffd166]/20"
            >
              <Users className="h-3 w-3" /> +BOT ({state?.connectedPlayerCount ?? 0})
            </button>
            <button
              type="button"
              onClick={() => act('host:botToggle', { run: !state?.botRunning }, !state?.botRunning ? '🤖 BOT ĐANG TỰ CHƠI!' : 'Đã dừng bot!')}
              className={`kahoot-btn flex items-center gap-1 px-2.5 py-1 text-[10px] uppercase ${state?.botRunning ? 'kahoot-red' : 'kahoot-green'}`}
            >
              {state?.botRunning ? <Square className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3 fill-current" />}
              <Bot className="h-3 w-3" /> {state?.botRunning ? 'DỪNG BOT' : 'BẬT BOT'}
            </button>
            <button
              onClick={async () => {
                await act('host:resetGame', { keepPlayersAndPairs: false }, '🔄 Đã reset toàn bộ Live về từ đầu!');
                setIframeKey((k) => k + 1);
              }}
              title="Reset toàn bộ điểm, bot và các vòng về LOBBY"
              className="arcade-btn-hover flex items-center gap-1 border border-[#ff2e74] bg-[#2a0818] px-2.5 py-1 text-[10px] font-bold uppercase text-[#ff8fb4] hover:bg-[#ff2e74] hover:text-white"
            >
              <RotateCcw className="h-3 w-3" /> RESET
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Compact Round Switcher Dropdown + Next Round Button + Rules Button (replaces long round strip) */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div ref={roundMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setShowRoundMenu((v) => !v)}
                className="flex items-center gap-1.5 border-2 border-[#ffd166] bg-[#1a1306] px-2.5 py-1 text-[10px] font-extrabold uppercase text-[#ffd166] hover:bg-[#ffd166] hover:text-[#040710]"
              >
                <span>🎮 {state ? ROUND_INFO[state.round].short : 'CHỌN VÒNG'}</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {showRoundMenu && (
                <div className="arcade-panel-gold absolute left-0 top-full z-50 mt-1 w-60 space-y-1 p-2">
                  <div className="krillion-divider mb-1">CHUYỂN NHANH VÒNG</div>
                  {ROUND_BTNS.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        void act('host:setRound', { round: r.id }, `Vòng: ${r.label}`);
                        setShowRoundMenu(false);
                      }}
                      className={`flex w-full items-center justify-between border px-2.5 py-1.5 text-left text-[11px] font-bold uppercase ${
                        state?.round === r.id
                          ? 'border-[#ffd166] bg-[#ffd166] text-[#040710]'
                          : 'border-[#223863] bg-[#040710] text-slate-200 hover:border-[#00e5ff]'
                      }`}
                    >
                      <span>{r.label}</span>
                      {state?.round === r.id && <span className="font-pixel text-[8px]">LIVE</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {nextRoundId && (
              <button
                type="button"
                onClick={() => act('host:setRound', { round: nextRoundId }, `Chuyển sang ${ROUND_INFO[nextRoundId].short}!`)}
                className="kahoot-btn kahoot-cyan flex items-center gap-1 px-2.5 py-1 text-[10px] uppercase"
              >
                <span>QUA {ROUND_INFO[nextRoundId].short}</span>
                <ChevronRight className="h-3 w-3" />
              </button>
            )}

            {state && (
              <button
                type="button"
                onClick={() => setRulesOpen(true)}
                className="flex items-center gap-1 border border-[#00e5ff] bg-[#06182c] px-2 py-1 text-[10px] font-bold uppercase text-[#00e5ff] hover:bg-[#00e5ff] hover:text-[#040710]"
              >
                <BookOpen className="h-3 w-3" /> LUẬT
              </button>
            )}

            <button
              type="button"
              onClick={() => void openR8Preview()}
              className="flex items-center gap-1 border border-[#ffd166] bg-[#1a1306] px-2 py-1 text-[10px] font-bold uppercase text-[#ffd166] hover:bg-[#ffd166] hover:text-[#040710]"
            >
              <ListChecks className="h-3 w-3" /> PREVIEW CÂU VỀ ĐÍCH
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">{renderQuick()}</div>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
        {(pov === 'STAGE_ONLY' || pov === 'STAGE_SOLO' || pov === 'STAGE_DUAL') && (
          <div
            className={`flex flex-col border-r-2 border-[#223863] ${
              pov === 'STAGE_ONLY'
                ? 'lg:col-span-12'
                : pov === 'STAGE_SOLO'
                ? 'lg:col-span-8'
                : 'lg:col-span-6'
            }`}
          >
            <div className="flex items-center justify-between bg-[#0a1224] px-4 py-1.5 text-[10px] font-bold uppercase text-[#00e5ff]">
              <span>MÀN HÌNH CHIẾU (/broadcast)</span>
              <a href="/broadcast" target="_blank" rel="noreferrer" className="hover:underline">MỞ RIÊNG ↗</a>
            </div>
            <iframe key={`stage-${iframeKey}`} title="Stage Preview" src="/broadcast" allowFullScreen className="w-full flex-1 border-0 bg-[#050a14]" />
          </div>
        )}

        {pov === 'STAGE_SOLO' && (
          <div className="flex flex-col lg:col-span-4">
            <div className="flex items-center justify-between bg-[#0a1224] px-4 py-1.5 text-[10px] font-bold uppercase text-[#10e58f]">
              <span>TEST CÁ NHÂN — SOLO 1 NGƯỜI (#{state?.roomCode ?? '...'})</span>
              <a
                href={`/arena?room=${encodeURIComponent(state?.roomCode || 'OTLYCHRISTMAS')}&name=SoloTest&autoJoin=1&solo=1&storageKey=solo`}
                target="_blank"
                rel="noreferrer"
                className="hover:underline"
              >
                MỞ RIÊNG ↗
              </a>
            </div>
            {state ? (
              <iframe
                key={`solo-${iframeKey}-${state.roomCode}`}
                title="Solo Player POV"
                src={`/arena?room=${encodeURIComponent(state.roomCode)}&name=SoloTest&autoJoin=1&solo=1&storageKey=solo&muteToasts=1`}
                className="w-full flex-1 border-0 bg-[#050a14]"
                allowFullScreen
              />
            ) : (
              <div className="flex flex-1 items-center justify-center bg-[#050a14] font-pixel text-[10px] text-[#00e5ff]">
                ĐANG ĐỒNG BỘ MÃ PHÒNG...
              </div>
            )}
          </div>
        )}

        {(pov === 'DUAL_PLAYER' || pov === 'STAGE_DUAL') && (
          <>
            <div className={`flex flex-col border-r-2 border-[#223863] ${pov === 'DUAL_PLAYER' ? 'lg:col-span-6' : 'lg:col-span-3'}`}>
              <div className="flex items-center justify-between bg-[#0a1224] px-3 py-1.5 text-[10px] font-bold uppercase text-[#00e5ff]">
                <span>POV SLOT A • TEAM TEST</span>
                <a
                  href={`/arena?room=${encodeURIComponent(state?.roomCode || 'OTLYCHRISTMAS')}&name=PlayerA&autoJoin=1&pairName=TeamTest&storageKey=slotA&avatar=npc1212`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:underline"
                >
                  MỞ RIÊNG ↗
                </a>
              </div>
              {state ? (
                <iframe
                  key={`slotA-${iframeKey}-${state.roomCode}`}
                  title="Player Slot A POV"
                  src={`/arena?room=${encodeURIComponent(state.roomCode)}&name=PlayerA&autoJoin=1&pairName=TeamTest&storageKey=slotA&avatar=npc1212&muteToasts=1`}
                  className="w-full flex-1 border-0 bg-[#050a14]"
                  allowFullScreen
                />
              ) : (
                <div className="flex flex-1 items-center justify-center bg-[#050a14] font-pixel text-[10px] text-[#00e5ff]">
                  ĐANG ĐỒNG BỘ...
                </div>
              )}
            </div>

            <div className={`flex flex-col ${pov === 'DUAL_PLAYER' ? 'lg:col-span-6' : 'lg:col-span-3'}`}>
              <div className="flex items-center justify-between bg-[#0a1224] px-3 py-1.5 text-[10px] font-bold uppercase text-[#ff2e74]">
                <span>POV SLOT B • TEAM TEST</span>
                <a
                  href={`/arena?room=${encodeURIComponent(state?.roomCode || 'OTLYCHRISTMAS')}&name=PlayerB&autoJoin=1&pairName=TeamTest&storageKey=slotB&avatar=npc1214`}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:underline"
                >
                  MỞ RIÊNG ↗
                </a>
              </div>
              {state ? (
                <iframe
                  key={`slotB-${iframeKey}-${state.roomCode}`}
                  title="Player Slot B POV"
                  src={`/arena?room=${encodeURIComponent(state.roomCode)}&name=PlayerB&autoJoin=1&pairName=TeamTest&storageKey=slotB&avatar=npc1214&muteToasts=1`}
                  className="w-full flex-1 border-0 bg-[#050a14]"
                  allowFullScreen
                />
              ) : (
                <div className="flex flex-1 items-center justify-center bg-[#050a14] font-pixel text-[10px] text-[#ff2e74]">
                  ĐANG ĐỒNG BỘ...
                </div>
              )}
            </div>
          </>
        )}
      </div>
      {state && <RoundRulesModal open={rulesOpen} round={state.round} onClose={() => setRulesOpen(false)} />}

      {/* Quick Round 8 / Soulburn Finale Question Preview Modal */}
      {r8PreviewOpen && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/85 p-3 sm:p-6"
          onClick={() => setR8PreviewOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="arcade-panel-cyan flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#223863] pb-3">
              <div>
                <div className="font-pixel text-[9px] uppercase text-[#ffd166]">
                  PREVIEW NHANH KHO CÂU HỎI VỀ ĐÍCH SOULBURN ({r8Questions.length} CÂU)
                </div>
                <div className="font-display text-lg font-extrabold uppercase text-white">
                  BỘ CÂU HỎI 200 • 400 • 600 SS
                </div>
              </div>
              <button
                type="button"
                onClick={() => setR8PreviewOpen(false)}
                className="kahoot-btn kahoot-red flex items-center gap-1 px-3 py-1.5 text-[10px] uppercase"
              >
                <X className="h-3.5 w-3.5" /> ĐÓNG
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {(['ALL', 200, 400, 600] as const).map((tier) => (
                <button
                  key={String(tier)}
                  type="button"
                  onClick={() => setR8TierFilter(tier)}
                  className={`border-2 px-3 py-1 font-pixel text-[10px] uppercase ${
                    r8TierFilter === tier
                      ? 'border-[#ffd166] bg-[#ffd166] text-[#040710]'
                      : 'border-[#223863] bg-[#040710] text-slate-300'
                  }`}
                >
                  {tier === 'ALL' ? `TẤT CẢ (${r8Questions.length})` : `${tier} SS (${r8Questions.filter((q) => q.tier === tier).length})`}
                </button>
              ))}
              <div className="relative ml-auto flex-1 min-w-[200px]">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={r8Search}
                  onChange={(e) => setR8Search(e.target.value)}
                  placeholder="Tìm mã câu, nội dung, đáp án, danh mục..."
                  className="w-full border-2 border-[#223863] bg-[#040710] py-1.5 pl-8 pr-3 text-xs font-bold text-white"
                />
              </div>
            </div>

            <div className="mt-3 min-h-0 flex-1 overflow-y-auto pr-1">
              {r8Loading ? (
                <div className="py-12 text-center font-pixel text-xs text-[#00e5ff]">ĐANG TẢI KHO CÂU...</div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {r8Questions
                    .filter((q) => r8TierFilter === 'ALL' || q.tier === r8TierFilter)
                    .filter((q) => {
                      const kw = r8Search.trim().toLowerCase();
                      if (!kw) return true;
                      return (
                        q.id.toLowerCase().includes(kw) ||
                        q.prompt.toLowerCase().includes(kw) ||
                        q.answer.toLowerCase().includes(kw) ||
                        q.category.toLowerCase().includes(kw)
                      );
                    })
                    .map((q) => {
                      const tierColor =
                        q.tier === 200 ? '#10e58f' : q.tier === 400 ? '#00e5ff' : '#ff2e74';
                      const isImage = q.mediaType.startsWith('image_') && q.mediaUrl;
                      const isAudio = q.mediaType.startsWith('audio_') && q.mediaUrl;
                      const isVideo = q.mediaType === 'video_custom' && q.mediaUrl;
                      return (
                        <div
                          key={q.id}
                          style={{ borderColor: tierColor }}
                          className="flex flex-col justify-between gap-2 border-2 bg-[#040710]/95 p-3"
                        >
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex items-center gap-1.5">
                                <span
                                  style={{ backgroundColor: tierColor }}
                                  className="px-1.5 py-0.5 font-pixel text-[8px] font-bold text-[#040710]"
                                >
                                  {q.tier} SS
                                </span>
                                <span className="font-pixel text-[9px] text-slate-300">{q.id}</span>
                                {q.category && (
                                  <span className="border border-[#223863] bg-[#0a1224] px-1.5 py-0.5 text-[10px] font-bold text-[#00e5ff]">
                                    {q.category}
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] font-bold text-slate-400">{q.timeLimitSec}s</span>
                            </div>
                            <p className="text-xs font-bold leading-snug text-white">{q.prompt}</p>
                            {isImage && (
                              <img
                                src={q.mediaUrl}
                                alt={q.id}
                                loading="lazy"
                                className="h-24 w-full border border-[#223863] bg-black object-contain"
                              />
                            )}
                            {isAudio && q.mediaUrl && (
                              <ArcadeAudioPlayer src={q.mediaUrl} compact={true} accent={q.tier === 400 ? 'cyan' : 'gold'} />
                            )}
                            {isVideo && q.mediaUrl && (
                              <video
                                src={q.mediaUrl}
                                controls
                                preload="metadata"
                                className="h-28 w-full border-2 border-[#ff2e74] bg-black object-contain"
                              />
                            )}
                          </div>
                          <div className="space-y-1 border-t border-[#223863] pt-1.5 text-[11px]">
                            <div>
                              <span className="font-bold text-[#10e58f]">ĐÁP ÁN:</span>{' '}
                              <span className="font-extrabold text-[#ffd166]">{q.answer}</span>
                            </div>
                            {q.hostNote && (
                              <div className="text-[10px] text-slate-400">📝 {q.hostNote}</div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
