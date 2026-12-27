import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  Bot,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
  Minus,
  MoreHorizontal,
  Play,
  RotateCcw,
  Send,
  SlidersHorizontal,
  Square,
  Undo2,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {
  ROUND_INFO,
  ROUND_ORDER_LIST,
  type AckResult,
  type ClientGameState,
  type GameSfxId,
  type RoundType,
  type SoulburnTier,
} from '../../../shared/types';
import { E7Icon } from './E7Assets';

const PIN_KEY = 'orbis_host_pin_v1';
const ROUND_TABS = ROUND_ORDER_LIST.map((id) => ({ id, label: ROUND_INFO[id].short }));

interface StageControlBarProps {
  /** Sanitized stage state (spoiler-free) */
  state: ClientGameState;
  /** Whether the MC bar / PIN modal is requested open */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Notifies StagePage when MC auth status changes */
  onAuthedChange?: (authed: boolean) => void;
}

export function StageControlBar({ state, open, onOpenChange, onAuthedChange }: StageControlBarProps) {
  const [pin, setPin] = useState(() => sessionStorage.getItem(PIN_KEY) || '');
  const [authed, setAuthed] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [hostState, setHostState] = useState<ClientGameState | null>(null);
  const [logMsg, setLogMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [revealAnswers, setRevealAnswers] = useState(false);
  const [showRoundMenu, setShowRoundMenu] = useState(false);
  const [showSfxMenu, setShowSfxMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showQuestionList, setShowQuestionList] = useState(false);
  const [survivalOverrideText, setSurvivalOverrideText] = useState('');

  const hostSocketRef = useRef<Socket | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const errTimerRef = useRef<number | null>(null);
  const menusRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    onAuthedChange?.(authed);
  }, [authed, onAuthedChange]);

  const flash = (msg: string, isErr = false) => {
    if (isErr) {
      setErrMsg(msg);
      if (errTimerRef.current) window.clearTimeout(errTimerRef.current);
      errTimerRef.current = window.setTimeout(() => setErrMsg(''), 3500);
    } else {
      setLogMsg(msg);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(() => setLogMsg(''), 2500);
    }
  };

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      if (errTimerRef.current) window.clearTimeout(errTimerRef.current);
      hostSocketRef.current?.disconnect();
      hostSocketRef.current = null;
    };
  }, []);

  // Close popovers on outside click
  useEffect(() => {
    if (!showRoundMenu && !showSfxMenu && !showMoreMenu && !showQuestionList) return;
    const onDocDown = (e: MouseEvent) => {
      if (menusRef.current && !menusRef.current.contains(e.target as Node)) {
        setShowRoundMenu(false);
        setShowSfxMenu(false);
        setShowMoreMenu(false);
        setShowQuestionList(false);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, [showRoundMenu, showSfxMenu, showMoreMenu, showQuestionList]);

  const ensureHostSocket = (): Socket => {
    if (hostSocketRef.current) return hostSocketRef.current;
    const sock = io({
      transports: ['websocket', 'polling'],
      autoConnect: true,
    });
    sock.on('state:update', (s: ClientGameState) => {
      setHostState(s);
    });
    sock.on('connect', () => {
      const saved = sessionStorage.getItem(PIN_KEY);
      if (saved) {
        sock.emit('host:auth', { pin: saved }, (res: AckResult<unknown>) => {
          if (res?.ok) setAuthed(true);
        });
      }
    });
    hostSocketRef.current = sock;
    return sock;
  };

  const emitHost = <T = undefined,>(event: string, payload?: unknown): Promise<AckResult<T>> => {
    const sock = ensureHostSocket();
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => {
        resolve({ ok: false, error: 'Kết nối quá thời gian (timeout).' });
      }, 6000);
      const cb = (res: AckResult<T>) => {
        window.clearTimeout(timer);
        resolve(res);
      };
      if (payload === undefined) sock.emit(event, cb);
      else sock.emit(event, payload, cb);
    });
  };

  // Auto-auth if PIN is already saved in sessionStorage (e.g. came from /host)
  useEffect(() => {
    const saved = sessionStorage.getItem(PIN_KEY);
    if (!saved || authed) return;
    let cancelled = false;
    void emitHost('host:auth', { pin: saved }).then((res) => {
      if (cancelled) return;
      if (res.ok) {
        setAuthed(true);
      } else {
        hostSocketRef.current?.disconnect();
        hostSocketRef.current = null;
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const callHost = async <T = undefined,>(event: string, payload?: unknown, okText?: string) => {
    let res = await emitHost<T>(event, payload);
    if (!res.ok && res.error === 'No host auth.') {
      const saved = sessionStorage.getItem(PIN_KEY);
      if (saved) {
        const reauth = await emitHost('host:auth', { pin: saved });
        if (reauth.ok) res = await emitHost<T>(event, payload);
      }
    }
    if (!res.ok) flash(res.error || `Lỗi: ${event}`, true);
    else if (okText) flash(okText);
    return res;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = pin.trim();
    if (!trimmed) return;
    setAuthBusy(true);
    const res = await emitHost('host:auth', { pin: trimmed });
    setAuthBusy(false);
    if (!res.ok) {
      flash(res.error || 'Sai mã PIN.', true);
      return;
    }
    sessionStorage.setItem(PIN_KEY, trimmed);
    setAuthed(true);
    setErrMsg('');
    flash('Đã mở khóa điều khiển MC trên Stage!');
  };

  const handleLogout = () => {
    sessionStorage.removeItem(PIN_KEY);
    setAuthed(false);
    setHostState(null);
    setRevealAnswers(false);
    hostSocketRef.current?.disconnect();
    hostSocketRef.current = null;
    onOpenChange(false);
  };

  // Hidden completely when closed
  if (!open) return null;

  // Compact PIN unlock dialog
  if (!authed) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
        <form
          onSubmit={handleLogin}
          className="arcade-panel-pink relative w-full max-w-xs p-5 text-center"
        >
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="absolute right-2 top-2 border border-[#223863] bg-[#040710] p-1 text-slate-400 hover:border-[#ff2e74] hover:text-white"
            title="Đóng"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          <E7Icon id="legend" size={38} />
          <h2 className="pixel-glitch-sm mt-2 font-display text-xl font-bold uppercase">
            ĐIỀU KHIỂN MC
          </h2>
          <p className="mt-1 text-[11px] text-slate-300">
            Nhập PIN MC để điều khiển ngay trên màn hình Stage.
          </p>
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Nhập PIN MC..."
            autoFocus
            className="mt-3 w-full border-2 border-[#223863] bg-[#040710] px-3 py-2 text-center font-pixel text-lg text-[#ffd166] outline-none focus:border-[#00e5ff]"
          />
          {errMsg && (
            <div className="mt-2 border border-[#ff2e74] bg-[#ff2e74]/15 px-2 py-1 text-[11px] font-bold text-[#ff8fb4]">
              {errMsg}
            </div>
          )}
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="border-2 border-[#223863] bg-[#040710] px-3 py-2 text-xs font-bold uppercase text-slate-300 hover:border-white"
            >
              HỦY
            </button>
            <button
              type="submit"
              disabled={authBusy}
              className="kahoot-btn kahoot-red flex-1 py-2 text-xs uppercase disabled:opacity-50"
            >
              {authBusy ? 'ĐANG MỞ...' : 'MỞ KHÓA'}
            </button>
          </div>
        </form>
      </div>
    );
  }

  const s = hostState ?? state;
  const roundIdx = ROUND_ORDER_LIST.indexOf(s.round);
  const nextRound: RoundType | null =
    roundIdx >= 0 && roundIdx + 1 < ROUND_ORDER_LIST.length ? ROUND_ORDER_LIST[roundIdx + 1] : null;

  const renderRoundControls = () => {
    if (s.round === 'LOBBY') {
      return (
        <>
          <button
            type="button"
            onClick={() => {
              if (confirm('Nạp lại toàn bộ cặp đăng ký sẵn từ roster.json? (Sẽ xóa dữ liệu test/bot hiện tại)')) {
                void callHost('host:loadRoster', { replace: true }, 'Đã nạp roster đăng ký!');
              }
            }}
            className="kahoot-btn kahoot-cyan px-2.5 py-1 text-[10px] uppercase"
          >
            NẠP ROSTER
          </button>
          <button
            type="button"
            onClick={() => void callHost('host:summonPair', undefined, 'Đã quay Summon!')}
            className="kahoot-btn kahoot-yellow px-2.5 py-1 text-[10px] uppercase"
          >
            SUMMON
          </button>
          <button
            type="button"
            onClick={() => void callHost('host:assignFactions', { mode: 'snake' }, 'Đã chia 2 phe!')}
            className="kahoot-btn kahoot-red px-2.5 py-1 text-[10px] uppercase"
          >
            CHIA PHE
          </button>
          <button
            type="button"
            onClick={() => void callHost('host:setRound', { round: 'QUIZ' }, 'Bắt đầu Vòng 1!')}
            className="kahoot-btn kahoot-green px-3 py-1 text-[10px] uppercase"
          >
            BẮT ĐẦU R1 →
          </button>
        </>
      );
    }

    if (s.round === 'QUIZ') {
      const rt = s.quiz.runtime;
      const total = s.hostContentLists?.quiz.length ?? s.contentCounts.quiz;
      return (
        <>
          {rt.questionIndex + 1 < total ? (
            <button
              type="button"
              disabled={rt.status === 'OPEN'}
              onClick={() => void callHost('host:quizSelect', { index: rt.questionIndex + 1 })}
              className="kahoot-btn kahoot-green px-3 py-1 text-[10px] uppercase disabled:opacity-45"
            >
              CÂU #{rt.questionIndex + 2} →
            </button>
          ) : (
            <button
              type="button"
              disabled={rt.status === 'OPEN'}
              onClick={() => void callHost('host:setRound', { round: 'OBSTACLE' }, 'Sang Vòng 2: Ô Chữ!')}
              className="kahoot-btn kahoot-cyan px-3 py-1 text-[10px] uppercase disabled:opacity-45"
            >
              QUA R2 →
            </button>
          )}
          <button
            type="button"
            disabled={rt.status === 'OPEN'}
            onClick={() => void callHost('host:quizOpen')}
            className="kahoot-btn kahoot-yellow px-2.5 py-1 text-[10px] uppercase disabled:opacity-45"
          >
            CHẠY LẠI
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowQuestionList((v) => !v);
                setShowRoundMenu(false);
                setShowSfxMenu(false);
                setShowMoreMenu(false);
              }}
              className="flex items-center gap-1 border-2 border-[#223863] bg-[#040710] px-2 py-1 text-[10px] font-bold uppercase text-slate-200 hover:border-[#00e5ff]"
            >
              <span>CÂU {rt.questionIndex + 1}/{total}</span>
              <ChevronDown className="h-3 w-3" />
            </button>
            {showQuestionList && (
              <div className="arcade-panel absolute bottom-full left-0 z-50 mb-1.5 max-h-64 w-72 overflow-y-auto p-2 space-y-1">
                <div className="krillion-divider mb-1">CHỌN CÂU R1</div>
                {(s.hostContentLists?.quiz ?? []).map((q, idx) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      void callHost('host:quizSelect', { index: idx });
                      setShowQuestionList(false);
                    }}
                    className={`block w-full truncate border px-2 py-1 text-left text-[10px] ${
                      rt.questionIndex === idx
                        ? 'border-[#ffd166] bg-[#ffd166]/20 font-bold text-[#ffd166]'
                        : 'border-[#223863] bg-[#040710] text-slate-200 hover:border-[#00e5ff]'
                    }`}
                  >
                    #{idx + 1}: {q.prompt}
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      );
    }

    if (s.round === 'OBSTACLE' && s.obstacle) {
      const obs = s.obstacle;
      return (
        <>
          {obs.activeBuzz ? (
            <>
              <span className="border border-[#ff2e74] bg-[#2a0818] px-2 py-1 text-[10px] font-bold text-[#ffd166]">
                🔔 {obs.activeBuzz.pairName}
                {revealAnswers && obs.activeBuzz.answerText ? `: "${obs.activeBuzz.answerText}"` : ''}
              </span>
              <button
                type="button"
                onClick={() => void callHost('host:obstacleJudgeBuzz', { correct: true }, 'Đúng! Lật CNV!')}
                className="kahoot-btn kahoot-green px-2.5 py-1 text-[10px] uppercase"
              >
                ✓ ĐÚNG
              </button>
              <button
                type="button"
                onClick={() => void callHost('host:obstacleJudgeBuzz', { correct: false }, 'Sai! Khóa chuông!')}
                className="kahoot-btn kahoot-red px-2.5 py-1 text-[10px] uppercase"
              >
                ✗ SAI
              </button>
            </>
          ) : (
            obs.rows.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => void callHost('host:obstacleOpenRow', { rowIndex: r.rowIndex })}
                className={`border-2 px-2 py-1 text-[10px] font-bold uppercase ${
                  r.status === 'OPEN'
                    ? 'border-[#ffd166] bg-[#ffd166] text-[#050a14]'
                    : r.status === 'REVEALED'
                    ? 'border-[#10e58f]/60 bg-[#06241a] text-[#10e58f]'
                    : 'border-[#223863] bg-[#040710] text-slate-200 hover:border-[#00e5ff]'
                }`}
              >
                H{r.rowIndex + 1}{r.status === 'OPEN' ? ' •' : ''}
              </button>
            ))
          )}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowQuestionList((v) => !v);
                setShowRoundMenu(false);
                setShowSfxMenu(false);
                setShowMoreMenu(false);
              }}
              className="flex items-center gap-1 border-2 border-[#223863] bg-[#040710] px-2 py-1 text-[10px] font-bold uppercase text-slate-200 hover:border-[#00e5ff]"
            >
              <span>BỘ #{obs.puzzleIndex + 1}</span>
              <ChevronDown className="h-3 w-3" />
            </button>
            {showQuestionList && (
              <div className="arcade-panel absolute bottom-full left-0 z-50 mb-1.5 w-60 space-y-1 p-2">
                <div className="krillion-divider mb-1">CHỌN BỘ CNV</div>
                {(s.hostContentLists?.obstacles ?? []).map((o, idx) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      void callHost('host:obstacleSelect', { index: idx }, `Đã chọn: ${o.title}`);
                      setShowQuestionList(false);
                    }}
                    className={`block w-full truncate border px-2 py-1 text-left text-[10px] font-bold ${
                      obs.puzzleIndex === idx
                        ? 'border-[#ffd166] bg-[#ffd166]/20 text-[#ffd166]'
                        : 'border-[#223863] bg-[#040710] text-slate-200 hover:border-[#00e5ff]'
                    }`}
                  >
                    #{idx + 1}: {o.title}
                  </button>
                ))}
              </div>
            )}
          </div>
          {revealAnswers && obs.mainKeyword && (
            <span className="border border-[#10e58f] bg-[#06241a] px-2 py-1 text-[10px] font-bold text-[#10e58f]">
              KW: {obs.mainKeyword}
            </span>
          )}
        </>
      );
    }

    if (s.round === 'TERRITORY') {
      const rt = s.territory.runtime;
      return (
        <>
          <button
            type="button"
            disabled={rt.phase === 'BLITZ'}
            onClick={() => void callHost('host:assignFactions', { mode: 'snake' }, 'Đã chia cân 2 phe!')}
            className="kahoot-btn kahoot-cyan px-2.5 py-1 text-[10px] uppercase disabled:opacity-45"
          >
            CHIA 2 PHE
          </button>
          <button
            type="button"
            disabled={rt.phase === 'BLITZ'}
            onClick={() => void callHost('host:territoryStart', undefined, 'Bắt đầu Blitz!')}
            className="kahoot-btn kahoot-green px-3 py-1 text-[10px] uppercase disabled:opacity-45"
          >
            {rt.phase === 'BLITZ' ? '⏳ ĐANG BLITZ...' : `BẮT ĐẦU ${s.territory.blitzDurationSec}S`}
          </button>
        </>
      );
    }

    if (s.round === 'VIDEO_RUSH') {
      const rt = s.videoRush.runtime;
      const total = s.hostContentLists?.videoRush.length ?? s.contentCounts.videoRush;
      return (
        <>
          {rt.itemIndex + 1 < total && (
            <button
              type="button"
              onClick={() => void callHost('host:videoSelect', { index: rt.itemIndex + 1 })}
              className="kahoot-btn kahoot-green px-3 py-1 text-[10px] uppercase"
            >
              CÂU #{rt.itemIndex + 2} →
            </button>
          )}
          <button
            type="button"
            onClick={() => void callHost('host:videoStart')}
            className="kahoot-btn kahoot-yellow px-2.5 py-1 text-[10px] uppercase"
          >
            PHÁT LẠI
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowQuestionList((v) => !v);
                setShowRoundMenu(false);
                setShowSfxMenu(false);
                setShowMoreMenu(false);
              }}
              className="flex items-center gap-1 border-2 border-[#223863] bg-[#040710] px-2 py-1 text-[10px] font-bold uppercase text-slate-200 hover:border-[#00e5ff]"
            >
              <span>VID {rt.itemIndex + 1}/{total}</span>
              <ChevronDown className="h-3 w-3" />
            </button>
            {showQuestionList && (
              <div className="arcade-panel absolute bottom-full left-0 z-50 mb-1.5 max-h-60 w-64 space-y-1 overflow-y-auto p-2">
                <div className="krillion-divider mb-1">CHỌN VIDEO R4</div>
                {(s.hostContentLists?.videoRush ?? []).map((v, idx) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      void callHost('host:videoSelect', { index: idx });
                      setShowQuestionList(false);
                    }}
                    className={`block w-full truncate border px-2 py-1 text-left text-[10px] ${
                      rt.itemIndex === idx
                        ? 'border-[#ffd166] bg-[#ffd166]/20 font-bold text-[#ffd166]'
                        : 'border-[#223863] bg-[#040710] text-slate-200 hover:border-[#00e5ff]'
                    }`}
                  >
                    #{idx + 1}: {v.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      );
    }

    if (s.round === 'BOMB_PASS') {
      const rt = s.bombPass.runtime;
      const curWave = rt.currentWave ?? 0;
      const totalWaves = rt.totalWaves ?? 5;
      const allDone = rt.phase === 'EXPLODED' && curWave >= totalWaves;
      return (
        <button
          type="button"
          disabled={rt.phase === 'ACTIVE'}
          onClick={() => void callHost('host:bombStart', undefined, `Đã thả Bom đợt ${allDone ? 1 : curWave + 1}!`)}
          className="kahoot-btn kahoot-red px-3 py-1 text-[10px] uppercase disabled:opacity-45"
        >
          {rt.phase === 'ACTIVE'
            ? `⏳ ĐỢT ${curWave}/${totalWaves}...`
            : allDone
            ? '💣 CHƠI LẠI ĐỢT 1'
            : `💣 THẢ BOM ${curWave + 1}/${totalWaves}`}
        </button>
      );
    }

    if (s.round === 'GREED_FEAST') {
      const gf = s.greedFeast;
      const rt = gf.runtime;
      const roundNum = Math.min(rt.currentRound + 1, gf.totalRounds);
      const isRunning = rt.phase === 'DISCUSS' || rt.phase === 'LOCK';
      return (
        <>
          <button
            type="button"
            disabled={isRunning}
            onClick={() => void callHost('host:greedStart', undefined, 'Đã mở Bàn Tiệc!')}
            className="kahoot-btn kahoot-yellow px-3 py-1 text-[10px] uppercase disabled:opacity-45"
          >
            {isRunning ? `⏳ HIỆP ${roundNum}/${gf.totalRounds}...` : '🍗 BẮT ĐẦU 4 HIỆP'}
          </button>
          {rt.phase === 'REVEAL' && (
            <button
              type="button"
              onClick={() => void callHost('host:greedNext', undefined, 'Chuyển bước tiếp!')}
              className="kahoot-btn kahoot-green px-3 py-1 text-[10px] uppercase"
            >
              {roundNum < gf.totalRounds ? `HIỆP ${roundNum + 1}/${gf.totalRounds} →` : 'KẾT THÚC R6'}
            </button>
          )}
        </>
      );
    }

    if (s.round === 'GLASS_BRIDGE') {
      const sc = s.survivalCircle;
      const rt = sc.runtime;
      return (
        <>
          <select
            value={rt.topicIndex}
            onChange={(e) =>
              void callHost('host:survivalSelectTopic', { topicIndex: Number(e.target.value) })
            }
            className="max-w-[160px] border-2 border-[#223863] bg-[#040710] px-2 py-1 text-[10px] font-bold text-white outline-none focus:border-[#00e5ff]"
          >
            {sc.topics.map((t, idx) => (
              <option key={t.id} value={idx}>
                #{t.index} {t.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void callHost('host:survivalNextTopic', undefined, 'Chủ đề tiếp!')}
            className="kahoot-btn kahoot-blue px-2.5 py-1 text-[10px] uppercase"
          >
            CHỦ ĐỀ →
          </button>
          <button
            type="button"
            onClick={() => void callHost('host:survivalStartPause')}
            className={`kahoot-btn px-2.5 py-1 text-[10px] uppercase ${
              rt.phase === 'RUNNING' ? 'kahoot-yellow' : 'kahoot-green'
            }`}
          >
            {rt.phase === 'RUNNING' ? '⏸ DỪNG' : rt.phase === 'PAUSED' ? '▶ TIẾP' : '▶ BẮT ĐẦU'}
          </button>
          <button
            type="button"
            onClick={() => void callHost('host:survivalReset', undefined, 'Đã reset chủ đề!')}
            className="kahoot-btn kahoot-red px-2 py-1 text-[10px] uppercase"
            title="Reset chủ đề hiện tại"
          >
            ↺
          </button>
          <input
            type="text"
            value={survivalOverrideText}
            onChange={(e) => setSurvivalOverrideText(e.target.value)}
            placeholder="Override..."
            className="w-24 border-2 border-[#223863] bg-[#040710] px-1.5 py-1 text-[10px] font-bold text-white outline-none focus:border-[#10e58f]"
          />
          <button
            type="button"
            disabled={rt.phase !== 'RUNNING' && rt.phase !== 'PAUSED'}
            onClick={async () => {
              const r = await callHost('host:survivalOverride', { label: survivalOverrideText.trim() || undefined });
              if (r.ok) setSurvivalOverrideText('');
            }}
            className="kahoot-btn kahoot-cyan px-2 py-1 text-[10px] uppercase disabled:opacity-40"
          >
            + DUYỆT
          </button>
        </>
      );
    }

    if (s.round === 'SOULBURN_FINALE') {
      const sb = s.soulburnFinale;
      const rt = sb.runtime;
      const doneIds = new Set(rt.completedTurns.map((t) => t.pairId));
      const nextUnplayed = s.pairs.find((p) => !doneIds.has(p.id));
      const curTier = (rt.pack[rt.currentSlotIndex] ?? 400) as SoulburnTier;
      const curSlotResult = rt.slotResults[rt.currentSlotIndex];
      const otherPairs = s.pairs.filter((p) => p.id !== rt.activePairId);
      const canOpenSteal =
        rt.phase === 'JUDGED' && curSlotResult?.verdict === 'WRONG' && !curSlotResult?.steal && otherPairs.length > 0;

      return (
        <>
          <select
            value={rt.activePairId || ''}
            onChange={(e) =>
              e.target.value && void callHost('host:soulburnSelectPair', { pairId: e.target.value }, 'Đã mời đội!')
            }
            className="max-w-[145px] border-2 border-[#223863] bg-[#040710] px-2 py-1 text-[10px] font-bold text-white"
          >
            <option value="">-- Chọn đội --</option>
            {s.pairs.map((p) => (
              <option key={p.id} value={p.id}>
                {doneIds.has(p.id) ? '✓ ' : ''}
                {p.name}
              </option>
            ))}
          </select>

          {!rt.activePairId && nextUnplayed && (
            <button
              type="button"
              onClick={() => void callHost('host:soulburnSelectPair', { pairId: nextUnplayed.id })}
              className="kahoot-btn kahoot-cyan px-2.5 py-1 text-[10px] uppercase"
            >
              MỜI: {nextUnplayed.name.slice(0, 12)}
            </button>
          )}

          {rt.activePairId && rt.phase === 'PACK_SELECT' && (
            <button
              type="button"
              onClick={() => void callHost('host:soulburnSetPack', { pack: rt.pack, confirm: true }, 'Đã chốt gói!')}
              className="kahoot-btn kahoot-green px-2.5 py-1 text-[10px] uppercase"
            >
              ✓ CHỐT GÓI ({rt.pack.join('/')})
            </button>
          )}

          {rt.activePairId && rt.phase === 'READY' && (
            <>
              {!rt.soulburnUsed && (
                <button
                  type="button"
                  onClick={() => void callHost('host:soulburnToggleArm', { armed: !rt.soulburnArmed })}
                  className={`kahoot-btn px-2.5 py-1 text-[10px] uppercase ${rt.soulburnArmed ? 'kahoot-red' : 'kahoot-cyan'}`}
                >
                  {rt.soulburnArmed ? '🔥 TẮT SB' : '🔥 BẬT SB'}
                </button>
              )}
              <button
                type="button"
                onClick={() => void callHost('host:soulburnOpen', undefined, 'Đã mở câu!')}
                className="kahoot-btn kahoot-yellow px-2.5 py-1 text-[10px] uppercase"
              >
                ▶ MỞ CÂU #{rt.currentSlotIndex + 1} ({curTier})
              </button>
            </>
          )}

          {rt.activePairId && (rt.phase === 'QUESTION_OPEN' || rt.phase === 'LOCKED') && (
            <>
              {rt.phase === 'QUESTION_OPEN' && (
                <button
                  type="button"
                  onClick={() => void callHost('host:soulburnLock', undefined, 'Đã khóa giờ!')}
                  className="border-2 border-[#ffd166] bg-[#1a1306] px-2 py-1 text-[10px] font-bold text-[#ffd166]"
                >
                  ⏹ KHÓA
                </button>
              )}
              <button
                type="button"
                onClick={() => void callHost('host:soulburnJudge', { correct: true }, 'Đúng!')}
                className="kahoot-btn kahoot-green px-2.5 py-1 text-[10px] uppercase"
              >
                ✓ ĐÚNG
              </button>
              <button
                type="button"
                onClick={() => void callHost('host:soulburnJudge', { correct: false }, 'Sai!')}
                className="kahoot-btn kahoot-red px-2.5 py-1 text-[10px] uppercase"
              >
                ✗ SAI
              </button>
              <button
                type="button"
                onClick={() => void callHost('host:soulburnSkip', undefined, 'Bỏ qua!')}
                className="kahoot-btn kahoot-yellow px-2 py-1 text-[10px] uppercase"
              >
                ⏭ BỎ
              </button>
              {!rt.answerRevealed && (
                <button
                  type="button"
                  onClick={() => void callHost('host:soulburnRevealAnswer', undefined, 'Đã mở đáp án!')}
                  className="border-2 border-[#00e5ff] bg-[#06182c] px-2 py-1 text-[10px] font-bold text-[#00e5ff]"
                >
                  👁 ĐÁP ÁN
                </button>
              )}
            </>
          )}

          {rt.activePairId && rt.phase === 'JUDGED' && (
            <>
              {canOpenSteal && (
                <button
                  type="button"
                  onClick={() => void callHost('host:soulburnOpenSteal', undefined, 'Mở cướp điểm 5s!')}
                  className="kahoot-btn kahoot-yellow px-2.5 py-1 text-[10px] uppercase"
                >
                  🔔 MỞ CƯỚP
                </button>
              )}
              {!rt.answerRevealed && (
                <button
                  type="button"
                  onClick={() => void callHost('host:soulburnRevealAnswer', undefined, 'Đã mở đáp án!')}
                  className="border-2 border-[#00e5ff] bg-[#06182c] px-2 py-1 text-[10px] font-bold text-[#00e5ff]"
                >
                  👁 ĐÁP ÁN
                </button>
              )}
              <button
                type="button"
                onClick={() => void callHost('host:soulburnNext')}
                className="kahoot-btn kahoot-cyan px-2.5 py-1 text-[10px] uppercase"
              >
                {rt.currentSlotIndex + 1 < rt.pack.length ? `CÂU #${rt.currentSlotIndex + 2} →` : '🏁 XONG LƯỢT'}
              </button>
            </>
          )}

          {rt.activePairId && rt.phase === 'STEAL' && (
            <>
              <select
                value={rt.stealBuzzPairId || ''}
                onChange={(e) =>
                  e.target.value && void callHost('host:soulburnSelectStealer', { pairId: e.target.value })
                }
                className="max-w-[130px] border-2 border-[#ffd166] bg-[#1a1306] px-2 py-1 text-[10px] font-bold text-[#ffd166]"
              >
                <option value="">-- Đội cướp --</option>
                {otherPairs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!rt.stealBuzzPairId}
                onClick={() => void callHost('host:soulburnStealJudge', { correct: true }, 'Cướp đúng!')}
                className="kahoot-btn kahoot-green px-2 py-1 text-[10px] uppercase disabled:opacity-40"
              >
                ✓ CƯỚP
              </button>
              <button
                type="button"
                disabled={!rt.stealBuzzPairId}
                onClick={() => void callHost('host:soulburnStealJudge', { correct: false }, 'Cướp sai!')}
                className="kahoot-btn kahoot-red px-2 py-1 text-[10px] uppercase disabled:opacity-40"
              >
                ✗ CƯỚP
              </button>
              <button
                type="button"
                onClick={() => void callHost('host:soulburnCloseSteal', undefined, 'Đã đóng cướp!')}
                className="kahoot-btn kahoot-yellow px-2 py-1 text-[10px] uppercase"
              >
                ĐÓNG
              </button>
            </>
          )}

          {rt.phase === 'TURN_DONE' && nextRound && (
            <button
              type="button"
              onClick={() =>
                nextUnplayed
                  ? void callHost('host:soulburnSelectPair', { pairId: nextUnplayed.id })
                  : void callHost('host:setRound', { round: nextRound })
              }
              className="kahoot-btn kahoot-cyan px-2.5 py-1 text-[10px] uppercase"
            >
              {nextUnplayed ? `MỜI: ${nextUnplayed.name.slice(0, 12)}` : `QUA ${ROUND_INFO[nextRound].short} →`}
            </button>
          )}

          {revealAnswers && sb.currentQuestion?.answer && (
            <span className="border border-[#ffd166] bg-[#1a1306] px-2 py-1 text-[10px] font-bold text-[#ffd166]">
              ĐÁ: {sb.currentQuestion.answer}
            </span>
          )}
        </>
      );
    }

    if (s.round === 'SPLIT_STEAL') {
      const ss = s.splitSteal.runtime;
      return (
        <>
          <select
            value={ss.championPairId || ''}
            onChange={(e) => void callHost('host:splitStealChampion', { pairId: e.target.value })}
            className="max-w-[140px] border-2 border-[#223863] bg-[#040710] px-2 py-1 text-[10px] font-bold text-white"
          >
            {s.pairs.map((p, idx) => (
              <option key={p.id} value={p.id}>
                #{idx + 1} {p.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void callHost('host:splitStealStart', undefined, 'Mở 60s tranh luận!')}
            className="kahoot-btn kahoot-yellow px-2 py-1 text-[10px] uppercase"
          >
            1. TRANH LUẬN
          </button>
          <button
            type="button"
            onClick={() => void callHost('host:splitStealOpenChoice', undefined, 'Mở chốt bí mật!')}
            className="kahoot-btn kahoot-cyan px-2 py-1 text-[10px] uppercase"
          >
            2. CHỐT
          </button>
          <button
            type="button"
            disabled={!ss.lockedSlots.A || !ss.lockedSlots.B}
            onClick={() => void callHost('host:splitStealReveal', undefined, 'ĐÃ MỞ HỘP!')}
            className="kahoot-btn kahoot-red px-2.5 py-1 text-[10px] uppercase disabled:opacity-40"
          >
            3. MỞ HỘP
          </button>
          <button
            type="button"
            onClick={() => void callHost('host:splitStealReset', undefined, 'Đã reset!')}
            className="border-2 border-[#223863] bg-[#040710] px-2 py-1 text-[10px] font-bold text-slate-300"
            title="Làm lại"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </>
      );
    }

    // FINISHED
    return (
      <button
        type="button"
        onClick={() => void callHost('host:setRound', { round: 'LOBBY' }, 'Quay lại Lobby!')}
        className="kahoot-btn kahoot-cyan px-3 py-1 text-[10px] uppercase"
      >
        ← VỀ LOBBY
      </button>
    );
  };

  return (
    <div
      ref={menusRef}
      className="fixed bottom-2 left-1/2 z-50 w-[calc(100vw-16px)] max-w-[1280px] -translate-x-1/2"
    >
      {/* Inline toast / error badge above dock */}
      {(logMsg || errMsg) && (
        <div className="mb-1 flex justify-center">
          <div
            className={`border-2 px-3 py-0.5 text-[11px] font-bold shadow-[0_3px_0_#040710] ${
              errMsg
                ? 'border-[#ff2e74] bg-[#2a0818] text-[#ff8fb4]'
                : 'border-[#10e58f] bg-[#06241a] text-[#10e58f]'
            }`}
          >
            {errMsg || logMsg}
          </div>
        </div>
      )}

      <div className="arcade-panel-cyan flex flex-wrap items-center gap-1.5 px-2.5 py-2">
        {/* Badge */}
        <span className="flex items-center gap-1 border border-[#10e58f] bg-[#06241a] px-2 py-1 font-pixel text-[9px] uppercase text-[#10e58f]">
          <SlidersHorizontal className="h-3 w-3" /> MC
        </span>

        {/* Round Selector */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowRoundMenu((v) => !v);
              setShowSfxMenu(false);
              setShowMoreMenu(false);
              setShowQuestionList(false);
            }}
            className="flex items-center gap-1 border-2 border-[#ffd166] bg-[#1a1306] px-2.5 py-1 text-[10px] font-extrabold uppercase text-[#ffd166] hover:bg-[#ffd166] hover:text-[#040710]"
          >
            <span>{ROUND_INFO[s.round].short}</span>
            <ChevronDown className="h-3 w-3" />
          </button>
          {showRoundMenu && (
            <div className="arcade-panel-gold absolute bottom-full left-0 z-50 mb-1.5 w-56 space-y-1 p-2">
              <div className="krillion-divider mb-1">CHỌN VÒNG</div>
              {ROUND_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    void callHost('host:setRound', { round: t.id });
                    setShowRoundMenu(false);
                  }}
                  className={`flex w-full items-center justify-between border px-2 py-1 text-left text-[10px] font-bold uppercase ${
                    s.round === t.id
                      ? 'border-[#ffd166] bg-[#ffd166] text-[#050a14]'
                      : 'border-[#223863] bg-[#0a1224] text-slate-200 hover:border-[#00e5ff]'
                  }`}
                >
                  <span>{t.label}</span>
                  {s.round === t.id && <span className="font-pixel text-[8px]">LIVE</span>}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Next Round quick button */}
        {nextRound && (
          <button
            type="button"
            onClick={() => void callHost('host:setRound', { round: nextRound }, `Chuyển sang ${ROUND_INFO[nextRound].short}!`)}
            title={`Chuyển nhanh sang ${ROUND_INFO[nextRound].short}`}
            className="border-2 border-[#00e5ff] bg-[#06182c] px-2 py-1 text-[10px] font-bold uppercase text-[#00e5ff] hover:bg-[#00e5ff] hover:text-[#040710]"
          >
            <ChevronRight className="inline h-3 w-3" />
          </button>
        )}

        <div className="h-5 w-[2px] bg-[#223863]" />

        {/* Context-sensitive round controls */}
        <div className="flex flex-wrap items-center gap-1.5">{renderRoundControls()}</div>

        {/* Right utilities */}
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              void callHost(
                'host:setPaused',
                { paused: !s.paused },
                s.paused ? 'Đã tiếp tục!' : 'Đã tạm dừng!'
              )
            }
            className={`kahoot-btn px-2 py-1 text-[10px] uppercase ${s.paused ? 'kahoot-green' : 'kahoot-red'}`}
            title={s.paused ? 'Tiếp tục' : 'Tạm dừng'}
          >
            {s.paused ? '▶' : '⏸'}
          </button>

          <button
            type="button"
            onClick={() => void callHost('host:skipCutscene', undefined, 'Đã bỏ qua cutscene!')}
            className="kahoot-btn kahoot-yellow px-2 py-1 text-[10px] uppercase"
            title="Bỏ qua cutscene"
          >
            ⏭
          </button>

          {/* Answer peek toggle (only for OBSTACLE / SOULBURN) */}
          {(s.round === 'OBSTACLE' || s.round === 'SOULBURN_FINALE') && (
            <button
              type="button"
              onClick={() => setRevealAnswers((v) => !v)}
              title={revealAnswers ? 'Ẩn đáp án khỏi thanh MC' : 'Hiện nhanh đáp án trên thanh MC'}
              className={`border-2 p-1 ${
                revealAnswers
                  ? 'border-[#ffd166] bg-[#1a1306] text-[#ffd166]'
                  : 'border-[#223863] bg-[#040710] text-slate-300 hover:border-[#00e5ff]'
              }`}
            >
              {revealAnswers ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            </button>
          )}

          {/* Soundboard popover */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowSfxMenu((v) => !v);
                setShowRoundMenu(false);
                setShowMoreMenu(false);
                setShowQuestionList(false);
              }}
              title="Soundboard"
              className="border-2 border-[#223863] bg-[#040710] p-1 text-slate-200 hover:border-[#ffd166] hover:text-[#ffd166]"
            >
              <Volume2 className="h-3.5 w-3.5" />
            </button>
            {showSfxMenu && (
              <div className="arcade-panel-gold absolute bottom-full right-0 z-50 mb-1.5 grid w-52 grid-cols-2 gap-1 p-2">
                <div className="krillion-divider col-span-2 mb-0.5">SOUNDBOARD</div>
                {(
                  [
                    { sfx: 'drumroll' as GameSfxId, label: '🥁 TRỐNG' },
                    { sfx: 'applause' as GameSfxId, label: '👏 VỖ TAY' },
                    { sfx: 'gasp' as GameSfxId, label: '😱 GASP' },
                    { sfx: 'rimshot' as GameSfxId, label: '🥁 XÈNG' },
                    { sfx: 'airhorn' as GameSfxId, label: '📯 HORN' },
                    { sfx: 'heartbeat' as GameSfxId, label: '💓 TIM' },
                  ] as const
                ).map((b) => (
                  <button
                    key={b.sfx}
                    type="button"
                    onClick={() => void callHost('host:playSfx', { sfx: b.sfx })}
                    className="border border-[#223863] bg-[#0a1224] px-2 py-1 text-[10px] font-bold text-slate-200 hover:border-[#ffd166] hover:text-[#ffd166]"
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* More menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowMoreMenu((v) => !v);
                setShowRoundMenu(false);
                setShowSfxMenu(false);
                setShowQuestionList(false);
              }}
              title="Thêm tùy chọn MC"
              className="border-2 border-[#223863] bg-[#040710] p-1 text-slate-200 hover:border-[#00e5ff] hover:text-[#00e5ff]"
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </button>
            {showMoreMenu && (
              <div className="arcade-panel absolute bottom-full right-0 z-50 mb-1.5 w-52 space-y-1 p-2">
                <div className="krillion-divider mb-1">TIỆN ÍCH MC</div>
                <button
                  type="button"
                  disabled={!s.undoCount}
                  onClick={() => {
                    void callHost('host:undo', undefined, 'Đã hoàn tác!');
                    setShowMoreMenu(false);
                  }}
                  className="flex w-full items-center gap-1.5 border border-[#ffd166]/60 bg-[#1a1306] px-2 py-1 text-[10px] font-bold uppercase text-[#ffd166] disabled:opacity-40"
                >
                  <Undo2 className="h-3 w-3" /> UNDO{s.undoCount ? ` (${s.undoCount})` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void callHost('host:botSeed', { count: 6 }, 'Đã thêm 6 cặp bot!');
                    setShowMoreMenu(false);
                  }}
                  className="flex w-full items-center gap-1.5 border border-[#00e5ff]/60 bg-[#071626] px-2 py-1 text-[10px] font-bold uppercase text-[#00e5ff]"
                >
                  <Users className="h-3 w-3" /> +6 CẶP BOT
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void callHost('host:botToggle', { run: !s.botRunning });
                    setShowMoreMenu(false);
                  }}
                  className={`flex w-full items-center gap-1.5 border px-2 py-1 text-[10px] font-bold uppercase ${
                    s.botRunning
                      ? 'border-[#ff2e74] bg-[#ff2e74] text-white'
                      : 'border-[#10e58f] text-[#10e58f]'
                  }`}
                >
                  {s.botRunning ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  {s.botRunning ? 'DỪNG BOT' : 'CHẠY BOT'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void callHost('host:sendDiscordLeaderboard', undefined, 'Đã bắn BXH Discord!');
                    setShowMoreMenu(false);
                  }}
                  className="flex w-full items-center gap-1.5 border border-[#8b5cf6] bg-[#1e1236] px-2 py-1 text-[10px] font-bold uppercase text-[#c4b5fd]"
                >
                  <Send className="h-3 w-3" /> BẮN DISCORD
                </button>
                <a
                  href="/control"
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center gap-1.5 border border-[#223863] bg-[#040710] px-2 py-1 text-[10px] font-bold uppercase text-slate-200 hover:border-[#00e5ff]"
                >
                  <Bot className="h-3 w-3" /> MỞ ADMIN ĐẦY ĐỦ ↗
                </a>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-1.5 border border-[#ff2e74]/70 bg-[#2a0818] px-2 py-1 text-[10px] font-bold uppercase text-[#ff8fb4]"
                >
                  <Lock className="h-3 w-3" /> KHÓA MC
                </button>
              </div>
            )}
          </div>

          {/* Collapse / Hide dock */}
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            title="Thu gọn thanh điều khiển MC"
            className="border-2 border-[#223863] bg-[#040710] p-1 text-slate-300 hover:border-white hover:text-white"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
