import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, ChevronDown, ChevronRight, Eye, Play, RefreshCw, RotateCcw, Send, Square, Trash2, Undo2, Users } from 'lucide-react';
import {
  FACTION_INFO,
  ROUND_INFO,
  ROUND_ORDER_LIST,
  type ClientGameState,
  type FactionId,
  type GameSfxId,
  type RoundType,
  type SoulburnTier,
} from '../../../shared/types';
import { emitWithAck, getSocket } from '../lib/socket';
import { E7Icon, HeroAvatar, rankIndexToIcon } from '../components/E7Assets';
import { CountdownHUD } from '../components/CountdownHUD';
import { SoulburnMediaBox } from '../components/SoulburnMediaBox';

const PIN_KEY = 'orbis_host_pin_v1';

const ROUND_TABS = ROUND_ORDER_LIST.map((id) => ({ id, label: ROUND_INFO[id].short }));

export function HostPage() {
  const [pin, setPin] = useState(sessionStorage.getItem(PIN_KEY) || '');
  const [authed, setAuthed] = useState(false);
  const [state, setState] = useState<ClientGameState | null>(null);
  const [logMsg, setLogMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const flashTimerRef = useRef<number | null>(null);
  const errTimerRef = useRef<number | null>(null);
  const [webhookInput, setWebhookInput] = useState('');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [customScores, setCustomScores] = useState<Record<string, string>>({});
  const [survivalOverrideText, setSurvivalOverrideText] = useState('');
  const [showRoundMenu, setShowRoundMenu] = useState(false);
  const [showBotMenu, setShowBotMenu] = useState(false);
  const roundMenuRef = useRef<HTMLDivElement | null>(null);
  const botMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showRoundMenu && !showBotMenu) return;
    const onDocClick = (e: MouseEvent) => {
      if (roundMenuRef.current && !roundMenuRef.current.contains(e.target as Node)) {
        setShowRoundMenu(false);
      }
      if (botMenuRef.current && !botMenuRef.current.contains(e.target as Node)) {
        setShowBotMenu(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [showRoundMenu, showBotMenu]);

  useEffect(() => {
    const socket = getSocket();
    const onState = (s: ClientGameState) => { setState(s); setRoomCodeInput((prev) => prev || s.roomCode); };
    const syncHostAuth = () => {
      const saved = sessionStorage.getItem(PIN_KEY);
      if (saved) emitWithAck('host:auth', { pin: saved }).then((res) => { if (res.ok) setAuthed(true); });
    };
    socket.on('state:update', onState);
    socket.on('connect', syncHostAuth);
    syncHostAuth();
    return () => {
      socket.off('state:update', onState);
      socket.off('connect', syncHostAuth);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      if (errTimerRef.current) window.clearTimeout(errTimerRef.current);
    };
  }, []);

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

  const callHost = async <T = undefined,>(event: string, payload?: unknown, okText?: string) => {
    let res = await emitWithAck<T>(event, payload);
    if (!res.ok && res.error === 'No host auth.') {
      const saved = sessionStorage.getItem(PIN_KEY);
      if (saved) {
        const reauth = await emitWithAck('host:auth', { pin: saved });
        if (reauth.ok) res = await emitWithAck<T>(event, payload);
      }
    }
    if (!res.ok) flash(res.error || `Lỗi: ${event}`, true);
    else if (okText) flash(okText);
    return res;
  };

  const timerInfo = useMemo(() => {
    if (!state) return { endsAt: null, startedAt: null, durationSec: null };
    if (state.round === 'QUIZ') return { endsAt: state.quiz.runtime.endsAt, startedAt: state.quiz.runtime.startedAt, durationSec: state.quiz.question?.timeLimitSec ?? 18 };
    if (state.round === 'OBSTACLE') return { endsAt: state.obstacle?.endsAt ?? null, startedAt: state.obstacle?.startedAt ?? null, durationSec: state.obstacle?.durationSec ?? 25 };
    if (state.round === 'TERRITORY') return { endsAt: state.territory.runtime.endsAt, startedAt: state.territory.runtime.startedAt, durationSec: state.territory.blitzDurationSec };
    if (state.round === 'VIDEO_RUSH') return { endsAt: state.videoRush.runtime.endsAt, startedAt: state.videoRush.runtime.startedAt, durationSec: state.videoRush.item?.durationSec ?? 22 };
    if (state.round === 'BOMB_PASS') return { endsAt: state.bombPass.runtime.endsAt, startedAt: state.bombPass.runtime.startedAt, durationSec: state.bombPass.durationSec };
    if (state.round === 'GREED_FEAST') return { endsAt: state.greedFeast.runtime.endsAt, startedAt: state.greedFeast.runtime.startedAt, durationSec: state.greedFeast.runtime.durationSec ?? state.greedFeast.discussDurationSec };
    if (state.round === 'GLASS_BRIDGE') return { endsAt: state.survivalCircle.runtime.turnEndsAt, startedAt: state.survivalCircle.runtime.turnStartedAt, durationSec: state.survivalCircle.runtime.turnDurationSec };
    if (state.round === 'SOULBURN_FINALE') return { endsAt: state.soulburnFinale.runtime.endsAt, startedAt: state.soulburnFinale.runtime.startedAt, durationSec: state.soulburnFinale.runtime.durationSec ?? 12 };
    if (state.round === 'SPLIT_STEAL') return { endsAt: state.splitSteal.runtime.endsAt, startedAt: state.splitSteal.runtime.startedAt, durationSec: state.splitSteal.config.debateDurationSec };
    return { endsAt: null, startedAt: null, durationSec: null };
  }, [state]);

  if (!authed || !state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050a14] p-4">
        <form onSubmit={async (e) => { e.preventDefault(); const r = await emitWithAck('host:auth', { pin: pin.trim() }); if (!r.ok) return flash(r.error || 'Sai PIN.', true); sessionStorage.setItem(PIN_KEY, pin.trim()); setAuthed(true); }} className="arcade-panel-pink w-full max-w-sm p-6 text-center">
          <E7Icon id="legend" size={48} />
          <h1 className="pixel-glitch-sm mt-2 font-display text-2xl font-bold uppercase">MC TERMINAL</h1>
          <p className="mt-1 text-xs text-slate-400">Nhập mã PIN điều khiển MC để tiếp tục.</p>
          <input type="password" value={pin} onChange={(e) => setPin(e.target.value)} placeholder="Nhập PIN MC..." autoFocus className="mt-4 w-full border-2 border-[#223863] bg-[#040710] px-4 py-3 text-center font-pixel text-xl text-[#ffd166] outline-none focus:border-[#00e5ff]" />
          <button type="submit" className="kahoot-btn kahoot-red mt-4 w-full py-3 text-sm uppercase">ĐĂNG NHẬP</button>
          <Link to="/" className="mt-3 inline-block text-xs text-[#00e5ff] hover:underline">← TRANG CHỦ</Link>
        </form>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-[#050a14] pb-8 text-white">
      <header className="sticky top-0 z-30 border-b-2 border-[#223863] bg-[#040710] px-4 pb-2.5 pt-3.5">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <E7Icon id="arky" size={22} />
            <div>
              <div className="font-pixel text-[11px] text-[#ffd166]">MC // #{state.roomCode}</div>
              <div className="text-[10px] text-slate-400">{state.connectedPlayerCount} hero • {state.pairs.length} cặp</div>
            </div>
          </div>

          {/* Compact Round Selector Dropdown + Next Round Button */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div ref={roundMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setShowRoundMenu((v) => !v)}
                className="flex items-center gap-1.5 border-2 border-[#ffd166] bg-[#1a1306] px-3 py-1 text-[10px] font-extrabold uppercase text-[#ffd166] hover:bg-[#ffd166] hover:text-[#040710]"
              >
                <span>🎮 {ROUND_INFO[state.round].short}</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {showRoundMenu && (
                <div className="arcade-panel-gold absolute left-0 top-full z-50 mt-1 w-60 space-y-1 p-2">
                  <div className="krillion-divider mb-1">CHỌN VÒNG THI</div>
                  {ROUND_TABS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        void callHost('host:setRound', { round: t.id });
                        setShowRoundMenu(false);
                      }}
                      className={`flex w-full items-center justify-between border px-2.5 py-1.5 text-left text-[11px] font-bold uppercase ${
                        state.round === t.id
                          ? 'border-[#ffd166] bg-[#ffd166] text-[#050a14]'
                          : 'border-[#223863] bg-[#0a1224] text-slate-200 hover:border-[#00e5ff]'
                      }`}
                    >
                      <span>{t.label}</span>
                      {state.round === t.id && <span className="font-pixel text-[8px]">LIVE</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {(() => {
              const idx = ROUND_ORDER_LIST.indexOf(state.round);
              const nextR: RoundType | null = idx >= 0 && idx + 1 < ROUND_ORDER_LIST.length ? ROUND_ORDER_LIST[idx + 1] : null;
              return nextR ? (
                <button
                  type="button"
                  onClick={() => callHost('host:setRound', { round: nextR }, `Chuyển sang ${ROUND_INFO[nextR].short}!`)}
                  className="kahoot-btn kahoot-cyan flex items-center gap-1 px-2.5 py-1 text-[10px] uppercase"
                >
                  <span>QUA {ROUND_INFO[nextR].short}</span>
                  <ChevronRight className="h-3 w-3" />
                </button>
              ) : null;
            })()}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div ref={botMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setShowBotMenu((v) => !v)}
                className={`flex items-center gap-1 border px-2 py-1 text-[10px] font-bold uppercase ${
                  state.botRunning
                    ? 'border-[#ff2e74] bg-[#ff2e74] text-white'
                    : 'border-[#223863] bg-[#071626] text-slate-300 hover:border-[#00e5ff] hover:text-[#00e5ff]'
                }`}
              >
                <Bot className="h-3 w-3" /> {state.botRunning ? 'BOT ON' : 'TEST BOT'}
                <ChevronDown className="h-3 w-3" />
              </button>
              {showBotMenu && (
                <div className="arcade-panel absolute right-0 top-full z-50 mt-1 w-48 space-y-1.5 p-2">
                  <div className="krillion-divider">GIẢ LẬP TEST</div>
                  <button
                    type="button"
                    onClick={() => { void callHost('host:botSeed', { count: 6 }, 'Đã thêm 6 cặp bot (12 hero)!'); setShowBotMenu(false); }}
                    className="flex w-full items-center gap-1.5 border border-[#00e5ff] bg-[#071626] px-2.5 py-1.5 text-[10px] font-bold text-[#00e5ff]"
                  >
                    <Users className="h-3 w-3" /> +6 CẶP BOT
                  </button>
                  <button
                    type="button"
                    onClick={() => { void callHost('host:botSeed', { count: 15 }, 'Đã thêm đủ 15 cặp bot (30 hero)!'); setShowBotMenu(false); }}
                    className="flex w-full items-center gap-1.5 border border-[#ffd166] bg-[#ffd166]/10 px-2.5 py-1.5 text-[10px] font-bold text-[#ffd166]"
                  >
                    <Users className="h-3 w-3" /> +15 CẶP (30 HERO)
                  </button>
                  <button
                    type="button"
                    onClick={() => { void callHost('host:botToggle', { run: !state.botRunning }); setShowBotMenu(false); }}
                    className={`flex w-full items-center gap-1.5 border px-2.5 py-1.5 text-[10px] font-bold uppercase ${
                      state.botRunning ? 'border-[#ff2e74] bg-[#ff2e74] text-white' : 'border-[#10e58f] text-[#10e58f]'
                    }`}
                  >
                    {state.botRunning ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    {state.botRunning ? 'DỪNG BOT' : 'CHẠY BOT TỰ ĐỘNG'}
                  </button>
                </div>
              )}
            </div>
            <button onClick={() => callHost('host:reloadContent', undefined, 'Reload OK!')} title="Nạp lại câu hỏi từ JSON" className="flex items-center gap-1 border border-[#223863] px-2 py-1 text-[10px] font-bold hover:border-[#00e5ff]">
              <RefreshCw className="h-3 w-3" /> JSON
            </button>
            <a href="/broadcast" target="_blank" rel="noreferrer" className="border border-[#00e5ff] bg-[#00e5ff]/10 px-2 py-1 text-[10px] font-bold text-[#00e5ff]">STAGE ↗</a>
            <Link to="/rehearsal" className="border border-[#ffd166] bg-[#ffd166]/10 px-2 py-1 text-[10px] font-bold text-[#ffd166]">PREVIEW ↗</Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-3 py-3 sm:px-5">
        {timerInfo.endsAt && (
          <CountdownHUD
            endsAt={timerInfo.endsAt}
            startedAt={timerInfo.startedAt}
            durationSec={timerInfo.durationSec}
            serverTime={state.serverTime}
            label="ĐỒNG HỒ ĐANG CHẠY"
            size="compact"
            className="mb-2.5"
          />
        )}
        {logMsg && <div className="mb-2.5 border border-[#10e58f] bg-[#10e58f]/15 px-3 py-1.5 text-xs font-bold text-[#10e58f]">{logMsg}</div>}
        {errMsg && <div className="mb-2.5 border border-[#ff2e74] bg-[#ff2e74]/15 px-3 py-1.5 text-xs font-bold text-white">{errMsg}</div>}

        <div className="mb-2.5 flex flex-wrap items-center gap-1.5 border-2 border-[#223863] bg-[#040710] px-2.5 py-2">
          <span className="mr-1 font-pixel text-[9px] uppercase text-[#00e5ff]">SOUNDBOARD:</span>
          {(
            [
              { sfx: 'drumroll' as GameSfxId, label: '🥁 TRỐNG DỒN' },
              { sfx: 'applause' as GameSfxId, label: '👏 VỖ TAY' },
              { sfx: 'gasp' as GameSfxId, label: '😱 GASP' },
              { sfx: 'rimshot' as GameSfxId, label: '🥁 TÙNG XÈNG' },
              { sfx: 'airhorn' as GameSfxId, label: '📯 AIRHORN' },
              { sfx: 'heartbeat' as GameSfxId, label: '💓 TIM ĐẬP' },
            ] as const
          ).map((btn) => (
            <button
              key={btn.sfx}
              type="button"
              onClick={() => callHost('host:playSfx', { sfx: btn.sfx })}
              className="arcade-btn-hover border border-[#223863] bg-[#0a1224] px-2 py-1 text-[10px] font-bold uppercase text-slate-200 hover:border-[#ffd166] hover:text-[#ffd166]"
            >
              {btn.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => callHost('host:setPaused', { paused: !state.paused }, state.paused ? 'Đã tiếp tục trò chơi!' : 'Đã tạm dừng vòng chơi!')}
            className={`kahoot-btn ml-auto px-2.5 py-1 text-[10px] uppercase ${state.paused ? 'kahoot-green' : 'kahoot-red'}`}
          >
            {state.paused ? '▶ TIẾP TỤC' : '⏸ TẠM DỪNG'}
          </button>
          <button
            type="button"
            onClick={() => callHost('host:skipCutscene', undefined, 'Đã bỏ qua cutscene!')}
            className="kahoot-btn kahoot-yellow px-2.5 py-1 text-[10px] uppercase"
          >
            ⏭ BỎ QUA CUTSCENE
          </button>
        </div>
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-8">
            {state.round === 'LOBBY' && (
              <div className="arcade-panel space-y-3 p-5">
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => { if (confirm('Nạp lại toàn bộ cặp đăng ký sẵn từ roster.json? (Sẽ xóa dữ liệu test/bot hiện tại)')) callHost('host:loadRoster', { replace: true }, 'Đã nạp danh sách đăng ký!'); }} className="kahoot-btn kahoot-cyan px-3 py-2 text-xs uppercase">NẠP ROSTER ĐĂNG KÝ</button>
                  <button onClick={() => callHost('host:summonPair')} className="kahoot-btn kahoot-yellow px-3 py-2 text-xs uppercase">QUAY SUMMON</button>
                  <button onClick={() => callHost('host:assignFactions', { mode: 'snake' }, 'Đã chia 2 phe!')} className="kahoot-btn kahoot-red px-3 py-2 text-xs uppercase">CHIA 2 PHE</button>
                  <button onClick={() => { if (confirm('Reset điểm?')) callHost('host:resetGame', { keepPlayersAndPairs: true }, 'Đã reset!'); }} className="border border-[#ff2e74] px-3 py-2 text-xs font-bold text-[#ff2e74]">RESET ĐIỂM</button>
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <input value={roomCodeInput} onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())} className="border-2 border-[#223863] bg-[#040710] px-3 py-2 text-xs font-bold text-[#ffd166]" />
                  <input value={webhookInput} onChange={(e) => setWebhookInput(e.target.value)} placeholder="Discord Webhook URL" className="border-2 border-[#223863] bg-[#040710] px-3 py-2 text-xs sm:col-span-2" />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button onClick={() => callHost('host:roomConfig', { roomCode: roomCodeInput, webhookUrl: webhookInput || undefined }, 'Đã lưu!')} className="border border-[#00e5ff] px-3 py-1.5 text-xs font-bold text-[#00e5ff]">LƯU</button>
                  <button onClick={() => callHost('host:sendDiscordLeaderboard', undefined, 'Đã bắn BXH!')} className="kahoot-btn kahoot-violet flex items-center gap-1 px-3 py-1.5 text-xs uppercase"><Send className="h-3 w-3" /> BẮN DISCORD</button>
                  <span className={`border px-2 py-1 text-[10px] font-bold uppercase ${state.webhookConfigured ? 'border-[#10e58f] bg-[#10e58f]/10 text-[#10e58f]' : 'border-[#223863] bg-[#040710] text-slate-400'}`}>
                    {state.webhookConfigured ? 'WEBHOOK: ĐÃ CẤU HÌNH ✓' : 'WEBHOOK: CHƯA GẮN'}
                  </span>
                </div>
              </div>
            )}

            {state.round === 'QUIZ' && (
              <div className="arcade-panel space-y-3 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  {state.quiz.runtime.questionIndex + 1 < (state.hostContentLists?.quiz.length ?? 0) ? (
                    <button
                      disabled={state.quiz.runtime.status === 'OPEN'}
                      onClick={() => callHost('host:quizSelect', { index: state.quiz.runtime.questionIndex + 1 })}
                      className="kahoot-btn kahoot-green px-4 py-2 text-xs uppercase disabled:opacity-45"
                    >
                      CÂU TIẾP (#{state.quiz.runtime.questionIndex + 2}) →
                    </button>
                  ) : (
                    <button
                      disabled={state.quiz.runtime.status === 'OPEN'}
                      onClick={() => callHost('host:setRound', { round: 'OBSTACLE' }, 'Chuyển sang Vòng 2: Ô Chữ!')}
                      className="kahoot-btn kahoot-cyan px-4 py-2 text-xs uppercase disabled:opacity-45"
                    >
                      QUA VÒNG 2 (Ô CHỮ) →
                    </button>
                  )}
                  <button
                    disabled={state.quiz.runtime.status === 'OPEN'}
                    onClick={() => callHost('host:quizOpen')}
                    className="kahoot-btn kahoot-yellow px-4 py-2 text-xs uppercase disabled:opacity-45"
                  >
                    CHẠY LẠI
                  </button>
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    Tự động tính giờ khi chọn câu &amp; tự tiết lộ đáp án khi hết giờ
                  </span>
                </div>
                <div className="grid gap-1.5">
                  {state.hostContentLists?.quiz.map((q, idx) => (
                    <button key={q.id} onClick={() => callHost('host:quizSelect', { index: idx })} className={`border px-3 py-2 text-left text-xs ${state.quiz.runtime.questionIndex === idx ? 'border-[#ffd166] bg-[#ffd166]/15' : 'border-[#223863] bg-[#040710]'}`}>
                      #{idx + 1}: {q.prompt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {state.round === 'OBSTACLE' && state.obstacle && (
              <div className="arcade-panel space-y-3 p-4">
                <div className="krillion-divider">R2 // VƯỢT CHƯỚNG NGẠI VẬT</div>

                <div className="flex flex-wrap gap-1.5">
                  {state.hostContentLists?.obstacles.map((o, idx) => (
                    <button
                      key={o.id}
                      onClick={() => callHost('host:obstacleSelect', { index: idx }, `Đã chọn: ${o.title}`)}
                      className={`border px-3 py-1.5 text-xs font-bold ${
                        state.obstacle?.puzzleIndex === idx ? 'border-[#ffd166] bg-[#ffd166]/20 text-[#ffd166]' : 'border-[#223863] bg-[#040710] text-slate-300'
                      }`}
                    >
                      #{idx + 1}: {o.title}
                    </button>
                  ))}
                </div>

                {state.obstacle.activeBuzz && (
                  <div className="arcade-panel-pink flex flex-wrap items-center justify-between gap-3 p-3">
                    <div>
                      <div className="text-[10px] font-bold uppercase text-[#ffd166]">🔔 CHUÔNG CHƯỚNG NGẠI VẬT!</div>
                      <div className="font-display text-lg font-bold text-white">
                        {state.obstacle.activeBuzz.pairName}: "{state.obstacle.activeBuzz.answerText || '(trả lời voice)'}"
                      </div>
                      <div className="text-[11px] font-bold text-slate-300">
                        Từ khóa đúng: <strong className="text-[#10e58f]">{state.obstacle.mainKeyword}</strong>{' '}
                        {state.obstacle.activeBuzz.autoMatched && <span className="bg-[#10e58f] px-1.5 text-[#040710]">AUTO-KHỚP ✓</span>}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => callHost('host:obstacleJudgeBuzz', { correct: true }, 'Chính xác! Lật toàn bộ CNV!')} className="kahoot-btn kahoot-green px-4 py-2 text-xs uppercase">ĐÚNG (+{state.obstacle.currentBonusPoints})</button>
                      <button onClick={() => callHost('host:obstacleJudgeBuzz', { correct: false }, 'Sai! Khóa chuông đội này!')} className="kahoot-btn kahoot-red px-4 py-2 text-xs uppercase">SAI</button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-300">
                    Từ khóa trung tâm: <strong className="text-[#ffd166]">{state.obstacle.mainKeyword}</strong> ({state.obstacle.mainKeywordLength} chữ • thưởng hiện tại +{state.obstacle.currentBonusPoints} SS)
                  </div>
                </div>

                <div className="space-y-2">
                  {state.obstacle.rows.map((r) => (
                    <div key={r.id} className="border border-[#223863] bg-[#040710] p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-[#ffd166]">Hàng #{r.rowIndex + 1} ({r.letterCount} chữ):</span>{' '}
                          <strong className="text-[#10e58f]">{r.answer}</strong>{' '}
                          <span className="text-slate-400">[{r.status} • {r.submittedPairIds.length} nộp]</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => callHost('host:obstacleOpenRow', { rowIndex: r.rowIndex })} className="bg-[#ffd166] px-2.5 py-1 font-bold text-[#050a14]">
                            {r.status === 'OPEN' ? 'ĐANG CHẠY...' : 'MỞ & TÍNH GIỜ'}
                          </button>
                        </div>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-300">{r.question}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {state.round === 'TERRITORY' && (
              <div className="arcade-panel space-y-3 p-5">
                <div className="krillion-divider">
                  R3 // ĐẠI CHIẾN ĐỊA HÌNH {state.territory.cols}×{state.territory.rows} ({state.territory.cols * state.territory.rows} Ô — {state.territory.blitzDurationSec}S)
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => callHost('host:assignFactions', { mode: 'snake' }, 'Đã chia cân bằng 2 phe!')} disabled={state.territory.runtime.phase === 'BLITZ'} className="kahoot-btn kahoot-cyan px-4 py-2.5 text-xs uppercase disabled:opacity-45">CHIA CÂN 2 PHE</button>
                  <button onClick={() => callHost('host:territoryStart', undefined, `Bắt đầu Blitz ${state.territory.blitzDurationSec}s (${state.territory.cols * state.territory.rows} ô)!`)} disabled={state.territory.runtime.phase === 'BLITZ'} className="kahoot-btn kahoot-green px-5 py-2.5 text-xs uppercase disabled:opacity-45">
                    {state.territory.runtime.phase === 'BLITZ' ? '⏳ ĐANG CHẠY ĐỊA HÌNH...' : `BẮT ĐẦU ${state.territory.blitzDurationSec}S LIÊN TỤC`}
                  </button>
                </div>
                <div className="text-xs text-slate-300">
                  Trạng thái: <strong className="text-[#ffd166]">{state.territory.runtime.phase}</strong> • Số pha tô gần nhất: {state.territory.runtime.feed.length} • 20 giây cuối tự động kích hoạt FRENZY (+1 ô bonus)!
                </div>
              </div>
            )}

            {state.round === 'VIDEO_RUSH' && (
              <div className="arcade-panel space-y-3 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  {state.videoRush.runtime.itemIndex + 1 < (state.hostContentLists?.videoRush.length ?? 0) && (
                    <button
                      onClick={() => callHost('host:videoSelect', { index: state.videoRush.runtime.itemIndex + 1 })}
                      className="kahoot-btn kahoot-green px-4 py-2 text-xs uppercase"
                    >
                      CÂU TIẾP (#{state.videoRush.runtime.itemIndex + 2}) →
                    </button>
                  )}
                  <button onClick={() => callHost('host:videoStart')} className="kahoot-btn kahoot-yellow px-4 py-2 text-xs uppercase">
                    PHÁT LẠI
                  </button>
                  <span className="text-[10px] font-bold uppercase text-slate-400">
                    Tự động tính giờ khi chọn &amp; tự tiết lộ đáp án khi hết giờ
                  </span>
                </div>
                <div className="grid gap-1.5">
                  {state.hostContentLists?.videoRush.map((v, idx) => (
                    <button key={v.id} onClick={() => callHost('host:videoSelect', { index: idx })} className={`border px-3 py-2 text-left text-xs ${state.videoRush.runtime.itemIndex === idx ? 'border-[#ffd166] bg-[#ffd166]/15' : 'border-[#223863] bg-[#040710]'}`}>
                      [{v.revealMode}] {v.title} ({v.durationSec}s)
                    </button>
                  ))}
                </div>
              </div>
            )}

            {state.round === 'BOMB_PASS' && (() => {
              const rt = state.bombPass.runtime;
              const curWave = rt.currentWave ?? 0;
              const totalWaves = rt.totalWaves ?? 5;
              const allDone = rt.phase === 'EXPLODED' && curWave >= totalWaves;
              return (
                <div className="arcade-panel space-y-3 p-4">
                  <div className="krillion-divider">
                    R5 // BOM QUÀ GIÁNG SINH — ĐỢT {curWave || 1}/{totalWaves} ({state.bombPass.durationSec}S)
                  </div>
                  {rt.activeEvent && (
                    <div className="border-2 border-[#ffd166] bg-[#1a1306] px-3 py-2 text-xs font-bold text-[#ffd166]">
                      {rt.activeEvent.title} — <span className="text-slate-200">{rt.activeEvent.subtitle}</span>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => callHost('host:bombStart', undefined, `Đã thả Bom Đợt ${allDone ? 1 : curWave + 1}/${totalWaves}!`)}
                      disabled={rt.phase === 'ACTIVE'}
                      className="kahoot-btn kahoot-red px-5 py-2.5 text-xs uppercase disabled:opacity-45"
                    >
                      {rt.phase === 'ACTIVE'
                        ? `⏳ ĐỢT ${curWave}/${totalWaves} ĐANG ĐẾM NGƯỢC...`
                        : allDone
                        ? '💣 CHƠI LẠI TỪ ĐỢT 1'
                        : `💣 THẢ BOM ĐỢT ${curWave + 1}/${totalWaves}`}
                    </button>
                    {allDone && (
                      <button
                        onClick={() => callHost('host:setRound', { round: 'GREED_FEAST' }, 'Chuyển sang Vòng 6: Bàn Tiệc!')}
                        className="kahoot-btn kahoot-cyan px-4 py-2.5 text-xs uppercase"
                      >
                        QUA VÒNG 6 (BÀN TIỆC) →
                      </button>
                    )}
                  </div>
                  <div className="text-xs text-slate-300">
                    Trạng thái: <strong className="text-[#ffd166]">{rt.phase}</strong> •
                    Số bom đang hoạt động: <strong className="text-[#ff2e74]">{(rt.bombs ?? []).length}</strong> •
                    Số lần chuyền: <strong className="text-[#10e58f]">{rt.passCount}</strong>
                  </div>
                </div>
              );
            })()}

            {state.round === 'GREED_FEAST' && (() => {
              const gf = state.greedFeast;
              const rt = gf.runtime;
              const roundNum = Math.min(rt.currentRound + 1, gf.totalRounds);
              const isRunning = rt.phase === 'DISCUSS' || rt.phase === 'LOCK';
              return (
                <div className="arcade-panel space-y-3 p-4">
                  <div className="krillion-divider">
                    R6 // BÀN TIỆC THAM LAM — HIỆP {roundNum}/{gf.totalRounds} (NỒI {rt.pot} SS • {gf.discussDurationSec}S THƯƠNG LƯỢNG)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      disabled={isRunning}
                      onClick={() => callHost('host:greedStart', undefined, '🍗 Đã mở Hiệp 1/4 Bàn Tiệc Tham Lam!')}
                      className="kahoot-btn kahoot-yellow px-4 py-2 text-xs uppercase disabled:opacity-45"
                    >
                      {isRunning ? '⏳ ĐANG CHẠY TỰ ĐỘNG...' : '🍗 BẮT ĐẦU 4 HIỆP'}
                    </button>
                    {rt.phase === 'REVEAL' && (
                      <button
                        onClick={() => callHost('host:greedNext', undefined, 'Chuyển bước tiếp theo!')}
                        className="kahoot-btn kahoot-green px-4 py-2 text-xs uppercase"
                      >
                        {roundNum < gf.totalRounds ? `HIỆP TIẾP (${roundNum + 1}/${gf.totalRounds}) »` : '🏆 KẾT THÚC VÒNG 6'}
                      </button>
                    )}
                  </div>
                  <div className="text-xs text-slate-300">
                    Pha: <strong className="text-[#ffd166]">{rt.phase}</strong> •
                    Ngưỡng nổ: <strong className="text-[#ff2e74]">≥ {rt.explodeThreshold} đội Ăn Tham</strong> •
                    Đã chọn: <strong className="text-[#00e5ff]">{rt.chosenPairIds.length}/{state.pairs.length}</strong> đội
                    <span className="ml-2 text-slate-400">(Tự động chuyển pha khi hết đồng hồ!)</span>
                  </div>
                </div>
              );
            })()}

            {state.round === 'GLASS_BRIDGE' && (() => {
              const sc = state.survivalCircle;
              const rt = sc.runtime;
              const topic = sc.topics[rt.topicIndex] ?? sc.topics[0];
              const activePair = state.pairs.find((p) => p.id === rt.currentTurnPairId);
              const fallbackCandidate =
                rt.liveDraft.trim() ||
                (rt.lastAttempt && rt.lastAttempt.pairId === rt.currentTurnPairId ? rt.lastAttempt.rawInput : '');
              return (
                <div className="arcade-panel-cyan space-y-3 p-4">
                  <div className="krillion-divider">
                    V7 // VÒNG TRÒN SINH TỒN — CHỦ ĐỀ {topic ? `${topic.index}/${sc.topics.length}` : '1/7'} ({topic?.totalItems ?? 0} TƯỚNG)
                  </div>

                  {/* Topic selector + Next Topic */}
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={rt.topicIndex}
                      onChange={(e) =>
                        callHost('host:survivalSelectTopic', { topicIndex: Number(e.target.value) }, `Đã chuyển sang Chủ đề #${Number(e.target.value) + 1}`)
                      }
                      className="min-w-[240px] flex-1 border-2 border-[#223863] bg-[#040710] px-3 py-2 font-display text-xs font-bold text-white outline-none focus:border-[#00e5ff]"
                    >
                      {sc.topics.map((t, idx) => (
                        <option key={t.id} value={idx}>
                          #{t.index} — {t.title} ({t.totalItems} tướng)
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => callHost('host:survivalNextTopic', undefined, 'Đã sang chủ đề tiếp theo!')}
                      className="kahoot-btn kahoot-blue px-3.5 py-2 text-xs uppercase"
                    >
                      CHỦ ĐỀ TIẾP →
                    </button>
                  </div>

                  {/* Minimal Primary Controls: Start/Pause + Reset */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => callHost('host:survivalStartPause')}
                      className={`kahoot-btn px-4 py-2 text-xs uppercase ${
                        rt.phase === 'RUNNING' ? 'kahoot-yellow' : 'kahoot-green'
                      }`}
                    >
                      {rt.phase === 'RUNNING'
                        ? '⏸ TẠM DỪNG'
                        : rt.phase === 'PAUSED'
                        ? '▶ TIẾP TỤC'
                        : '▶ BẮT ĐẦU'}
                    </button>
                    <button
                      onClick={() => callHost('host:survivalReset', undefined, 'Đã reset chủ đề hiện tại!')}
                      className="kahoot-btn kahoot-red px-4 py-2 text-xs uppercase"
                    >
                      ↺ RESET VÒNG
                    </button>
                  </div>

                  {/* Emergency Host Override */}
                  <div className="flex flex-wrap items-center gap-2 border-2 border-dashed border-[#223863] bg-[#040710] p-2.5">
                    <input
                      type="text"
                      value={survivalOverrideText}
                      onChange={(e) => setSurvivalOverrideText(e.target.value)}
                      placeholder={
                        fallbackCandidate
                          ? `Duyệt nhanh: "${fallbackCandidate}" (hoặc nhập tên khác)`
                          : 'Nhập tên duyệt tay (hoặc để trống lấy chữ đội đang gõ)'
                      }
                      className="min-w-[220px] flex-1 border-2 border-[#223863] bg-[#0a1224] px-2.5 py-1.5 text-xs font-bold text-white outline-none focus:border-[#10e58f]"
                    />
                    <button
                      disabled={rt.phase !== 'RUNNING' && rt.phase !== 'PAUSED'}
                      onClick={async () => {
                        const r = await callHost('host:survivalOverride', { label: survivalOverrideText.trim() || undefined });
                        if (r.ok) setSurvivalOverrideText('');
                      }}
                      className="kahoot-btn kahoot-cyan px-3.5 py-1.5 text-xs uppercase disabled:opacity-40"
                    >
                      + CHẤP NHẬN (OVERRIDE)
                    </button>
                  </div>

                  <div className="text-xs text-slate-300">
                    Pha: <strong className="text-[#ffd166]">{rt.phase}</strong> •
                    Đang tới lượt: <strong className="text-[#00e5ff]">{activePair?.name ?? '—'}</strong> •
                    Còn sống: <strong className="text-[#10e58f]">{rt.alivePairIds.length}/{rt.circlePairIds.length}</strong> •
                    Đã gọi: <strong className="text-white">{rt.calledItems.length}/{topic?.totalItems ?? 0}</strong>
                  </div>
                </div>
              );
            })()}

            {state.round === 'SOULBURN_FINALE' && (() => {
              const sb = state.soulburnFinale;
              const rt = sb.runtime;
              const q = sb.currentQuestion;
              const doneIds = new Set(rt.completedTurns.map((t) => t.pairId));
              const nextUnplayed = state.pairs.find((p) => !doneIds.has(p.id));
              const activePair = state.pairs.find((p) => p.id === rt.activePairId);
              const curTier = (rt.pack[rt.currentSlotIndex] ?? 400) as SoulburnTier;
              const curHalf = Math.round(curTier / 2);
              const curSlotResult = rt.slotResults[rt.currentSlotIndex];
              const otherPairs = state.pairs.filter((p) => p.id !== rt.activePairId);
              const canOpenSteal =
                rt.phase === 'JUDGED' &&
                curSlotResult?.verdict === 'WRONG' &&
                !curSlotResult?.steal &&
                otherPairs.length > 0;
              const wasSoulburn = Boolean(curSlotResult?.soulburn ?? rt.soulburnArmed);

              return (
                <div className="arcade-panel space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="krillion-divider">R8 // VỀ ĐÍCH — KHẮC ẤN SOULBURN (CÓ CƯỚP ĐIỂM)</div>
                    <div className="text-[11px] text-slate-400">
                      Kho câu còn: 200(<strong className="text-emerald-300">{sb.remainingByTier[200]}</strong>) • 400(<strong className="text-sky-300">{sb.remainingByTier[400]}</strong>) • 600(<strong className="text-fuchsia-300">{sb.remainingByTier[600]}</strong>)
                    </div>
                  </div>

                  {/* Step 1: Select Pair + Undo + Reset */}
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={rt.activePairId || ''}
                      onChange={(e) => e.target.value && callHost('host:soulburnSelectPair', { pairId: e.target.value }, 'Đã mời đội lên sàn!')}
                      className="flex-1 min-w-[200px] border-2 border-[#223863] bg-[#040710] px-3 py-2 text-sm text-white"
                    >
                      <option value="">-- Chọn đội lên sàn Về Đích --</option>
                      {state.pairs.map((p) => (
                        <option key={p.id} value={p.id}>
                          {doneIds.has(p.id) ? '✓ ' : ''}{p.name} ({p.score} SS){rt.soulburnUsedByPair?.[p.id] ? ' [Đã SB]' : ''}
                        </option>
                      ))}
                    </select>
                    {nextUnplayed && (
                      <button
                        onClick={() => callHost('host:soulburnSelectPair', { pairId: nextUnplayed.id }, `Mời ${nextUnplayed.name} lên sàn!`)}
                        className="kahoot-btn kahoot-cyan px-3 py-2 text-xs uppercase"
                      >
                        MỜI TIẾP: {nextUnplayed.name.slice(0, 14)}
                      </button>
                    )}
                    <button
                      disabled={!state.undoCount}
                      title={state.lastUndoLabel ? `Hoàn tác: ${state.lastUndoLabel}` : 'Chưa có thao tác để hoàn tác'}
                      onClick={() => callHost('host:undo', undefined, 'Đã hoàn tác!')}
                      className={`flex items-center gap-1 border-2 px-2.5 py-2 text-[11px] font-bold uppercase ${
                        state.undoCount
                          ? 'border-[#ffd166] bg-[#1a1306] text-[#ffd166] hover:bg-[#ffd166]/20'
                          : 'cursor-not-allowed border-[#223863] bg-[#040710] text-slate-600'
                      }`}
                    >
                      <Undo2 className="h-3.5 w-3.5" /> UNDO{state.undoCount ? ` (${state.undoCount})` : ''}
                    </button>
                    <button
                      onClick={() => callHost('host:soulburnReset', undefined, 'Đã reset R8!')}
                      className="border border-rose-500/40 px-2.5 py-2 text-[11px] font-bold text-rose-300 hover:bg-rose-500/15"
                    >
                      RESET R8
                    </button>
                  </div>

                  {activePair && (
                    <div
                      className={`space-y-3 border-2 bg-[#040710] p-3 ${
                        rt.soulburnArmed ? 'border-[#00e5ff] shadow-[0_0_20px_rgba(0,229,255,0.3)]' : 'border-cyan-400/30'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          Đang thi: <strong className="text-cyan-300">{activePair.name}</strong> • Trạng thái:{' '}
                          <strong className="text-amber-300">{rt.phase}</strong> • Gói:{' '}
                          <strong className="text-white">{rt.pack.join(' – ')} SS</strong>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                          {rt.soulburnUsed ? (
                            <span className="border border-[#223863] bg-[#0a1224] px-2 py-0.5 text-slate-400">
                              🔥 Đã dùng Soulburn
                            </span>
                          ) : rt.soulburnArmed ? (
                            <span className="bg-[#00e5ff] px-2 py-0.5 font-pixel text-[9px] text-[#040710]">
                              🔥 SOULBURN ĐANG BẬT (+200% / -50%)
                            </span>
                          ) : (
                            <span className="border border-[#00e5ff]/50 bg-[#04182b] px-2 py-0.5 text-sky-300">
                              ✨ Còn 1 lượt Soulburn
                            </span>
                          )}
                          {(rt.soulburnUsed || rt.soulburnArmed) && (
                            <button
                              type="button"
                              onClick={() =>
                                callHost('host:soulburnResetUse', { pairId: activePair.id }, 'Đã reset lượt Soulburn!')
                              }
                              className="flex items-center gap-1 border border-[#ffd166]/60 bg-[#1a1306] px-2 py-0.5 text-[10px] font-bold text-[#ffd166] hover:bg-[#ffd166]/20"
                              title="Trả lại 1 lượt Soulburn cho đội đang thi"
                            >
                              <RotateCcw className="h-3 w-3" /> RESET LƯỢT SB
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Prominent Soulburn Banner on Host Panel */}
                      {rt.soulburnArmed && (
                        <div className="animate-urgent-pulse flex flex-wrap items-center justify-between gap-2 border-2 border-[#00e5ff] bg-[#041d33] px-3 py-2 text-xs font-extrabold uppercase">
                          <span className="bg-[#00e5ff] px-2 py-0.5 font-pixel text-[9px] text-[#040710]">
                            🔥 SOULBURN • NGÔI SAO HY VỌNG
                          </span>
                          <span className="text-white">
                            ĐÚNG <span className="text-[#10e58f]">+{curTier * 2} SS</span> // SAI{' '}
                            <span className="text-[#ff2e74]">-{curHalf} SS</span>
                          </span>
                        </div>
                      )}

                      {/* PACK_SELECT Controls */}
                      {rt.phase === 'PACK_SELECT' && (
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap gap-2">
                            <button onClick={() => callHost('host:soulburnSetPack', { pack: [200, 200, 400], confirm: false })} className="border border-emerald-400/50 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-bold text-emerald-300">An Toàn (200-200-400)</button>
                            <button onClick={() => callHost('host:soulburnSetPack', { pack: [200, 400, 600], confirm: false })} className="border border-sky-400/50 bg-sky-500/10 px-2.5 py-1.5 text-xs font-bold text-sky-300">Cân Bằng (200-400-600)</button>
                            <button onClick={() => callHost('host:soulburnSetPack', { pack: [400, 600, 600], confirm: false })} className="border border-fuchsia-400/50 bg-fuchsia-500/10 px-2.5 py-1.5 text-xs font-bold text-fuchsia-300">All-In (400-600-600)</button>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            {rt.pack.map((tier, idx) => (
                              <div key={idx} className="border border-[#223863] p-2 text-center">
                                <div className="text-[10px] font-bold text-slate-400 mb-1">CÂU #{idx + 1}</div>
                                <div className="flex justify-center gap-1">
                                  {([200, 400, 600] as SoulburnTier[]).map((t) => (
                                    <button
                                      key={t}
                                      onClick={() => {
                                        const next = [...rt.pack] as SoulburnTier[];
                                        next[idx] = t;
                                        callHost('host:soulburnSetPack', { pack: next, confirm: false });
                                      }}
                                      className={`px-1.5 py-1 text-[11px] font-bold border ${
                                        tier === t ? 'border-cyan-300 bg-cyan-500/25 text-white' : 'border-[#223863] text-slate-400'
                                      }`}
                                    >
                                      {t}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                          <button
                            onClick={() => callHost('host:soulburnSetPack', { pack: rt.pack, confirm: true }, 'Đã chốt gói câu hỏi!')}
                            className="kahoot-btn kahoot-green w-full py-2 text-xs uppercase"
                          >
                            ✓ CHỐT GÓI ({rt.pack.join(' – ')} SS) & BẮT ĐẦU
                          </button>
                        </div>
                      )}

                      {/* READY Controls */}
                      {rt.phase === 'READY' && (
                        <div className="flex flex-wrap gap-2">
                          {!rt.soulburnUsed && (
                            <button
                              onClick={() => callHost('host:soulburnToggleArm', { armed: !rt.soulburnArmed })}
                              className={`kahoot-btn px-4 py-2 text-xs uppercase ${rt.soulburnArmed ? 'kahoot-red' : 'kahoot-cyan'}`}
                            >
                              {rt.soulburnArmed
                                ? '🔥 TẮT SOULBURN'
                                : `🔥 BẬT SOULBURN CÂU #${rt.currentSlotIndex + 1} (+${curTier * 2} / -${curHalf})`}
                            </button>
                          )}
                          <button
                            onClick={() => callHost('host:soulburnOpen', undefined, 'Đã mở câu hỏi!')}
                            className="kahoot-btn kahoot-yellow flex-1 px-4 py-2 text-xs uppercase"
                          >
                            ▶ MỞ CÂU #{rt.currentSlotIndex + 1} ({curTier} SS • {sb.tierTimeLimitSec[curTier]}s)
                          </button>
                        </div>
                      )}

                      {/* QUESTION_OPEN / LOCKED / STEAL / JUDGED */}
                      {(rt.phase === 'QUESTION_OPEN' || rt.phase === 'LOCKED' || rt.phase === 'STEAL' || rt.phase === 'JUDGED') && q && (
                        <div className="space-y-2.5">
                          <div className="space-y-2 border-2 border-[#223863] bg-[#0a1224] p-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#223863] pb-2">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                                <span className="bg-[#00e5ff] px-2 py-0.5 font-pixel text-[9px] text-[#040710]">
                                  {q.id}
                                </span>
                                <span className="text-cyan-300">
                                  CÂU #{rt.currentSlotIndex + 1} ({q.tier} SS • {q.timeLimitSec}s)
                                  {rt.soulburnArmed ? ' — 🔥 SOULBURN ×2!' : ''}
                                </span>
                                {q.category && (
                                  <span className="border border-[#223863] bg-[#040710] px-2 py-0.5 text-[10px] uppercase text-slate-200">
                                    {q.category}
                                  </span>
                                )}
                                {q.needsHostReview && (
                                  <span className="border border-[#ffd166] bg-[#1a1306] px-2 py-0.5 font-pixel text-[8px] text-[#ffd166]">
                                    ⚠ HOST REVIEW
                                  </span>
                                )}
                                {q.generatedBy && (
                                  <span className="border border-[#ff2e74] bg-[#240917] px-2 py-0.5 font-pixel text-[8px] text-[#ff2e74]">
                                    ★ {q.generatedBy}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5">
                                {!rt.answerRevealed && (
                                  <button
                                    onClick={() => callHost('host:soulburnRevealAnswer', undefined, '👁️ Đã mở đáp án lên sân khấu!')}
                                    className="flex items-center gap-1 border border-[#00e5ff] bg-[#06182c] px-2 py-1 font-pixel text-[9px] text-[#00e5ff] hover:bg-[#00e5ff] hover:text-[#040710]"
                                  >
                                    <Eye className="h-3 w-3" /> MỞ ĐÁP ÁN
                                  </button>
                                )}
                                {rt.phase === 'QUESTION_OPEN' && (
                                  <button
                                    onClick={() => callHost('host:soulburnLock', undefined, 'Đã khóa đồng hồ!')}
                                    className="border border-[#ffd166] bg-[#1a1306] px-2 py-1 font-pixel text-[9px] text-[#ffd166] hover:bg-[#ffd166]/20"
                                  >
                                    ⏹ KHÓA GIỜ
                                  </button>
                                )}
                              </div>
                            </div>

                            {q.mediaType && q.mediaType !== 'none' && q.mediaUrl && (
                              <SoulburnMediaBox
                                questionId={q.id}
                                mediaType={q.mediaType}
                                mediaUrl={q.mediaUrl}
                                revealUrl={q.revealUrl}
                                revealFocus={q.revealFocus}
                                answerRevealed={Boolean(rt.answerRevealed)}
                                phase={rt.phase}
                                endsAt={rt.endsAt}
                                serverTime={state.serverTime}
                                autoPlayOnOpen={false}
                                compact={true}
                                onAudioPlayingChange={(playing) => {
                                  void emitWithAck('host:soulburnAudioControl', { playing, questionId: q.id });
                                }}
                              />
                            )}

                            <div className="text-sm font-bold text-white leading-snug">{q.prompt}</div>

                            <div className="border-2 border-[#ffd166] bg-[#1a1306] p-2.5 space-y-1.5">
                              <div className="text-sm font-black text-[#ffd166]">
                                👉 ĐÁP ÁN: {q.answer}
                              </div>
                              {q.acceptedAnswers && q.acceptedAnswers.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1 text-[11px]">
                                  <span className="font-pixel text-[8px] uppercase text-slate-400 mr-1">CHẤP NHẬN:</span>
                                  {q.acceptedAnswers.map((acc) => (
                                    <span
                                      key={acc}
                                      className="border border-[#223863] bg-[#040710] px-1.5 py-0.5 font-mono text-[10px] text-[#10e58f]"
                                    >
                                      {acc}
                                    </span>
                                  ))}
                                </div>
                              )}
                              {q.hostNote && (
                                <div className="border-t border-[#ffd166]/30 pt-1.5 text-xs text-amber-100/90">
                                  <strong className="text-[#00e5ff]">Ghi chú MC:</strong> {q.hostNote}
                                </div>
                              )}
                            </div>

                            {rt.submittedText && (
                              <div className="border border-[#00e5ff]/40 bg-[#040710] px-2.5 py-1.5 text-xs text-sky-200">
                                Đội gõ: <strong className="text-white">"{rt.submittedText}"</strong> ({rt.submittedBy}){' '}
                                {rt.autoMatched ? (
                                  <span className="text-[#10e58f] font-bold">[AUTO-MATCH ✓]</span>
                                ) : (
                                  <span className="text-[#ffd166]">[CHƯA KHỚP AUTO]</span>
                                )}
                              </div>
                            )}
                          </div>

                          {rt.phase === 'STEAL' && (
                            <div className="space-y-2.5 border-2 border-[#ffd166] bg-[#1a1306] p-3">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#ffd166]">
                                <span>
                                  🔔 CƯỚP ĐIỂM (5s):{' '}
                                  {rt.stealBuzzPairId
                                    ? <>Đội <strong className="text-white">{state.pairs.find((p) => p.id === rt.stealBuzzPairId)?.name}</strong> ({rt.stealBuzzBy})</>
                                    : rt.endsAt
                                    ? 'Đang đếm ngược 5s — chọn đội giành quyền cướp!'
                                    : 'Hết 5s — chọn đội cướp hoặc đóng pha cướp!'}
                                </span>
                              </div>

                              {/* Host picks stealing team */}
                              <div className="space-y-1">
                                <div className="font-pixel text-[8px] uppercase text-slate-300">
                                  CHỌN ĐỘI GIÀNH QUYỀN CƯỚP ĐIỂM:
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {otherPairs.map((p) => {
                                    const selected = rt.stealBuzzPairId === p.id;
                                    return (
                                      <button
                                        key={p.id}
                                        type="button"
                                        onClick={() => callHost('host:soulburnSelectStealer', { pairId: p.id }, `Chọn ${p.name} cướp điểm!`)}
                                        className={`border-2 px-2.5 py-1 text-xs font-bold transition-all ${
                                          selected
                                            ? 'border-[#00e5ff] bg-[#00e5ff] text-[#040710]'
                                            : 'border-[#223863] bg-[#040710] text-slate-200 hover:border-[#ffd166]'
                                        }`}
                                      >
                                        {p.name} ({p.score})
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>

                              <div className="flex flex-wrap gap-2">
                                <button
                                  disabled={!rt.stealBuzzPairId}
                                  onClick={() => callHost('host:soulburnStealJudge', { correct: true }, 'Đã chấm cướp ĐÚNG!')}
                                  className={`kahoot-btn flex-1 py-2.5 text-xs uppercase ${
                                    rt.stealBuzzPairId ? 'kahoot-green' : 'cursor-not-allowed border-[#223863] bg-[#0a1224] text-slate-500'
                                  }`}
                                >
                                  ✅ CƯỚP ĐÚNG (+{curHalf} SS{wasSoulburn ? ` • giữ nguyên -${curHalf} SB` : ` • đội chính -${curHalf}`})
                                </button>
                                <button
                                  disabled={!rt.stealBuzzPairId}
                                  onClick={() => callHost('host:soulburnStealJudge', { correct: false }, 'Đã chấm cướp SAI!')}
                                  className={`kahoot-btn flex-1 py-2.5 text-xs uppercase ${
                                    rt.stealBuzzPairId ? 'kahoot-red' : 'cursor-not-allowed border-[#223863] bg-[#0a1224] text-slate-500'
                                  }`}
                                >
                                  ❌ CƯỚP SAI (-{curHalf} SS)
                                </button>
                                <button
                                  onClick={() => callHost('host:soulburnCloseSteal', undefined, 'Đã đóng pha cướp điểm!')}
                                  className="kahoot-btn kahoot-yellow px-3 py-2.5 text-xs uppercase"
                                >
                                  ⏭️ ĐÓNG CƯỚP
                                </button>
                              </div>
                            </div>
                          )}

                          {(rt.phase === 'QUESTION_OPEN' || rt.phase === 'LOCKED') && (
                            <div className="grid grid-cols-3 gap-2">
                              <button
                                onClick={() => callHost('host:soulburnJudge', { correct: true }, 'Đã chấm ĐÚNG!')}
                                className="kahoot-btn kahoot-green py-2.5 text-xs uppercase"
                              >
                                ✅ ĐÚNG (+{rt.soulburnArmed ? curTier * 2 : curTier} SS)
                              </button>
                              <button
                                onClick={() => callHost('host:soulburnJudge', { correct: false }, 'Đã chấm SAI!')}
                                className="kahoot-btn kahoot-red py-2.5 text-xs uppercase"
                              >
                                ❌ SAI ({rt.soulburnArmed ? `-${curHalf} SS` : '0 SS'})
                              </button>
                              <button
                                onClick={() => callHost('host:soulburnSkip', undefined, 'Đã bỏ qua câu hỏi!')}
                                className="kahoot-btn kahoot-yellow py-2.5 text-xs uppercase"
                              >
                                ⏭️ BỎ QUA (0 SS)
                              </button>
                            </div>
                          )}

                          {rt.phase === 'JUDGED' && (
                            <div className="space-y-2">
                              {canOpenSteal && (
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    onClick={() => callHost('host:soulburnOpenSteal', undefined, 'Đã mở cướp điểm 5 giây!')}
                                    className="kahoot-btn kahoot-yellow flex-1 py-2.5 text-xs uppercase"
                                  >
                                    🔔 MỞ CƯỚP ĐIỂM (5 GIÂY)
                                  </button>
                                  {!rt.answerRevealed && (
                                    <button
                                      onClick={() => callHost('host:soulburnRevealAnswer', undefined, 'Đã hiện đáp án trên OBS!')}
                                      className="border-2 border-[#00e5ff] bg-[#06182c] px-3 py-2.5 text-xs font-bold uppercase text-[#00e5ff] hover:bg-[#00e5ff]/20"
                                    >
                                      👁️ HIỆN ĐÁP ÁN
                                    </button>
                                  )}
                                </div>
                              )}
                              <button
                                onClick={() => callHost('host:soulburnNext')}
                                className="kahoot-btn kahoot-cyan w-full py-2.5 text-xs uppercase"
                              >
                                {rt.currentSlotIndex + 1 < rt.pack.length
                                  ? `➡ SANG CÂU #${rt.currentSlotIndex + 2}`
                                  : '🏁 HOÀN THÀNH LƯỢT ĐỘI NÀY'}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Session Log & Export */}
                  {(rt.sessionLog?.length ?? 0) > 0 && (
                    <div className="border-2 border-[#223863] bg-[#040710] p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="krillion-divider">LOG CHẤM ĐIỂM VÒNG 8 ({rt.sessionLog?.length ?? 0})</div>
                        <button
                          type="button"
                          onClick={() => {
                            const blob = new Blob([JSON.stringify(rt.sessionLog ?? [], null, 2)], {
                              type: 'application/json',
                            });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `round8-soulburn-log-${new Date().toISOString().slice(0, 10)}.json`;
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="border border-[#00e5ff] bg-[#06182c] px-2.5 py-1 font-pixel text-[9px] text-[#00e5ff] hover:bg-[#00e5ff]/20"
                        >
                          ⬇ XUẤT LOG JSON
                        </button>
                      </div>
                      <div className="max-h-40 overflow-y-auto space-y-1 text-[11px]">
                        {[...(rt.sessionLog ?? [])].reverse().map((entry, idx) => (
                          <div
                            key={`${entry.timestamp}-${idx}`}
                            className="flex flex-wrap items-center justify-between gap-2 border border-[#223863] bg-[#0a1224] px-2.5 py-1.5"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[10px] text-slate-400">
                                {new Date(entry.timestamp).toLocaleTimeString('vi-VN', { hour12: false })}
                              </span>
                              <span className="font-pixel text-[9px] text-[#00e5ff]">{entry.questionId}</span>
                              <span className="font-bold text-white">{entry.pairName}</span>
                              <span className="text-slate-400">({entry.tier} SS{entry.soulburn ? ' 🔥×2' : ''})</span>
                            </div>
                            <div className="flex items-center gap-2 font-pixel text-[9px]">
                              <span
                                className={
                                  entry.verdict === 'CORRECT'
                                    ? 'text-[#10e58f]'
                                    : entry.verdict === 'SKIPPED'
                                    ? 'text-[#ffd166]'
                                    : 'text-[#ff2e74]'
                                }
                              >
                                {entry.verdict === 'CORRECT'
                                  ? `✓ +${entry.pointsDelta} SS`
                                  : entry.verdict === 'SKIPPED'
                                  ? '⏭ BỎ QUA'
                                  : `✗ ${entry.pointsDelta} SS`}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            {state.round === 'SPLIT_STEAL' && (() => {
              const ss = state.splitSteal.runtime;
              const champ = state.pairs.find((p) => p.id === ss.championPairId) ?? state.pairs[0] ?? null;
              const champMembers = champ ? state.players.filter((pl) => champ.memberIds.includes(pl.id)) : [];
              const pA = champMembers.find((m) => m.slot === 'A') ?? champMembers[0] ?? null;
              const pB = champMembers.find((m) => m.slot === 'B') ?? champMembers[1] ?? null;
              return (
                <div className="arcade-panel-gold space-y-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="krillion-divider">CHUNG KẾT SPLIT OR STEAL — CHỈ CẶP VÔ ĐỊCH #1</div>
                    <span className="border border-[#ffd166] bg-[#040710] px-2 py-0.5 font-pixel text-[9px] text-[#ffd166]">
                      {ss.status}
                    </span>
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                      Cặp Vô Địch #1 tham gia Split or Steal (mặc định tự chọn Top 1):
                    </label>
                    <select
                      value={ss.championPairId || ''}
                      onChange={(e) => callHost('host:splitStealChampion', { pairId: e.target.value }, 'Đã đổi cặp Vô Địch')}
                      className="w-full border-2 border-[#223863] bg-[#040710] px-3 py-2 text-sm font-bold text-white"
                    >
                      {state.pairs.map((p, idx) => (
                        <option key={p.id} value={p.id}>
                          #{idx + 1} • {p.name} ({p.score} SS)
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Live Champion A & B Lock Status */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className={`border-2 p-2.5 ${ss.lockedSlots.A ? 'border-[#10e58f] bg-[#061c15]' : 'border-[#223863] bg-[#040710]'}`}>
                      <div className="font-pixel text-[9px] text-[#00e5ff]">PARTNER A • {pA?.name ?? 'Trống'}</div>
                      <div className="mt-1 text-xs font-extrabold text-white">
                        {ss.lockedSlots.A ? `🔒 ĐÃ KHÓA (${ss.choices?.A ?? '?'})` : '⏳ Chưa khóa'}
                      </div>
                    </div>
                    <div className={`border-2 p-2.5 ${ss.lockedSlots.B ? 'border-[#10e58f] bg-[#061c15]' : 'border-[#223863] bg-[#040710]'}`}>
                      <div className="font-pixel text-[9px] text-[#ff2e74]">PARTNER B • {pB?.name ?? 'Trống'}</div>
                      <div className="mt-1 text-xs font-extrabold text-white">
                        {ss.lockedSlots.B ? `🔒 ĐÃ KHÓA (${ss.choices?.B ?? '?'})` : '⏳ Chưa khóa'}
                      </div>
                    </div>
                  </div>

                  {/* Step-by-step Host Controls */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => callHost('host:splitStealStart', undefined, 'Đã mở 60s tranh luận!')}
                      className="kahoot-btn kahoot-yellow px-3.5 py-2 text-xs uppercase"
                    >
                      1. MỞ 60S TRANH LUẬN
                    </button>
                    <button
                      onClick={() => callHost('host:splitStealOpenChoice', undefined, 'Đã mở chốt bí mật!')}
                      className="kahoot-btn kahoot-cyan px-3.5 py-2 text-xs uppercase"
                    >
                      2. MỞ CHỐT BÍ MẬT
                    </button>
                    <button
                      disabled={!ss.lockedSlots.A || !ss.lockedSlots.B}
                      onClick={() => callHost('host:splitStealReveal', undefined, 'ĐÃ MỞ HỘP CÔNG BỐ!')}
                      className="kahoot-btn kahoot-red px-4 py-2 text-xs uppercase disabled:opacity-40"
                    >
                      3. 🎁 MỞ HỘP CÔNG BỐ!
                    </button>
                    <button
                      onClick={() => callHost('host:splitStealReset', undefined, 'Đã reset Split or Steal')}
                      className="border-2 border-[#223863] bg-[#040710] px-3 py-2 text-xs font-bold uppercase text-slate-300 hover:border-white"
                    >
                      🔄 LÀM LẠI
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>

          <aside className="arcade-panel flex h-fit max-h-[calc(100dvh-100px)] flex-col p-3 lg:sticky lg:top-16 lg:col-span-4">
            <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
              <div className="krillion-divider flex-1">BẢNG ĐIỂM ({state.pairs.length} CẶP)</div>
              <button
                type="button"
                disabled={!state.undoCount}
                title={state.lastUndoLabel ? `Hoàn tác: ${state.lastUndoLabel}` : 'Chưa có thao tác để hoàn tác'}
                onClick={() => callHost('host:undo', undefined, 'Đã hoàn tác!')}
                className={`flex shrink-0 items-center gap-1 border px-2 py-0.5 font-pixel text-[9px] uppercase ${
                  state.undoCount
                    ? 'border-[#ffd166] bg-[#1a1306] text-[#ffd166] hover:bg-[#ffd166]/20'
                    : 'cursor-not-allowed border-[#223863] bg-[#040710] text-slate-600'
                }`}
              >
                <Undo2 className="h-3 w-3" /> UNDO{state.undoCount ? ` (${state.undoCount})` : ''}
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
              {state.pairs.map((p, idx) => {
                const members = p.memberIds
                  .map((id) => state.players.find((pl) => pl.id === id))
                  .filter(Boolean);
                const customVal = customScores[p.id] ?? '';
                const applyCustom = (absolute: boolean) => {
                  const num = Number(customVal);
                  if (!customVal.trim() || Number.isNaN(num)) return;
                  void callHost('host:adjustScore', { pairId: p.id, delta: num, absolute });
                  setCustomScores((prev) => ({ ...prev, [p.id]: '' }));
                };
                return (
                <div key={p.id} style={{ borderLeftColor: p.color, borderLeftWidth: 4 }} className="border border-[#223863] bg-[#040710] p-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <E7Icon id={rankIndexToIcon(idx)} size={18} />
                      <HeroAvatar id={p.avatar} size={32} borderColor={p.color} />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold">{p.name}</div>
                        <div className="flex flex-wrap gap-1 text-[9px] text-slate-400">
                          {members.map((m) => m && (
                            <span key={m.id} className={m.connected ? 'text-[#10e58f]' : 'text-slate-500'}>
                              {m.connected ? '●' : '○'} {m.name}{m.discordUsername ? ` (@${m.discordUsername})` : ''}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                    <span className="flex items-center gap-1 font-pixel text-[11px] text-[#ffd166]">{p.score} <E7Icon id="skystone" size={12} /></span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    <button onClick={() => callHost('host:adjustScore', { pairId: p.id, delta: 100 })} className="border border-[#10e58f]/60 bg-[#061c15] px-1.5 py-0.5 text-[9px] font-bold text-[#10e58f] hover:bg-[#10e58f]/20">+100</button>
                    <button onClick={() => callHost('host:adjustScore', { pairId: p.id, delta: -100 })} className="border border-[#ff2e74]/60 bg-[#240917] px-1.5 py-0.5 text-[9px] font-bold text-[#ff2e74] hover:bg-[#ff2e74]/20">-100</button>
                    <button onClick={() => callHost('host:adjustScore', { pairId: p.id, delta: 200 })} className="border border-[#10e58f]/60 bg-[#061c15] px-1.5 py-0.5 text-[9px] font-bold text-[#10e58f] hover:bg-[#10e58f]/20">+200</button>
                    <button onClick={() => callHost('host:adjustScore', { pairId: p.id, delta: -200 })} className="border border-[#ff2e74]/60 bg-[#240917] px-1.5 py-0.5 text-[9px] font-bold text-[#ff2e74] hover:bg-[#ff2e74]/20">-200</button>
                    <div className="flex items-center gap-0.5">
                      <input
                        type="number"
                        value={customVal}
                        onChange={(e) => setCustomScores((prev) => ({ ...prev, [p.id]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            applyCustom(false);
                          }
                        }}
                        placeholder="± điểm"
                        className="w-16 border border-[#223863] bg-[#0a1224] px-1.5 py-0.5 text-[10px] font-bold text-white outline-none focus:border-[#00e5ff]"
                      />
                      <button
                        type="button"
                        onClick={() => applyCustom(false)}
                        title="Cộng/trừ số điểm vừa nhập"
                        className="border border-[#00e5ff]/60 bg-[#06182c] px-1.5 py-0.5 text-[9px] font-bold text-[#00e5ff] hover:bg-[#00e5ff]/20"
                      >
                        ±
                      </button>
                      <button
                        type="button"
                        onClick={() => applyCustom(true)}
                        title="Đặt điểm chính xác bằng số vừa nhập"
                        className="border border-[#ffd166]/60 bg-[#1a1306] px-1.5 py-0.5 text-[9px] font-bold text-[#ffd166] hover:bg-[#ffd166]/20"
                      >
                        =
                      </button>
                    </div>
                    {(['covenant', 'moonlight'] as FactionId[]).map((fac) => (
                      <button key={fac} onClick={() => callHost('host:setPairFaction', { pairId: p.id, faction: p.faction === fac ? null : fac })} className={`border px-1.5 text-[9px] font-bold uppercase ${p.faction === fac ? 'border-white bg-white/20' : 'border-[#223863] text-slate-400'}`}>
                        {FACTION_INFO[fac].shortName.slice(0, 3)}
                      </button>
                    ))}
                    <button onClick={() => { if (confirm(`Xóa ${p.name}?`)) callHost('host:deletePair', { pairId: p.id }); }} className="ml-auto text-slate-500 hover:text-[#ff2e74]"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                </div>
                );
              })}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
