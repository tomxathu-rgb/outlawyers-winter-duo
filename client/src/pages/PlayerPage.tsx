import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { BellRing, BookOpen, Crown, LogOut, MessageSquare, Send, Sparkles, Volume2, VolumeX } from 'lucide-react';
import {
  FACTION_INFO,
  getHeroPalette,
  HERO_AVATARS,
  type ClientGameState,
  type GreedFeastChoice,
  type HeroAvatarId,
  type SoulburnTier,
  type SplitStealChoice,
  type SummonRevealPayload,
} from '../../../shared/types';
import { emitWithAck, getSocket } from '../lib/socket';
import { soundFX } from '../lib/sound';
import { useCountdown } from '../lib/useCountdown';
import { PixelWinterBackdrop } from '../components/PixelWinterBackdrop';
import { E7Icon, HeroAvatar, SkystoneText, SSIcon } from '../components/E7Assets';
import { LiveArena } from '../components/LiveArena';
import { PairChat } from '../components/PairChat';
import { LeaderboardList } from '../components/LeaderboardList';
import { CountdownHUD } from '../components/CountdownHUD';
import { ChristmasGarland } from '../components/FestiveEffects';
import { BombPassStage, GreedFeastStage } from '../components/NewGamesStage';
import { SurvivalCircleStage } from '../components/SurvivalCircleStage';
import { SurvivalCirclePlayerInput } from '../components/SurvivalCirclePlayerInput';
import { SoulburnFinaleStage } from '../components/SoulburnFinaleStage';
import { VideoRushStage } from '../components/VideoRushStage';
import { SplitStealStage } from '../components/SplitStealStage';
import { RoundCutscene } from '../components/RoundCutscene';
import { RoundRulesModal } from '../components/RoundRulesModal';
import { SummonModal } from '../components/SummonModal';
import { AwardCeremonyStage } from '../components/AwardCeremonyStage';
import { PxEmoji } from '../components/PxEmoji';

const TOKEN_KEY = 'orbis_player_token_v1';
const KAHOOT_BTN = ['kahoot-red', 'kahoot-blue', 'kahoot-yellow', 'kahoot-green'];
const OPT_LETTERS = ['A', 'B', 'C', 'D'];
const OPT_SHAPES = ['▲', '◆', '●', '■'];
const ALL_CHAT_EMOJIS = ['🎄', '🔥', '🎉', '😂', '😭', '❤️', '✨', '💣', '🏆', '🗡️'];

export function PlayerPage() {
  const [searchParams] = useSearchParams();
  const [state, setState] = useState<ClientGameState | null>(null);
  const [roomCode, setRoomCode] = useState(searchParams.get('room') || 'OTLYCHRISTMAS');
  const [nickname, setNickname] = useState(searchParams.get('name') || '');
  const [pickedAvatar, setPickedAvatar] = useState<HeroAvatarId>('npc1155');
  const [joining, setJoining] = useState(false);
  const [reconnecting, setReconnecting] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [feedback, setFeedback] = useState('');
  const [rosterPlayers, setRosterPlayers] = useState<Array<{
    name: string;
    pairName: string | null;
    inSoloPool: boolean;
    connected: boolean;
    avatar: HeroAvatarId;
    discordLinked: boolean;
    discordUsername?: string;
  }>>([]);
  const [takenAvatars, setTakenAvatars] = useState<HeroAvatarId[]>([]);
  const [discordOAuthEnabled, setDiscordOAuthEnabled] = useState(false);
  const [discordTicket, setDiscordTicket] = useState<string | null>(searchParams.get('discordTicket'));
  const [discordProfile, setDiscordProfile] = useState<{
    id: string;
    username: string;
    globalName?: string;
    avatarUrl?: string;
  } | null>(null);

  const [creatingPair, setCreatingPair] = useState(false);
  const [newPairName, setNewPairName] = useState('');
  const [newPairAvatar, setNewPairAvatar] = useState<HeroAvatarId>('npc1155');
  const [changingAvatar, setChangingAvatar] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [bxhOpen, setBxhOpen] = useState(false);
  const [lastSeenChat, setLastSeenChat] = useState(0);
  const [allChatDraft, setAllChatDraft] = useState('');
  const [allChatSending, setAllChatSending] = useState(false);
  const lobbyChatEndRef = useRef<HTMLDivElement | null>(null);

  const [obsRowText, setObsRowText] = useState('');
  const [keywordGuess, setKeywordGuess] = useState('');
  const [videoText, setVideoText] = useState('');
  const [soulburnText, setSoulburnText] = useState('');
  const [splitStealDraft, setSplitStealDraft] = useState<SplitStealChoice | null>(null);
  const [blitzFlash, setBlitzFlash] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null);
  const muteGlobalToasts = searchParams.get('muteToasts') === '1';
  const [sfxOn, setSfxOn] = useState(!muteGlobalToasts);
  const [visibleToast, setVisibleToast] = useState<ClientGameState['recentToast']>(null);
  const [showCutscene, setShowCutscene] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [activeSummon, setActiveSummon] = useState<SummonRevealPayload | null>(null);
  const [stunTick, setStunTick] = useState(0);
  const serverOffsetRef = useRef(0);
  const feedbackTimerRef = useRef<number | null>(null);
  const errorTimerRef = useRef<number | null>(null);
  const blitzFlashTimerRef = useRef<number | null>(null);
  const storageKeyParam = searchParams.get('storageKey');
  const tokenStorageKey = storageKeyParam ? `${TOKEN_KEY}_${storageKeyParam}` : TOKEN_KEY;
  const prevRoundRef = useRef<string | null>(null);
  const prevRowRef = useRef<number | null>(null);
  const prevVideoRef = useRef<number | null>(null);
  const prevToastIdRef = useRef<string | null>(null);
  const prevTickRef = useRef(0);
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

  // Track server-client clock offset & auto-wake right when 1.5s stun / cooldown expires!
  useEffect(() => {
    if (!state) return;
    serverOffsetRef.current = state.serverTime - Date.now();
  }, [state?.serverTime]);

  const activeStunUntil = Math.max(
    state?.bombPass.runtime.myStunUntil ?? 0,
    state?.territory.runtime.myCooldownUntil ?? 0
  );
  useEffect(() => {
    if (!activeStunUntil) return;
    const approxServerNow = Date.now() + serverOffsetRef.current;
    const remainingMs = activeStunUntil - approxServerNow;
    if (remainingMs <= 0) return;
    const timer = window.setTimeout(() => {
      setStunTick((n) => n + 1);
    }, remainingMs + 60);
    return () => window.clearTimeout(timer);
  }, [activeStunUntil, stunTick]);

  // Trigger per-round cutscene whenever transitioning into ANY new round
  useEffect(() => {
    if (!state) return;
    if (prevRoundRef.current !== null && prevRoundRef.current !== state.round && state.round !== 'LOBBY') {
      setShowCutscene(true);
      setRulesOpen(false);
    }
    prevRoundRef.current = state.round;
  }, [state?.round]);

  // Auto-unlock player SFX + automatic round BGM on first tap/click (players cannot arbitrarily switch BGM)
  useEffect(() => {
    if (!sfxOn) {
      soundFX.setEnabled(false);
      soundFX.setBgm(false);
      return;
    }
    const unlockOnce = () => {
      soundFX.unlock(true);
      if (!muteGlobalToasts) soundFX.setBgm(true);
    };
    if (soundFX.enabled) {
      unlockOnce();
      return;
    }
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, [sfxOn, muteGlobalToasts]);

  // Stop Player BGM cleanly on unmount so switching pages never leaves overlapping audio
  useEffect(() => {
    return () => {
      soundFX.setBgm(false);
    };
  }, []);

  // Auto-scroll Lobby All-Chat when new messages arrive
  useEffect(() => {
    if (state?.round === 'LOBBY') {
      lobbyChatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [state?.allChat?.length, state?.round]);

  // Auto-expire global toast banner on Player screen
  useEffect(() => {
    const t = state?.recentToast;
    if (!t) {
      setVisibleToast(null);
      return;
    }
    const remaining = 3600 - (Date.now() - t.timestamp);
    if (remaining <= 0) {
      setVisibleToast(null);
      return;
    }
    setVisibleToast(t);
    const timer = setTimeout(() => setVisibleToast((cur) => (cur?.id === t.id ? null : cur)), remaining);
    return () => clearTimeout(timer);
  }, [state?.recentToast?.id, state?.recentToast?.timestamp]);

  // Play global round/reveal SFX on Player device (skipped only when embedded alongside Stage in /preview)
  useEffect(() => {
    const t = state?.recentToast;
    if (!t || t.id === prevToastIdRef.current) return;
    prevToastIdRef.current = t.id;
    if (!sfxOn || muteGlobalToasts) return;
    if (t.sfx) soundFX.playEventSfx(t.sfx);
  }, [state?.recentToast?.id, sfxOn, muteGlobalToasts]);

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

  const playerCountdown = useCountdown(activeEndsAt, state?.serverTime);
  const myBombHoldSec = useCountdown(
    state?.round === 'BOMB_PASS' && state.bombPass.runtime.phase === 'ACTIVE'
      ? (state.bombPass.runtime.myBombHoldExpiresAt ?? null)
      : null,
    state?.serverTime
  );
  useEffect(() => {
    if (!state) return;
    const isUrgent = Boolean(activeEndsAt && playerCountdown > 0 && playerCountdown <= 7);
    soundFX.setGameContext(state.round, isUrgent, false);
  }, [state?.round, activeEndsAt, playerCountdown]);

  useEffect(() => {
    prevTickRef.current = 0;
  }, [activeEndsAt]);

  useEffect(() => {
    if (!sfxOn || muteGlobalToasts || !activeEndsAt) return;
    if (playerCountdown > 0 && playerCountdown !== prevTickRef.current && playerCountdown <= 5) {
      prevTickRef.current = playerCountdown;
      soundFX.tick(playerCountdown <= 3);
    } else if (playerCountdown === 0 && prevTickRef.current === 1) {
      prevTickRef.current = 0;
      soundFX.timeUp();
    }
  }, [playerCountdown, activeEndsAt, sfxOn, muteGlobalToasts]);

  useEffect(() => {
    const socket = getSocket();
    const onState = (s: ClientGameState) => setState(s);
    const onSummon = (payload: SummonRevealPayload) => { setActiveSummon(payload); };
    const onSkipCutscene = () => {
      setShowCutscene(false);
      setRulesOpen(false);
    };
    socket.on('state:update', onState);
    socket.on('summon:reveal', onSummon);
    socket.on('cutscene:skip', onSkipCutscene);

    const autoJoin = searchParams.get('autoJoin') === '1';
    const autoPair = searchParams.get('autoPair') === '1';
    const soloMode = searchParams.get('solo') === '1';
    const pairNameParam = searchParams.get('pairName') || undefined;
    const avatarParam = (searchParams.get('avatar') as HeroAvatarId) || 'npc1212';

    const doAutoJoin = () => {
      emitWithAck<{ playerId: string; token: string }>('player:join', {
        roomCode: (searchParams.get('room') || 'OTLYCHRISTMAS').toUpperCase(),
        name: searchParams.get('name') || 'BanTest',
        avatar: avatarParam,
        autoPair,
        solo: soloMode,
        pairName: pairNameParam,
      }).then((jr) => {
        if (jr.ok && jr.data) localStorage.setItem(tokenStorageKey, jr.data.token);
        setReconnecting(false);
      });
    };

    const syncSession = () => {
      const currentToken = localStorage.getItem(tokenStorageKey);
      if (currentToken) {
        emitWithAck('player:reconnect', {
          token: currentToken,
          autoPair,
          solo: soloMode,
          pairName: pairNameParam,
        }).then((res) => {
          if (!res.ok) {
            localStorage.removeItem(tokenStorageKey);
            if (autoJoin) { doAutoJoin(); return; }
          }
          setReconnecting(false);
        });
      } else if (autoJoin) {
        doAutoJoin();
      } else {
        setReconnecting(false);
      }
    };

    socket.on('connect', syncSession);
    if (socket.connected) syncSession();

    return () => {
      socket.off('state:update', onState);
      socket.off('summon:reveal', onSummon);
      socket.off('cutscene:skip', onSkipCutscene);
      socket.off('connect', syncSession);
    };
  }, []);

  useEffect(() => {
    if (state && state.lastSummon === null) setActiveSummon(null);
  }, [state?.lastSummon]);

  // Load pre-registered roster & Discord OAuth status on join screen
  useEffect(() => {
    if (state?.selfPlayer) return;
    fetch('/api/roster')
      .then((r) => r.json())
      .then((data) => {
        if (data?.ok) {
          if (Array.isArray(data.players)) setRosterPlayers(data.players);
          if (Array.isArray(data.takenAvatars)) {
            const taken = data.takenAvatars as HeroAvatarId[];
            setTakenAvatars(taken);
            setPickedAvatar((cur) => {
              if (!taken.includes(cur)) return cur;
              return HERO_AVATARS.find((h) => !taken.includes(h.id))?.id ?? cur;
            });
          }
          setDiscordOAuthEnabled(Boolean(data.discordOAuthEnabled));
        }
      })
      .catch(() => {});
  }, [state?.selfPlayer]);

  // Load Discord OAuth ticket or surface OAuth error if returning from /api/auth/discord/callback
  useEffect(() => {
    const discordErr = searchParams.get('discordErr');
    if (discordErr) {
      const errMap: Record<string, string> = {
        token: 'Không lấy được token từ Discord. Vui lòng thử lại.',
        user: 'Không đọc được hồ sơ Discord. Vui lòng thử lại.',
        network: 'Lỗi mạng khi xác thực Discord. Vui lòng nhập tên thủ công.',
      };
      notify(errMap[discordErr] ?? 'Đăng nhập Discord thất bại. Vui lòng thử lại hoặc nhập tên trực tiếp.', true);
    }
    const ticket = searchParams.get('discordTicket');
    if (!ticket) return;
    setDiscordTicket(ticket);
    fetch(`/api/auth/discord/ticket/${encodeURIComponent(ticket)}`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.ok && data.discord) {
          setDiscordProfile(data.discord);
          if (!nickname) {
            setNickname(data.discord.globalName || data.discord.username);
          }
        }
      })
      .catch(() => {});
  }, [searchParams]);

  useEffect(() => { if (state && chatOpen) setLastSeenChat(state.pairChat.length); }, [chatOpen, state?.pairChat.length]);
  useEffect(() => { const r = state?.obstacle?.activeRowIndex ?? null; if (r !== prevRowRef.current) { prevRowRef.current = r; setObsRowText(''); } }, [state?.obstacle?.activeRowIndex]);
  useEffect(() => { const v = state?.videoRush.runtime.itemIndex ?? null; if (v !== prevVideoRef.current) { prevVideoRef.current = v; setVideoText(''); } }, [state?.videoRush.runtime.itemIndex]);

  const unreadChat = state ? Math.max(0, state.pairChat.length - lastSeenChat) : 0;

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
      if (errorTimerRef.current) window.clearTimeout(errorTimerRef.current);
      if (blitzFlashTimerRef.current) window.clearTimeout(blitzFlashTimerRef.current);
    };
  }, []);

  const notify = (msg: string, isErr = false) => {
    if (isErr) {
      setErrorMsg(msg);
      if (errorTimerRef.current) window.clearTimeout(errorTimerRef.current);
      errorTimerRef.current = window.setTimeout(() => setErrorMsg(''), 2600);
    } else {
      setFeedback(msg);
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = window.setTimeout(() => setFeedback(''), 2000);
    }
  };

  if (reconnecting) {
    return <div className="flex min-h-screen items-center justify-center bg-[#050a14] font-pixel text-xs text-[#00e5ff]">CONNECTING...</div>;
  }

  // JOIN SCREEN WITH HERO AVATAR & ADAPTIVE COLOR PREVIEW
  if (!state || !state.selfPlayer) {
    const pal = getHeroPalette(pickedAvatar);
    return (
      <div className="relative flex min-h-dvh flex-col items-center justify-center px-3 py-4 sm:px-6">
        <PixelWinterBackdrop snowEnabled />
        <div className="relative z-10 w-full max-w-3xl">
          <Link to="/" className="mb-2.5 inline-block font-pixel text-[11px] uppercase text-[#00e5ff] hover:underline">← TRANG CHỦ</Link>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setJoining(true);
              const res = await emitWithAck<{ playerId: string; token: string }>('player:join', {
                roomCode: roomCode.trim().toUpperCase(), name: nickname.trim(), avatar: pickedAvatar,
                token: localStorage.getItem(tokenStorageKey) || undefined,
                discordTicket: discordTicket || undefined,
              });
              setJoining(false);
              if (!res.ok || !res.data) {
                fetch('/api/roster')
                  .then((r) => r.json())
                  .then((data) => {
                    if (data?.ok) {
                      if (Array.isArray(data.players)) setRosterPlayers(data.players);
                      if (Array.isArray(data.takenAvatars)) setTakenAvatars(data.takenAvatars);
                    }
                  })
                  .catch(() => {});
                return notify(res.error || 'Lỗi vào phòng.', true);
              }
              localStorage.setItem(tokenStorageKey, res.data.token);
            }}
            style={{ borderColor: pal.color, boxShadow: `0 6px 0 #040710, 0 0 32px ${pal.glow}` }}
            className="arcade-panel space-y-4 p-4 sm:p-6"
          >
            <div className="flex flex-col items-center text-center">
              <HeroAvatar id={pickedAvatar} size={74} borderColor={pal.color} />
              <div
                style={{ borderColor: pal.color, color: pal.color }}
                className="mt-1.5 border bg-[#040710] px-2.5 py-0.5 font-pixel text-[10px] uppercase"
              >
                {HERO_AVATARS.find((h) => h.id === pickedAvatar)?.name ?? pickedAvatar}
              </div>
              <h1 className="pixel-glitch-title mt-1.5 font-display text-2xl font-extrabold uppercase sm:text-3xl">OUTLAWYER&apos;S WINTER DUO</h1>
              <p className="mt-0.5 text-xs font-bold text-slate-300">
                Chọn tên đã đăng ký trước (hoặc đăng nhập Discord) để tự động vào đúng cặp đôi của bạn!
              </p>
            </div>

            {discordProfile ? (
              <div className="flex items-center justify-between gap-2 border-2 border-[#10e58f] bg-[#040710] px-3 py-2 text-xs">
                <div className="flex items-center gap-2">
                  {discordProfile.avatarUrl && (
                    <img src={discordProfile.avatarUrl} alt={discordProfile.username} className="h-7 w-7 border border-[#10e58f]" />
                  )}
                  <div>
                    <div className="font-bold text-[#10e58f]">ĐÃ LIÊN KẾT DISCORD</div>
                    <div className="font-mono text-[11px] text-white">@{discordProfile.username}</div>
                  </div>
                </div>
                <span className="border border-[#10e58f] px-2 py-0.5 font-pixel text-[9px] text-[#10e58f]">VERIFIED</span>
              </div>
            ) : discordOAuthEnabled ? (
              <a
                href={`/api/auth/discord?room=${encodeURIComponent(roomCode.trim().toUpperCase() || 'OTLYCHRISTMAS')}`}
                className="kahoot-btn kahoot-violet flex w-full items-center justify-center gap-2 py-2.5 text-xs uppercase"
              >
                LIÊN KẾT &amp; ĐĂNG NHẬP BẰNG DISCORD
              </a>
            ) : null}

            {rosterPlayers.length > 0 && (
              <div className="space-y-1.5">
                <div className="krillion-divider">DANH SÁCH ĐÃ ĐĂNG KÝ TRƯỚC (CHỌN TÊN CỦA BẠN)</div>
                <div className="grid max-h-40 grid-cols-2 gap-1.5 overflow-y-auto border-2 border-[#223863] bg-[#040710]/90 p-2 sm:grid-cols-3">
                  {rosterPlayers.map((rp) => {
                    const selected = nickname.trim().toLowerCase() === rp.name.trim().toLowerCase();
                    return (
                      <button
                        type="button"
                        key={rp.name}
                        disabled={rp.connected}
                        onClick={() => {
                          setNickname(rp.name);
                          if (rp.pairName || !takenAvatars.includes(rp.avatar)) {
                            setPickedAvatar(rp.avatar);
                          } else {
                            const free = HERO_AVATARS.find((h) => !takenAvatars.includes(h.id))?.id;
                            setPickedAvatar(free ?? rp.avatar);
                          }
                        }}
                        className={`flex flex-col items-start border px-2 py-1.5 text-left transition-colors ${
                          rp.connected
                            ? 'cursor-not-allowed border-[#223863] bg-[#0a1224]/50 opacity-50'
                            : selected
                            ? 'border-[#ffd166] bg-[#ffd166]/20'
                            : 'border-[#223863] bg-[#0a1224] hover:border-[#00e5ff]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-1">
                          <span className="truncate text-xs font-extrabold text-white">{rp.name}</span>
                          {rp.connected && <span className="font-pixel text-[8px] text-[#10e58f]">ONLINE</span>}
                        </div>
                        {rp.discordUsername && (
                          <span className="w-full truncate font-mono text-[9px] text-slate-400">@{rp.discordUsername}</span>
                        )}
                        <span className="w-full truncate text-[10px] font-bold text-[#00e5ff]">
                          {rp.pairName ? rp.pairName : 'Đăng ký đơn (Solo Pool)'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid gap-2.5 sm:grid-cols-2">
              <input value={roomCode} onChange={(e) => setRoomCode(e.target.value.toUpperCase())} maxLength={20} placeholder="MÃ PHÒNG (OTLYCHRISTMAS)" className="min-h-[44px] border-2 border-[#ffd166] bg-[#040710] px-3 py-2.5 text-center font-pixel text-base text-[#ffd166] outline-none focus:border-[#00e5ff]" />
              <input value={nickname} onChange={(e) => setNickname(e.target.value)} maxLength={24} placeholder="Tên Discord của bạn..." autoFocus className="min-h-[44px] border-2 border-[#00e5ff] bg-[#040710] px-3 py-2.5 text-base font-extrabold text-white outline-none focus:border-[#ffd166] sm:text-sm" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs font-bold uppercase text-slate-300">
              <span>CHỌN AVATAR ({HERO_AVATARS.length} NHÂN VẬT)</span>
              <span className="font-pixel text-[10px]" style={{ color: pal.color }}>
                {HERO_AVATARS.find((h) => h.id === pickedAvatar)?.name}
              </span>
            </div>
            <div className="grid max-h-[38vh] min-h-[160px] grid-cols-3 gap-2 overflow-y-auto border-2 border-[#223863] bg-[#040710]/85 p-2 sm:grid-cols-5 md:grid-cols-6">
              {HERO_AVATARS.map((h) => {
                const hp = getHeroPalette(h.id);
                const active = pickedAvatar === h.id;
                const selectedRoster = rosterPlayers.find(
                  (rp) => rp.name.trim().toLowerCase() === nickname.trim().toLowerCase()
                );
                const isTaken =
                  takenAvatars.includes(h.id) &&
                  !(selectedRoster?.pairName && selectedRoster.avatar === h.id);
                return (
                  <button
                    type="button"
                    key={h.id}
                    disabled={isTaken}
                    onClick={() => setPickedAvatar(h.id)}
                    title={isTaken ? `${h.name} (Đã có người chọn)` : h.name}
                    style={{
                      borderColor: active ? '#ffffff' : isTaken ? '#223863' : hp.color,
                      backgroundColor: active ? hp.bg : 'rgba(7, 18, 38, 0.9)',
                    }}
                    className={`relative flex flex-col items-center gap-1 border-2 p-1.5 text-center transition-all ${
                      isTaken
                        ? 'cursor-not-allowed opacity-35 grayscale'
                        : active
                          ? 'scale-[1.03] ring-1 ring-white'
                          : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    <HeroAvatar id={h.id} size={48} borderColor={active ? '#ffffff' : isTaken ? '#223863' : hp.color} />
                    <span className="w-full truncate text-[10px] font-bold leading-tight text-slate-100">
                      {h.name}
                    </span>
                    {isTaken && (
                      <span className="absolute right-0.5 top-0.5 bg-[#040710]/95 px-1 font-pixel text-[7px] text-[#ff2e74]">
                        ĐÃ CHỌN
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {errorMsg && <div className="shrink-0 border-2 border-[#ff2e74] bg-[#ff2e74]/20 p-2 text-center text-xs font-bold text-white">{errorMsg}</div>}
            <button type="submit" disabled={joining} className="kahoot-btn kahoot-red w-full shrink-0 py-3 text-base uppercase">
              {joining ? 'ĐANG VÀO...' : '🎄 VÀO QUẢNG TRƯỜNG GIÁNG SINH 🎄'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const self = state.selfPlayer;
  const pair = state.selfPair;
  const partner = state.selfPartner;
  const pairRank = pair ? state.pairs.findIndex((p) => p.id === pair.id) + 1 : 0;
  const facInfo = pair?.faction ? FACTION_INFO[pair.faction] : null;
  const isChamp = Boolean(pair && state.splitSteal.runtime.championPairId === pair.id && self.slot);
  const myPairColor = pair?.color ?? getHeroPalette(self.avatar).color;
  const myDisplayAvatar = pair?.avatar ?? self.avatar;

  const handleMove = (x: number, y: number) => {
    getSocket().emit('player:move', { x, y });
  };

  const handleSendAllChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = allChatDraft.trim();
    if (!text || allChatSending) return;
    setAllChatSending(true);
    const res = await emitWithAck('chat:all', { text });
    setAllChatSending(false);
    if (res.ok) {
      soundFX.pop();
      setAllChatDraft('');
    } else {
      notify(res.error || 'Không gửi được tin nhắn.', true);
    }
  };

  const renderBody = () => {
    // FINISHED: Full-Stage Grand Award Ceremony POV + Personal Rank Spotlight!
    if (state.round === 'FINISHED') {
      return (
        <AwardCeremonyStage
          state={state}
          myPairId={pair?.id ?? null}
          myRank={pair ? pairRank : null}
          selfName={self.name}
          playAudio={sfxOn && !muteGlobalToasts}
        />
      );
    }

    // LOBBY: Big Dominant Game Screen + Balanced Pair Controls & Open All-Chat Panel
    if (state.round === 'LOBBY' || !pair) {
      const openPairs = state.pairs.filter((p) => p.memberIds.length < 2);
      const lobbyMessages = state.allChat ?? [];
      const lobbyTakenAvatars = new Set<HeroAvatarId>();
      for (const pr of state.pairs) {
        if (pair && pr.id === pair.id) continue;
        lobbyTakenAvatars.add(pr.avatar);
      }
      for (const pl of state.players) {
        if (pl.isBot || pl.pairId || !pl.connected || pl.id === self.id) continue;
        lobbyTakenAvatars.add(pl.avatar);
      }
      return (
        <div className="grid items-stretch gap-3 lg:grid-cols-12">
          {/* Dominant Full-Size Game Arena */}
          <div className="flex flex-col lg:col-span-8 xl:col-span-9">
            <LiveArena
              state={state}
              controllable
              selfPlayerId={self.id}
              onMove={handleMove}
              heightClass="h-[270px] sm:h-[400px] lg:h-[clamp(420px,70vh,700px)]"
            />
          </div>

          {/* Right Command Column: Compact Pair Card + Always-Open Lobby All-Chat */}
          <div className="flex flex-col gap-2.5 lg:col-span-4 xl:col-span-3 lg:h-[clamp(380px,70vh,700px)]">
            {pair ? (
              <div style={{ borderColor: pair.color }} className="arcade-panel shrink-0 space-y-2.5 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`border px-1.5 py-0.5 font-pixel text-[8px] uppercase ${
                      partner
                        ? 'border-[#10e58f] bg-[#10e58f]/15 text-[#10e58f]'
                        : 'border-[#ffd166] bg-[#ffd166]/15 text-[#ffd166]'
                    }`}
                  >
                    {partner ? '✓ ĐÃ ĐỦ 2 NGƯỜI' : '⏳ ĐANG CHỜ 1 NGƯỜI'}
                  </span>
                  <span className="font-pixel text-[8px] uppercase" style={{ color: pair.color }}>
                    SLOT {self.slot}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <HeroAvatar id={pair.avatar} size={44} borderColor={pair.color} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-display text-base font-extrabold text-white">{pair.name}</div>
                    <div className="truncate text-[11px] text-slate-300">
                      Đồng đội: <strong className="text-white">{partner ? partner.name : 'Chưa có — chờ bạn vào'}</strong>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setChangingAvatar((v) => !v)}
                    className="kahoot-btn kahoot-yellow py-1.5 text-[10px] uppercase"
                  >
                    {changingAvatar ? 'ĐÓNG' : 'ĐỔI AVATAR ĐỘI'}
                  </button>
                  <button
                    type="button"
                    onClick={() => emitWithAck('pair:leave')}
                    className="border-2 border-[#ff2e74]/60 bg-[#2a0818] py-1.5 text-[10px] font-bold uppercase text-[#ff8fb4] hover:border-[#ff2e74] hover:bg-[#ff2e74] hover:text-white"
                  >
                    RỜI ĐỘI
                  </button>
                </div>
                {changingAvatar && (
                  <div className="grid max-h-48 grid-cols-3 gap-1.5 overflow-y-auto border-t border-white/15 pt-2">
                    {HERO_AVATARS.map((h) => {
                      const hp = getHeroPalette(h.id);
                      const active = pair.avatar === h.id;
                      const isTaken = !active && lobbyTakenAvatars.has(h.id);
                      return (
                        <button
                          key={h.id}
                          type="button"
                          disabled={isTaken}
                          title={isTaken ? `${h.name} (Đã có người/cặp khác chọn)` : h.name}
                          onClick={async () => {
                            const res = await emitWithAck('player:setAvatar', { avatar: h.id });
                            if (!res.ok) return notify(res.error || 'Không thể đổi avatar.', true);
                            setChangingAvatar(false);
                            notify(`Đã đổi avatar ${h.name} & màu thích ứng cho cả đội!`);
                          }}
                          style={{
                            borderColor: active ? '#ffffff' : isTaken ? '#223863' : hp.color,
                            backgroundColor: active ? hp.bg : '#040710',
                          }}
                          className={`relative flex flex-col items-center gap-1 border p-1 text-center ${
                            isTaken
                              ? 'cursor-not-allowed opacity-35 grayscale'
                              : active
                                ? 'arcade-card-hover ring-1 ring-white'
                                : 'arcade-card-hover opacity-85 hover:opacity-100'
                          }`}
                        >
                          <HeroAvatar id={h.id} size={34} borderColor={active ? '#ffffff' : isTaken ? '#223863' : hp.color} />
                          <span className="w-full truncate text-[9px] font-bold leading-tight text-slate-100">
                            {h.name}
                          </span>
                          {isTaken && (
                            <span className="absolute right-0.5 top-0.5 bg-[#040710]/95 px-1 font-pixel text-[6px] text-[#ff2e74]">
                              ĐÃ CHỌN
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="arcade-panel-cyan shrink-0 space-y-2.5 p-3">
                {/* Clear solo status header */}
                <div className="flex items-center justify-between gap-2 border-b border-[#223863] pb-2">
                  <div className="min-w-0">
                    <div
                      className={`font-pixel text-[9px] uppercase ${
                        self.inSoloPool ? 'text-[#10e58f]' : 'text-[#ffd166]'
                      }`}
                    >
                      {self.inSoloPool ? '🎲 ĐANG CHỜ GHÉP ĐÔI (SOLO)' : '● BẠN CHƯA CÓ ĐỘI'}
                    </div>
                    <div className="mt-0.5 text-[11px] font-bold text-slate-300">
                      {self.inSoloPool
                        ? 'Đã đăng ký bể quay Summon — có thể tự chọn đội bất cứ lúc nào.'
                        : 'Hãy chọn 1 trong các cách bên dưới để vào đội:'}
                    </div>
                  </div>
                </div>

                {/* Compact NPC Avatar row (clearly separated from team selection) */}
                <div className="flex items-center justify-between gap-2 border border-[#223863] bg-[#040710] px-2.5 py-1.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <HeroAvatar id={self.avatar} size={28} borderColor={myPairColor} />
                    <div className="min-w-0">
                      <div className="font-pixel text-[7px] uppercase text-slate-400">AVATAR CỦA BẠN</div>
                      <div className="truncate text-[11px] font-bold text-white">
                        {HERO_AVATARS.find((h) => h.id === self.avatar)?.name ?? self.avatar}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCreatingPair(false);
                      setChangingAvatar((v) => !v);
                    }}
                    className="shrink-0 border border-[#00e5ff] bg-[#06182c] px-2 py-1 font-pixel text-[9px] uppercase text-[#00e5ff] hover:bg-[#00e5ff] hover:text-[#040710]"
                  >
                    {changingAvatar ? 'ĐÓNG' : 'ĐỔI AVATAR'}
                  </button>
                </div>

                {changingAvatar && (
                  <div className="grid max-h-44 grid-cols-3 gap-1.5 overflow-y-auto border border-[#00e5ff]/50 bg-[#040710] p-1.5">
                    {HERO_AVATARS.map((h) => {
                      const hp = getHeroPalette(h.id);
                      const active = self.avatar === h.id;
                      const isTaken = !active && lobbyTakenAvatars.has(h.id);
                      return (
                        <button
                          key={h.id}
                          type="button"
                          disabled={isTaken}
                          title={isTaken ? `${h.name} (Đã có người/cặp khác chọn)` : h.name}
                          onClick={async () => {
                            const res = await emitWithAck('player:setAvatar', { avatar: h.id });
                            if (!res.ok) return notify(res.error || 'Không thể đổi avatar.', true);
                            setChangingAvatar(false);
                            notify(`Đã đổi avatar ${h.name}!`);
                          }}
                          style={{
                            borderColor: active ? '#ffffff' : isTaken ? '#223863' : hp.color,
                            backgroundColor: active ? hp.bg : '#040710',
                          }}
                          className={`relative flex flex-col items-center gap-1 border p-1 text-center ${
                            isTaken
                              ? 'cursor-not-allowed opacity-35 grayscale'
                              : active
                                ? 'arcade-card-hover ring-1 ring-white'
                                : 'arcade-card-hover opacity-85 hover:opacity-100'
                          }`}
                        >
                          <HeroAvatar id={h.id} size={32} borderColor={active ? '#ffffff' : isTaken ? '#223863' : hp.color} />
                          <span className="w-full truncate text-[8px] font-bold leading-tight text-slate-100">
                            {h.name}
                          </span>
                          {isTaken && (
                            <span className="absolute right-0.5 top-0.5 bg-[#040710]/95 px-1 font-pixel text-[6px] text-[#ff2e74]">
                              ĐÃ CHỌN
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="krillion-divider">CHỌN CÁCH LẬP ĐỘI</div>

                {/* Option 1: Join an existing open pair */}
                {openPairs.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="font-pixel text-[9px] uppercase text-[#10e58f]">
                      ĐỘI ĐANG THIẾU 1 NGƯỜI ({openPairs.length})
                    </div>
                    <div className="max-h-32 space-y-1.5 overflow-y-auto pr-0.5">
                      {openPairs.map((op) => (
                        <button
                          key={op.id}
                          type="button"
                          onClick={() => emitWithAck('pair:join', { pairId: op.id })}
                          style={{ borderColor: op.color }}
                          className="arcade-card-hover flex w-full items-center justify-between gap-2 border-2 bg-[#040710] px-2.5 py-2 text-left text-xs hover:bg-white/5"
                        >
                          <span className="flex min-w-0 items-center gap-2 font-bold text-white">
                            <HeroAvatar id={op.avatar} size={28} borderColor={op.color} />
                            <span className="truncate">{op.name}</span>
                          </span>
                          <span className="shrink-0 border border-[#10e58f] bg-[#10e58f]/15 px-1.5 py-0.5 font-pixel text-[8px] text-[#10e58f]">
                            VÀO ĐỘI →
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Option 2: Create a new pair */}
                <button
                  type="button"
                  onClick={() => {
                    setChangingAvatar(false);
                    setNewPairAvatar(self.avatar);
                    setCreatingPair((v) => !v);
                  }}
                  className="kahoot-btn kahoot-yellow w-full py-2.5 text-[11px] uppercase"
                >
                  {creatingPair ? '✕ ĐÓNG FORM TẠO ĐỘI' : '+ TẠO ĐỘI MỚI (TỰ ĐẶT TÊN)'}
                </button>

                {creatingPair && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const res = await emitWithAck('pair:create', { name: newPairName.trim(), avatar: newPairAvatar });
                      if (!res.ok) return notify(res.error || 'Lỗi.', true);
                      setCreatingPair(false);
                      setNewPairName('');
                    }}
                    className="space-y-2 border-2 border-[#ffd166] bg-[#040710] p-2.5"
                  >
                    <div className="font-pixel text-[9px] uppercase text-[#ffd166]">1. TÊN ĐỘI CỦA 2 BẠN</div>
                    <input
                      value={newPairName}
                      onChange={(e) => setNewPairName(e.target.value)}
                      placeholder="Nhập tên đội..."
                      className="w-full border border-[#223863] bg-[#0a1224] px-2.5 py-2 text-xs font-bold text-white outline-none focus:border-[#ffd166]"
                    />
                    <div className="font-pixel text-[9px] uppercase text-slate-300">2. CHỌN AVATAR ĐỘI</div>
                    <div className="grid max-h-36 grid-cols-3 gap-1 overflow-y-auto border border-white/10 p-1">
                      {HERO_AVATARS.map((h) => {
                        const hp = getHeroPalette(h.id);
                        const active = newPairAvatar === h.id;
                        const isTaken = lobbyTakenAvatars.has(h.id);
                        return (
                          <button
                            type="button"
                            key={h.id}
                            disabled={isTaken}
                            onClick={() => setNewPairAvatar(h.id)}
                            title={isTaken ? `${h.name} (Đã có người/cặp khác chọn)` : h.name}
                            style={{
                              borderColor: active ? '#ffffff' : isTaken ? '#223863' : hp.color,
                              backgroundColor: active ? hp.bg : '#040710',
                            }}
                            className={`relative flex flex-col items-center gap-0.5 border p-1 text-center ${
                              isTaken
                                ? 'cursor-not-allowed opacity-35 grayscale'
                                : active
                                  ? 'ring-1 ring-white'
                                  : 'opacity-85 hover:opacity-100'
                            }`}
                          >
                            <HeroAvatar id={h.id} size={32} borderColor={active ? '#ffffff' : isTaken ? '#223863' : hp.color} />
                            <span className="w-full truncate text-[8px] font-bold leading-tight text-slate-100">
                              {h.name}
                            </span>
                            {isTaken && (
                              <span className="absolute right-0.5 top-0.5 bg-[#040710]/95 px-1 font-pixel text-[6px] text-[#ff2e74]">
                                ĐÃ CHỌN
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCreatingPair(false)}
                        className="border-2 border-[#223863] bg-[#0a1224] py-1.5 text-[10px] font-bold uppercase text-slate-300 hover:border-white"
                      >
                        HỦY
                      </button>
                      <button type="submit" className="kahoot-btn kahoot-green col-span-2 py-1.5 text-xs uppercase">
                        XÁC NHẬN TẠO ĐỘI
                      </button>
                    </div>
                  </form>
                )}

                {/* Option 3: Join / leave solo random pool (Summon) */}
                <div className="space-y-1 border-t border-white/10 pt-2">
                  <button
                    type="button"
                    onClick={() => emitWithAck('pair:soloPool', { join: !self.inSoloPool })}
                    className={`kahoot-btn w-full py-2.5 text-[11px] uppercase ${
                      self.inSoloPool ? 'kahoot-cyan' : 'kahoot-blue'
                    }`}
                  >
                    {self.inSoloPool
                      ? '✓ ĐÃ ĐĂNG KÝ GHÉP ĐÔI (BẤM ĐỂ HỦY)'
                      : '🎲 CHƠI ĐƠN — CHỜ GHÉP NGẪU NHIÊN'}
                  </button>
                  <p className="text-center text-[10px] font-semibold leading-snug text-slate-400">
                    {self.inSoloPool
                      ? 'Bạn đang nằm trong danh sách BTC quay Summon ghép cặp.'
                      : 'Chưa có đồng đội? Bấm để vào danh sách BTC ghép đôi ngẫu nhiên.'}
                  </p>
                </div>
              </div>
            )}

            {/* ALWAYS-OPEN LOBBY CHAT ALL */}
            <div className="arcade-panel-cyan flex min-h-[260px] flex-1 flex-col overflow-hidden">
              <div className="flex shrink-0 items-center justify-between border-b-2 border-[#00e5ff]/40 bg-[#040710] px-3 py-2">
                <div className="flex items-center gap-1.5">
                  <MessageSquare className="h-3.5 w-3.5 text-[#00e5ff]" />
                  <span className="font-pixel text-[10px] uppercase text-[#00e5ff]">CHAT ALL SẢNH CHỜ</span>
                </div>
                <span className="font-pixel text-[9px] text-[#10e58f]">{state.connectedPlayerCount} ONLINE</span>
              </div>

              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2.5">
                {lobbyMessages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center px-2 text-center text-[11px] text-slate-400">
                    <div className="font-pixel text-[10px] uppercase text-[#ffd166]">QUẢNG TRƯỜNG ĐÃ MỞ!</div>
                    <p className="mt-1">Nhắn tin để giao lưu toàn phòng — tin nhắn sẽ hiện bong bóng ngay trên đầu nhân vật!</p>
                  </div>
                ) : (
                  lobbyMessages.map((m) => {
                    const isMine = m.senderId === self.id;
                    return (
                      <div key={m.id} className="flex items-start gap-2 text-xs">
                        <HeroAvatar id={m.avatar} size={24} borderColor={m.color} className="mt-0.5 shrink-0" />
                        <div className="min-w-0 flex-1 border border-[#223863] bg-[#040710]/90 px-2 py-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-bold" style={{ color: isMine ? '#ffd166' : m.color }}>
                              {m.senderName}
                              {isMine ? ' (Bạn)' : ''}
                            </span>
                            {m.pairName && (
                              <span className="shrink-0 truncate text-[9px] font-bold text-slate-500">
                                {m.pairName}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 break-words text-[12px] leading-snug text-slate-100">{m.text}</div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={lobbyChatEndRef} />
              </div>

              {/* Quick pixel emoji strip */}
              <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-t border-[#223863] bg-[#060f1f] px-2 py-1">
                {ALL_CHAT_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setAllChatDraft((prev) => (prev.length < 135 ? `${prev}${em}` : prev))}
                    className="shrink-0 border border-[#223863] bg-[#0a1224] p-0.5 hover:border-[#00e5ff]"
                    title={`Chèn ${em}`}
                  >
                    <PxEmoji emoji={em} size={16} />
                  </button>
                ))}
              </div>

              <form onSubmit={handleSendAllChat} className="flex shrink-0 items-center gap-1.5 border-t-2 border-[#223863] bg-[#040710] p-2">
                <input
                  type="text"
                  value={allChatDraft}
                  onChange={(e) => setAllChatDraft(e.target.value)}
                  placeholder="Chat All sảnh chờ..."
                  maxLength={140}
                  className="min-h-[40px] min-w-0 flex-1 border-2 border-[#223863] bg-[#0a1224] px-2.5 py-1.5 text-base font-bold text-white placeholder-slate-500 outline-none focus:border-[#00e5ff] sm:text-xs"
                />
                <button
                  type="submit"
                  disabled={!allChatDraft.trim() || allChatSending}
                  className="kahoot-btn kahoot-cyan shrink-0 px-2.5 py-1.5"
                  title="Gửi Chat All"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          </div>
        </div>
      );
    }

    // R1 QUIZ: Full-Screen Kahoot Experience (Big Question + Live Arena + Giant 2x2 Geometric Answer Pad!)
    if (state.round === 'QUIZ') {
      const q = state.quiz.question;
      const rt = state.quiz.runtime;
      const myOpt = rt.myOptionIndex;
      const rp = rt.results.find((r) => r.pairId === pair.id);
      return (
        <div className="space-y-3">
          <div className="arcade-panel-pink space-y-2 p-3 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 bg-[#ff2e74] px-2.5 py-0.5 font-pixel text-[10px] uppercase text-white">
                VÒNG 1 • CÂU {rt.questionIndex + 1}/{state.contentCounts.quiz} • +{q?.points ?? 0} <SSIcon size={12} />
              </span>
              <span className="border border-[#00e5ff] bg-[#040710] px-2.5 py-0.5 font-pixel text-[10px] text-[#00e5ff]">
                {rt.submittedPlayerIds.length}/{state.connectedPlayerCount} ĐÃ CHỐT
              </span>
            </div>
            <div className="flex items-start justify-between gap-2.5">
              <p className="font-display text-lg font-extrabold leading-snug text-white sm:text-2xl">
                {q?.prompt || 'Sẵn sàng vào câu hỏi!'}
              </p>
              {q?.relatedImages && q.relatedImages.length > 0 && (
                <div className="flex shrink-0 items-center gap-1">
                  {q.relatedImages.slice(0, 3).map((src, i) => (
                    <img
                      key={i}
                      src={src}
                      alt=""
                      className="h-9 w-9 border-2 border-[#ffd166] bg-[#040710] object-cover sm:h-11 sm:w-11"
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
              label="VÒNG 1 • KHỞI ĐỘNG"
              idleLabel={rt.status === 'IDLE' ? 'ĐANG CHỜ CÂU HỎI...' : rt.status === 'LOCKED' ? 'ĐÃ HẾT GIỜ!' : undefined}
              size="compact"
            />
          </div>

          {/* Mobile: Answer Pad First (thumb-friendly), Arena below | Desktop: Wide Arena Left (8) + Compact Answer Pad Right (4) */}
          <div className="flex flex-col-reverse gap-3 lg:grid lg:grid-cols-12 lg:items-stretch">
            <div className="flex flex-col lg:col-span-8">
              <LiveArena state={state} controllable={rt.status === 'OPEN'} selfPlayerId={self.id} onMove={handleMove} heightClass="h-[220px] sm:h-[340px] lg:h-full lg:min-h-[380px]" />
            </div>

            <div className="flex flex-col justify-between gap-2 lg:col-span-4">
              {q && rt.status !== 'IDLE' ? (
                <div className="grid flex-1 grid-cols-2 gap-2">
                  {q.options.map((opt, idx) => {
                    const isPicked = myOpt === idx;
                    const isRevealedCorrect = rt.status === 'REVEALED' && q.correctIndex === idx;
                    const isRevealedWrong = rt.status === 'REVEALED' && isPicked && q.correctIndex !== idx;
                    return (
                      <button
                        key={idx}
                        disabled={rt.status !== 'OPEN'}
                        onClick={() => { soundFX.pop(); void emitWithAck('quiz:submit', { optionIndex: idx }); }}
                        className={`kahoot-btn ${KAHOOT_BTN[idx]} relative flex min-h-[78px] w-full min-w-0 flex-col items-stretch justify-between p-2.5 text-left sm:min-h-[88px] sm:p-3 ${
                          isRevealedCorrect
                            ? 'ring-4 ring-[#10e58f] brightness-110'
                            : isRevealedWrong
                            ? 'opacity-65 ring-4 ring-white'
                            : isPicked
                            ? 'ring-4 ring-white brightness-110'
                            : rt.status === 'REVEALED'
                            ? 'opacity-40'
                            : ''
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center border-2 border-black/40 bg-black/25 font-pixel text-xs leading-none">
                            {OPT_SHAPES[idx]}
                          </span>
                          <span className="shrink-0 border border-black/30 bg-black/20 px-1.5 py-0.5 font-pixel text-[9px] leading-none">
                            {isRevealedCorrect ? '✓ ĐÚNG!' : isPicked ? '✓ CHỌN' : OPT_LETTERS[idx]}
                          </span>
                        </div>
                        <span className="mt-2 w-full break-words font-display text-sm font-extrabold leading-tight sm:text-base">
                          {opt}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="arcade-panel flex flex-1 flex-col items-center justify-center p-6 text-center">
                  <div className="font-pixel text-xs text-[#ffd166]">ĐANG CHỜ CÂU HỎI</div>
                  <div className="mt-2 text-sm font-bold text-slate-300">
                    Khi bắt đầu câu hỏi, đồng hồ sẽ chạy ngay và đáp án tự động tiết lộ khi hết giờ!
                  </div>
                </div>
              )}

              {rt.status === 'REVEALED' && rp && (
                <div
                  className={`border-2 p-4 text-center shadow-[0_4px_0_#040710] ${
                    rp.pointsAwarded > 0
                      ? 'border-[#10e58f] bg-[#07261b]'
                      : 'border-[#ff2e74] bg-[#2a0817]'
                  }`}
                >
                  <div className="pixel-glitch-sm font-display text-xl font-extrabold uppercase text-white">
                    {rp.dualAttack
                      ? '⚡ CẢ HAI CÙNG ĐÚNG!'
                      : rp.fifteenPercentER
                      ? '⚠️ 1 ĐÚNG 1 SAI — TRỪ 50% ĐIỂM!'
                      : rp.pointsAwarded > 0
                      ? '✅ CHÍNH XÁC!'
                      : '❌ CHƯA ĐÚNG RỒI!'}
                  </div>
                  <div className="mt-1 flex items-center justify-center gap-1 font-pixel text-xl text-[#ffd166]">
                    +{rp.pointsAwarded} <SSIcon size={18} />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    // R2 OLYMPIA VƯỢT CHƯỚNG NGẠI VẬT (Centered, Symmetrical 50/50 Layout + Always-Visible Top Timer!)
    if (state.round === 'OBSTACLE' && state.obstacle) {
      const obs = state.obstacle;
      const row = obs.activeRowIndex !== null ? obs.rows[obs.activeRowIndex] : null;
      const myTip = self.slot === 'A' ? row?.clueA : row?.clueB;
      const isLockedBuzz = obs.lockedBuzzPairIds.includes(pair.id);
      const isMyActiveBuzz = Boolean(obs.activeBuzz && obs.activeBuzz.pairId === pair.id);
      const isOtherActiveBuzz = Boolean(obs.activeBuzz && obs.activeBuzz.pairId !== pair.id);
      const cleanTyped = obsRowText.replace(/\s+/g, '');

      const keywordRaw = obs.keywordRevealed && obs.mainKeyword ? obs.mainKeyword.toUpperCase() : null;
      const keywordChars = (
        keywordRaw ?? obs.mainKeywordMask.replace(/ {2}/g, '§').replace(/ /g, '').replace(/§/g, ' ')
      ).split('');

      return (
        <div className="mx-auto max-w-[1360px] space-y-3">
          {/* ALWAYS-VISIBLE TOP COUNTDOWN BAR FOR ROUND 2 */}
          <CountdownHUD
            endsAt={row?.status === 'OPEN' ? obs.endsAt : null}
            startedAt={obs.startedAt}
            durationSec={obs.durationSec ?? 20}
            serverTime={state.serverTime}
            label={
              row
                ? `VÒNG 2 • HÀNG NGANG #${row.rowIndex + 1} (${row.letterCount} CHỮ CÁI)`
                : 'VÒNG 2 • CHƯỚNG NGẠI VẬT'
            }
            idleLabel={
              obs.keywordRevealed
                ? '🏆 ĐÃ GIẢI MÃ CHƯỚNG NGẠI VẬT!'
                : row?.status === 'LOCKED'
                ? '⏱️ HẾT GIỜ — CHỜ MC CHẤM!'
                : row?.status === 'REVEALED'
                ? `ĐÁP ÁN: ${row.answer}`
                : 'CHỜ MC MỞ HÀNG NGANG (1 → 4) • 20S'
            }
            size="normal"
          />

          {/* ZONE 1: HERO MAIN OBSTACLE KEYWORD BANNER (WARM CRIMSON & GOLD) */}
          <div className="border-4 border-[#ffd166] bg-[#1e0b16] p-4 shadow-[0_6px_0_#040710] sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#ffd166]/45 pb-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="bg-[#ffd166] px-2.5 py-0.5 font-pixel text-[10px] font-bold uppercase text-[#040710]">
                  ★ TỪ KHÓA CHƯỚNG NGẠI VẬT ★
                </span>
                <span className="pixel-glitch-sm font-display text-base font-extrabold uppercase text-white sm:text-xl">
                  {obs.puzzleTitle}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 border-2 border-[#ffd166] bg-[#040710] px-2.5 py-0.5 font-pixel text-[10px] text-[#ffd166]">
                  +{obs.currentBonusPoints} <SSIcon size={12} />
                </span>
                <span className="border-2 border-[#ff2e74] bg-[#040710] px-2.5 py-0.5 font-pixel text-[10px] text-[#ff8fb4]">
                  {obs.mainKeywordLength} CHỮ CÁI
                </span>
              </div>
            </div>

            {/* Prominent Olympia Keyword Tiles */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 py-1 sm:gap-2">
              {keywordChars.map((ch, idx) =>
                ch === ' ' ? (
                  <div key={idx} className="w-4 sm:w-5" />
                ) : (
                  <div
                    key={idx}
                    className={`flex h-9 w-7 items-center justify-center border-2 font-display text-base font-extrabold uppercase sm:h-12 sm:w-10 sm:text-2xl ${
                      obs.keywordRevealed
                        ? 'border-[#10e58f] bg-[#10e58f] text-[#040710] shadow-[0_4px_0_#040710,0_0_16px_rgba(16,229,143,0.6)]'
                        : 'border-[#ffd166] bg-[#040710] text-[#ffd166] shadow-[0_4px_0_#040710,0_0_12px_rgba(255,209,102,0.28)]'
                    }`}
                  >
                    {obs.keywordRevealed ? ch : '?'}
                  </div>
                )
              )}
            </div>
          </div>

          {/* CLEAR OLYMPIA DIVIDER SEPARATING MAIN CNV FROM HORIZONTAL ROWS */}
          <div className="flex items-center gap-3 py-0.5">
            <div className="h-[3px] flex-1 bg-[#00e5ff]/60" />
            <span className="border-2 border-[#00e5ff] bg-[#041428] px-3 py-0.5 font-pixel text-[9px] uppercase tracking-wider text-[#00e5ff]">
              ▼ PHẦN Ô CHỮ HÀNG NGANG (4 GỢI Ý) ▼
            </span>
            <div className="h-[3px] flex-1 bg-[#00e5ff]/60" />
          </div>

          {/* High-Contrast 4-Row Olympia Tracker + Mystery Picture Preview (Player POV!) */}
          <div className="grid items-stretch gap-3 md:grid-cols-12">
            <div className="arcade-panel flex flex-col justify-between gap-2 p-3 md:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-pixel text-[9px] uppercase text-[#00e5ff]">
                  HÌNH GỢI Ý ({obs.revealedPieces.filter(Boolean).length}/4 HÀNG)
                </span>
                <span className="border border-[#ffd166]/80 bg-[#040710] px-1.5 py-0.5 font-pixel text-[8px] text-[#ffd166]">
                  {obs.keywordRevealed
                    ? 'RÕ 100%'
                    : ['SIÊU MỜ • 3.0×', 'RẤT MỜ • 2.6×', 'MỜ • 2.0×', 'LỘ DẦN • 1.45×', 'GẦN RÕ'][
                        Math.min(obs.revealedPieces.filter(Boolean).length, 4)
                      ]}
                </span>
              </div>
              {(() => {
                const tileOwner = [0, 2, 1, 3, 3, 1, 0, 2, 2, 3, 1, 0];
                const openCount = obs.keywordRevealed ? 4 : obs.revealedPieces.filter(Boolean).length;
                const stageEffects = [
                  { blur: 24, zoom: 3.0, gray: 100 },
                  { blur: 16, zoom: 2.6, gray: 100 },
                  { blur: 10, zoom: 2.0, gray: 70 },
                  { blur: 5, zoom: 1.45, gray: 35 },
                  { blur: 2, zoom: 1.0, gray: 0 },
                ];
                const fx = stageEffects[Math.min(openCount, 4)];
                const imgStyle = obs.keywordRevealed
                  ? { filter: 'none', transform: 'scale(1)' }
                  : {
                      filter: `blur(${fx.blur}px) grayscale(${fx.gray}%) contrast(1.08)`,
                      transform: `scale(${fx.zoom})`,
                    };
                return (
                  <div className="relative h-44 w-full overflow-hidden border-2 border-[#ffd166] bg-[#040710] sm:h-52">
                    {obs.imageUrl ? (
                      <img
                        src={obs.imageUrl}
                        alt={obs.puzzleTitle}
                        style={imgStyle}
                        className="h-full w-full object-cover transition-all duration-700"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center font-pixel text-[9px] text-slate-500">
                        KHÔNG CÓ ẢNH GỢI Ý
                      </div>
                    )}
                    <div className="absolute inset-0 grid grid-cols-4 grid-rows-3">
                      {tileOwner.map((ownerRow, idx) => {
                        const isOpen = obs.keywordRevealed || Boolean(obs.revealedPieces[ownerRow]);
                        return (
                          <div
                            key={idx}
                            className={`flex items-center justify-center border border-[#223863]/70 transition-all duration-500 ${
                              isOpen ? 'bg-transparent opacity-0' : 'bg-[#071124]/96 opacity-100'
                            }`}
                          >
                            {!isOpen && (
                              <span className="font-pixel text-[10px] text-[#00e5ff]/75">#{ownerRow + 1}</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="flex flex-col justify-between gap-2 md:col-span-7">
              <div className="grid grid-cols-2 gap-2">
                {obs.rows.map((r) => (
                  <div
                    key={r.id}
                    className={`border-2 px-2.5 py-2.5 text-center text-xs font-extrabold shadow-[0_3px_0_#040710] ${
                      r.status === 'REVEALED'
                        ? 'border-[#10e58f] bg-[#07261b] text-[#10e58f]'
                        : obs.activeRowIndex === r.rowIndex
                        ? 'border-[#00e5ff] bg-[#06213c] text-[#00e5ff]'
                        : 'border-[#34538a] bg-[#07142b] text-slate-200'
                    }`}
                  >
                    Hàng #{r.rowIndex + 1}: {r.status === 'REVEALED' ? r.answer : `${r.letterCount} chữ`}
                  </div>
                ))}
              </div>
              {obs.hintCategory && (
                <div className="border-2 border-[#223863] bg-[#040710]/90 px-3 py-2 text-xs font-bold text-slate-300">
                  Chủ đề: <span className="text-[#ffd166]">{obs.hintCategory}</span>
                </div>
              )}
            </div>
          </div>

          {/* Symmetrical 50/50 Bottom Row: Left = Cyan Row Question & Input | Right = Crimson/Gold CNV Buzzer */}
          <div className="grid items-stretch gap-3 md:grid-cols-2">
            {row && row.status !== 'HIDDEN' ? (
              <div className="arcade-panel-cyan flex flex-col justify-between gap-2.5 bg-[#051428]/95 p-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-extrabold uppercase text-[#00e5ff]">
                    <span>HÀNG NGANG #{row.rowIndex + 1} • {row.letterCount} CHỮ</span>
                    <span className="inline-flex items-center gap-1 font-pixel text-[10px] text-[#ffd166]">+{row.points} <SSIcon size={12} /></span>
                  </div>
                  <p className="font-display text-base font-extrabold leading-snug text-white sm:text-lg">{row.question}</p>
                  {myTip && (
                    <div className="flex items-center justify-between gap-2 border-2 border-[#00e5ff]/60 bg-[#040710]/95 px-2.5 py-1.5 text-xs text-[#00e5ff]">
                      <span>
                        <Sparkles className="mr-1 inline h-3.5 w-3.5 text-[#ffd166]" />
                        <strong>Gợi ý Slot {self.slot}:</strong> {myTip}
                      </span>
                      <button onClick={() => setChatOpen(true)} className="shrink-0 border border-[#00e5ff] px-2 py-0.5 text-[10px] font-bold">
                        CHAT
                      </button>
                    </div>
                  )}
                </div>

                {row.status === 'OPEN' && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const res = await emitWithAck('obstacle:submitRow', { rowIndex: row.rowIndex, text: obsRowText });
                      if (!res.ok) return notify(res.error || 'Lỗi!', true);
                      soundFX.pop();
                      notify(row.needsPartner ? 'Đã gửi bản nháp cho đồng đội đối chiếu!' : 'Đã gửi đáp án hàng ngang!');
                    }}
                    className="space-y-2 pt-1"
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                      <span>SỐ CHỮ: <strong className={cleanTyped.length === row.letterCount ? 'text-[#10e58f]' : 'text-[#ffd166]'}>{cleanTyped.length}/{row.letterCount}</strong></span>
                      {row.mySubmission && <span className="text-[#10e58f]">✓ ĐỒNG LÒNG: "{row.mySubmission.text}"</span>}
                    </div>
                    {row.needsPartner && !row.mySubmission && (row.myDraft || row.partnerDraft) && (
                      <div className={`border-2 p-2 text-[11px] font-bold ${row.draftConflict ? 'border-[#ff2e74] bg-[#ff2e74]/15 text-white' : 'border-[#00e5ff] bg-[#00e5ff]/10 text-[#00e5ff]'}`}>
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <span>
                            BẠN: <strong className="uppercase text-white">{row.myDraft ?? '—'}</strong>
                            {' • '}
                            ĐỒNG ĐỘI: <strong className="uppercase text-[#ffd166]">{row.partnerDraft ?? 'Đang nhập...'}</strong>
                          </span>
                          {row.partnerDraft && (
                            <button
                              type="button"
                              onClick={async () => {
                                const pick = row.partnerDraft!;
                                setObsRowText(pick);
                                const res = await emitWithAck('obstacle:submitRow', { rowIndex: row.rowIndex, text: pick });
                                if (!res.ok) return notify(res.error || 'Lỗi!', true);
                                soundFX.correct();
                                notify(`Đã thống nhất: "${pick}"`);
                              }}
                              className="border border-[#ffd166] bg-[#ffd166] px-2 py-0.5 font-pixel text-[9px] font-bold text-[#040710]"
                            >
                              CHỌN THEO ĐỒNG ĐỘI
                            </button>
                          )}
                        </div>
                        {row.draftConflict && (
                          <div className="mt-1 text-[10px] text-[#ffd166]">
                            ⚠ Hai bạn đang lệch đáp án — sửa lại hoặc bấm chọn theo nhau để chốt!
                          </div>
                        )}
                      </div>
                    )}
                    <div className="flex gap-2">
                      <input
                        value={obsRowText}
                        onChange={(e) => setObsRowText(e.target.value)}
                        placeholder={`Nhập ${row.letterCount} chữ cái...`}
                        className="min-h-[44px] flex-1 border-2 border-[#ffd166] bg-[#040710] px-3 py-2 text-base font-extrabold uppercase text-white sm:text-sm"
                      />
                      <button type="submit" className="kahoot-btn kahoot-green min-h-[44px] px-4">
                        <Send className="h-4 w-4" />
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              <div className="arcade-panel flex flex-col items-center justify-center p-5 text-center text-sm font-bold text-slate-300">
                <div className="font-pixel text-[10px] text-[#ffd166]">HÀNG NGANG</div>
                <div className="mt-1.5">Chờ MC mở hàng ngang tiếp theo (1 → 4)!</div>
              </div>
            )}

            {!obs.keywordRevealed ? (
              <div className="arcade-panel-pink flex flex-col justify-between gap-2.5 p-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-extrabold uppercase text-[#ffd166]">
                    <span className="flex items-center gap-1.5"><BellRing className="h-4 w-4" /> GIẢI CHƯỚNG NGẠI VẬT!</span>
                    <span className="inline-flex items-center gap-1 font-pixel text-[10px]">+{obs.currentBonusPoints} <SSIcon size={12} /></span>
                  </div>
                  <p className="text-xs font-bold text-slate-300">
                    Đoán ra từ khóa ({obs.mainKeywordLength} chữ cái) bất cứ lúc nào để bấm chuông ăn trọn điểm!
                  </p>
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (isLockedBuzz || isOtherActiveBuzz) return;
                    if (isMyActiveBuzz) {
                      const res = await emitWithAck('obstacle:buzzAnswer', { guessText: keywordGuess });
                      if (!res.ok) return notify(res.error || 'Không gửi được đáp án!', true);
                      soundFX.pop();
                      notify('Đã gửi đáp án CNV lên màn hình!');
                      return;
                    }
                    const res = await emitWithAck('obstacle:buzzKeyword', { guessText: keywordGuess });
                    if (!res.ok) return notify(res.error || 'Không bấm được!', true);
                    soundFX.buzzer();
                    notify(
                      obs.myPairPendingBuzz && obs.myPairPendingBuzz.playerId !== self.id
                        ? '🔔 ĐÃ NỔ CHUÔNG 2/2!'
                        : 'Đã gửi tín hiệu bấm chuông!'
                    );
                  }}
                  className="space-y-2"
                >
                  {!isLockedBuzz && obs.myPairPendingBuzz && !obs.activeBuzz && (
                    <div className={`border-2 px-2.5 py-1.5 text-[11px] font-bold ${obs.myPairPendingBuzz.playerId === self.id ? 'border-[#ffd166] bg-[#ffd166]/15 text-[#ffd166]' : 'animate-pulse border-[#10e58f] bg-[#10e58f]/15 text-[#10e58f]'}`}>
                      {obs.myPairPendingBuzz.playerId === self.id
                        ? '⏳ Bạn đã bấm chuông — chờ đồng đội bấm xác nhận 2/2!'
                        : `🔔 ${obs.myPairPendingBuzz.playerName} muốn bấm chuông${obs.myPairPendingBuzz.guessText ? `: "${obs.myPairPendingBuzz.guessText}"` : ''}! Bấm theo để NỔ CHUÔNG!`}
                    </div>
                  )}
                  {isMyActiveBuzz && (
                    <div className="border-2 border-[#10e58f] bg-[#10e58f]/15 px-2.5 py-1.5 text-[11px] font-bold text-[#10e58f]">
                      🔔 ĐỘI BẠN ĐÃ NỔ CHUÔNG! Gõ từ khóa bên dưới (hiển thị trực tiếp trên sân khấu) & nhấn Enter để gửi!
                    </div>
                  )}
                  <input
                    value={keywordGuess}
                    onChange={(e) => {
                      const v = e.target.value;
                      setKeywordGuess(v);
                      if (isMyActiveBuzz) {
                        getSocket().emit('obstacle:buzzDraft', { guessText: v });
                      }
                    }}
                    disabled={isLockedBuzz || isOtherActiveBuzz}
                    placeholder={
                      isMyActiveBuzz
                        ? 'Gõ từ khóa CNV & nhấn Enter gửi...'
                        : `Nhập từ khóa (${obs.mainKeywordLength} chữ cái)...`
                    }
                    className="min-h-[44px] w-full border-2 border-[#ff2e74] bg-[#040710] px-3 py-2 text-base font-extrabold uppercase text-white disabled:opacity-50 sm:text-sm"
                  />
                  <button
                    type="submit"
                    disabled={isLockedBuzz || isOtherActiveBuzz}
                    className={`kahoot-btn w-full py-3.5 text-sm uppercase ${isMyActiveBuzz ? 'kahoot-green' : 'kahoot-red'}`}
                  >
                    {isLockedBuzz
                      ? '🔒 ĐÃ HẾT QUYỀN BẤM CHUÔNG'
                      : isMyActiveBuzz
                      ? '📨 GỬI / CẬP NHẬT ĐÁP ÁN CNV'
                      : obs.activeBuzz
                      ? `${obs.activeBuzz.pairName} ĐANG TRẢ LỜI...`
                      : obs.myPairPendingBuzz && obs.myPairPendingBuzz.playerId !== self.id
                      ? '🔔 XÁC NHẬN BẤM CHUÔNG (2/2)!'
                      : '🔔 BẤM CHUÔNG GIẢI CNV!'}
                  </button>
                </form>
              </div>
            ) : (
              <div className="arcade-panel-gold flex flex-col items-center justify-center p-5 text-center">
                <div className="font-pixel text-xs text-[#10e58f]">✓ ĐÃ LỘ CHƯỚNG NGẠI VẬT</div>
                <div className="pixel-glitch-sm mt-2 font-display text-2xl font-extrabold uppercase text-[#ffd166]">
                  {obs.mainKeyword}
                </div>
              </div>
            )}
          </div>
        </div>
      );
    }

    // R3 CONTINUOUS AUTO-PAINT TERRITORY (Full-Width 2-Column Kahoot Blitz!)
    if (state.round === 'TERRITORY') {
      const rt = state.territory.runtime;
      const curQ = rt.currentQuestion;
      const approxServerNow = Date.now() + serverOffsetRef.current;
      const onCooldown = Boolean(rt.myCooldownUntil && rt.myCooldownUntil > approxServerNow);
      return (
        <div className="space-y-3">
          <div className="grid gap-2.5 sm:grid-cols-12">
            {facInfo && (
              <div className="flex flex-wrap items-center justify-between gap-1 border-2 px-3 py-1.5 text-xs font-extrabold uppercase sm:col-span-5" style={{ borderColor: facInfo.color, background: facInfo.bgHex }}>
                <span className="flex items-center gap-1.5"><E7Icon id={facInfo.icon} size={18} /> {facInfo.name}</span>
                <span className="inline-flex items-center gap-1 font-pixel text-[9px] text-[#ffd166]">
                  ✓ {rt.myCorrectCount ?? 0} • THẮNG PHE +{state.territory.winningFactionBonus} <SSIcon size={11} />
                </span>
              </div>
            )}
            <div className={facInfo ? 'sm:col-span-7' : 'sm:col-span-12'}>
              <CountdownHUD
                endsAt={rt.phase === 'BLITZ' ? rt.endsAt : null}
                startedAt={rt.startedAt}
                durationSec={state.territory.blitzDurationSec}
                serverTime={state.serverTime}
                label={`TÔ ĐỊA HÌNH ${state.territory.cols}×${state.territory.rows} (20S CUỐI X2 Ô!)`}
                idleLabel={rt.phase === 'IDLE' ? `CHỜ MC BẮT ĐẦU ${state.territory.blitzDurationSec}S` : 'ĐÃ TỔNG KẾT!'}
                size="compact"
              />
            </div>
          </div>

          <div className="flex flex-col-reverse gap-3 lg:grid lg:grid-cols-12 lg:items-stretch">
            <div className="flex flex-col lg:col-span-8">
              <LiveArena state={state} heightClass="h-[230px] sm:h-[360px] lg:h-full lg:min-h-[400px]" showTerritoryGrid />
            </div>

            <div className="flex flex-col gap-2 lg:col-span-4">
              {blitzFlash && (
                <div className={`border-2 p-2 text-center font-pixel text-xs uppercase ${blitzFlash.kind === 'ok' ? 'border-[#10e58f] bg-[#10e58f]/20 text-[#10e58f]' : 'border-[#ff2e74] bg-[#ff2e74]/25 text-white'}`}>
                  {blitzFlash.text}
                </div>
              )}

              {rt.phase === 'BLITZ' && curQ ? (
                <div className="flex flex-1 flex-col gap-2">
                  <div className="arcade-panel-cyan p-3 font-display text-base font-extrabold leading-snug text-white sm:text-lg">
                    {curQ.prompt}
                  </div>
                  <div className="grid flex-1 grid-cols-2 gap-2">
                    {curQ.options.map((opt, idx) => (
                      <button
                        key={`${curQ.id}-${idx}`}
                        disabled={onCooldown}
                        onClick={async () => {
                          const res = await emitWithAck<{ correct: boolean; tilesPainted: number; streak: number; stolen: boolean }>('territory:answer', { optionIndex: idx });
                          if (!res.ok) return notify(res.error || 'Chờ!', true);
                          if (res.data?.correct) soundFX.correct();
                          else soundFX.failER();
                          setBlitzFlash(res.data?.correct ? { kind: 'ok', text: `${res.data.stolen ? '⚔️ TÔ ĐÈ ĐỊCH' : '🎨 TÔ'} +${res.data.tilesPainted} Ô!` } : { kind: 'bad', text: '✗ SAI RỒI! CHỜ 1.5S' });
                          if (blitzFlashTimerRef.current) window.clearTimeout(blitzFlashTimerRef.current);
                          blitzFlashTimerRef.current = window.setTimeout(() => setBlitzFlash(null), 1000);
                        }}
                        className={`kahoot-btn ${KAHOOT_BTN[idx]} flex min-h-[76px] w-full min-w-0 flex-col items-stretch justify-between p-2.5 text-left sm:min-h-[84px] sm:p-3`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center border-2 border-black/40 bg-black/25 font-pixel text-xs leading-none">
                            {OPT_SHAPES[idx]}
                          </span>
                          <span className="shrink-0 border border-black/30 bg-black/20 px-1.5 py-0.5 font-pixel text-[9px] leading-none">
                            {OPT_LETTERS[idx]}
                          </span>
                        </div>
                        <span className="mt-2 w-full break-words font-display text-xs font-extrabold leading-tight sm:text-sm">{opt}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="arcade-panel flex flex-1 items-center justify-center p-6 text-center text-sm font-bold text-slate-300">
                  {rt.phase === 'FINISHED' ? 'Đã hết giờ Blitz! Xem tổng kết trên màn hình Stage!' : `Chờ MC bấm bắt đầu ${state.territory.blitzDurationSec}s tô địa hình...`}
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    // R4 VIDEO RUSH — Full 16:9 Video/Image + Fullscreen + Instant Answer Bar for Player POV!
    if (state.round === 'VIDEO_RUSH' && state.videoRush.item) {
      const rt = state.videoRush.runtime;
      const item = state.videoRush.item;
      return (
        <div className="mx-auto max-w-[1200px] space-y-2.5">
          <div className="arcade-panel-gold space-y-2 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-display text-sm font-extrabold uppercase text-[#ffd166] sm:text-base">{item.title}</div>
              <span className="border border-[#00e5ff] bg-[#040710] px-2 py-0.5 font-pixel text-[9px] text-[#00e5ff]">
                {rt.submittedPairIds.length}/{state.pairs.length} ĐỘI ĐÃ CHỐT
              </span>
            </div>
            <CountdownHUD
              endsAt={rt.status === 'PLAYING' ? rt.endsAt : null}
              startedAt={rt.startedAt}
              durationSec={item.durationSec}
              serverTime={state.serverTime}
              label="VÒNG 4 • TĂNG TỐC"
              idleLabel={rt.status === 'IDLE' ? 'CHỜ PHÁT VIDEO...' : rt.status === 'LOCKED' ? 'ĐÃ HẾT GIỜ!' : undefined}
              size="compact"
            />
          </div>

          {/* Live 16:9 Video / Slow-Reveal Image with Fullscreen Support */}
          <VideoRushStage
            item={item}
            status={rt.status}
            startedAt={rt.startedAt}
            serverTime={state.serverTime}
            state={state}
            selfPairId={pair.id}
            compact
          />

          {rt.status === 'PLAYING' && (
            <div className="space-y-2">
              {rt.needsPartner && !rt.mySubmission && (rt.myDraft || rt.partnerDraft) && (
                <div className={`border-2 px-3 py-2 text-xs font-bold ${rt.draftConflict ? 'border-[#ff2e74] bg-[#ff2e74]/15 text-white' : 'border-[#00e5ff] bg-[#00e5ff]/10 text-[#00e5ff]'}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      BẠN: <strong className="uppercase text-white">{rt.myDraft ?? '—'}</strong>
                      {' • '}
                      ĐỒNG ĐỘI: <strong className="uppercase text-[#ffd166]">{rt.partnerDraft ?? 'Đang gõ...'}</strong>
                    </span>
                    {rt.partnerDraft && (
                      <button
                        type="button"
                        onClick={async () => {
                          const pick = rt.partnerDraft!;
                          setVideoText(pick);
                          const res = await emitWithAck('video:submit', { text: pick });
                          if (!res.ok) return notify(res.error || 'Lỗi!', true);
                          soundFX.correct();
                          notify(`⚡ Đã đồng lòng chốt: "${pick}"`);
                        }}
                        className="border border-[#ffd166] bg-[#ffd166] px-2.5 py-1 font-pixel text-[9px] font-bold text-[#040710]"
                      >
                        CHỌN THEO ĐỒNG ĐỘI
                      </button>
                    )}
                  </div>
                  {rt.draftConflict && (
                    <div className="mt-1 text-[11px] text-[#ffd166]">
                      ⚠ Lệch đáp án! Sửa lại hoặc bấm chọn theo đồng đội để tính giờ chốt!
                    </div>
                  )}
                </div>
              )}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await emitWithAck('video:submit', { text: videoText });
                  if (!res.ok) return notify(res.error || 'Lỗi!', true);
                  soundFX.pop();
                  notify(rt.needsPartner ? 'Đã gửi đáp án — khớp với đồng đội để chốt tốc độ!' : 'Đã chốt tốc độ!');
                }}
                className="arcade-panel flex flex-col gap-2 p-3 sm:flex-row"
              >
                <input
                  value={videoText}
                  onChange={(e) => setVideoText(e.target.value)}
                  placeholder="Gõ đáp án (cả 2 khớp sẽ tự chốt)..."
                  className="min-h-[44px] flex-1 border-2 border-[#ffd166] bg-[#040710] px-3 py-2.5 text-base font-bold text-white outline-none focus:border-[#00e5ff] sm:text-sm"
                />
                <button type="submit" className="kahoot-btn kahoot-yellow px-6 py-2.5 text-sm uppercase">
                  ⚡ GỬI NGAY!
                </button>
              </form>
            </div>
          )}
          {rt.mySubmission && (
            <div className="border-2 border-[#00e5ff] bg-[#00e5ff]/10 px-3 py-2 text-center text-xs font-bold text-[#00e5ff]">
              ✓ ĐÃ ĐỒNG LÒNG CHỐT: "{rt.mySubmission.text}" ({(rt.mySubmission.elapsedMs / 1000).toFixed(2)}s)
            </div>
          )}
          {rt.submittedEntries && rt.submittedEntries.length > 0 && (
            <div className="arcade-panel p-2.5">
              <div className="mb-1.5 text-[10px] font-extrabold uppercase text-[#ffd166]">
                ⚡ THỨ TỰ CHỐT ({rt.submittedEntries.length}/{state.pairs.length} ĐỘI)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {rt.submittedEntries.map((ent, idx) => {
                  const pr = state.pairs.find((x) => x.id === ent.pairId);
                  return pr ? (
                    <span
                      key={ent.pairId}
                      style={{ borderColor: pr.color }}
                      className="inline-flex items-center gap-1 border bg-[#040710] px-2 py-0.5 text-[10px] font-bold text-white"
                    >
                      <span className="text-[#ffd166]">#{idx + 1}</span>
                      <HeroAvatar id={pr.avatar} size={20} borderColor={pr.color} />
                      <span className="max-w-[78px] truncate">{pr.name}</span>
                      <span className="text-[#00e5ff]">{(ent.elapsedMs / 1000).toFixed(1)}s</span>
                    </span>
                  ) : null;
                })}
              </div>
            </div>
          )}
          {rt.status === 'REVEALED' && <div className="arcade-panel-cyan p-3 text-center text-sm font-bold">ĐÁP ÁN: <strong className="text-[#10e58f]">{rt.revealedAnswer}</strong></div>}
        </div>
      );
    }

    // R5: BOM QUÀ GIÁNG SINH (5-Wave Multi-Bomb + Surprise Events + Interactive Arena Targeting!)
    if (state.round === 'BOMB_PASS') {
      const bp = state.bombPass;
      const rt = bp.runtime;
      const isHolder = Boolean(rt.myBombId) && rt.phase === 'ACTIVE';
      const isGolden = rt.myBombKind === 'GOLDEN';
      const activeBombs = (rt.bombs ?? []).filter((b) => b.kind === 'BOMB');
      const approxServerNow = Date.now() + serverOffsetRef.current;
      const stunned = Boolean(rt.myStunUntil && rt.myStunUntil > approxServerNow);
      const otherPairs = state.pairs.filter((p) => p.id !== pair.id);
      const canThrowNow = Boolean(isHolder && rt.targetSelectEndsAt);

      const handleThrowTo = async (targetId: string, targetName?: string) => {
        const res = await emitWithAck<{ passedTo: string }>('bomb:target', { targetPairId: targetId });
        if (!res.ok) return notify(res.error || 'Lỗi!', true);
        soundFX.bombPass();
        notify(`💣 Đã ném sang ${res.data?.passedTo ?? targetName ?? 'đối thủ'}! +${bp.passReward} SS!`);
      };

      return (
        <div className="space-y-3">
          <CountdownHUD
            endsAt={rt.phase === 'ACTIVE' ? rt.endsAt : null}
            startedAt={rt.startedAt}
            durationSec={bp.durationSec}
            serverTime={state.serverTime}
            label={`VÒNG 5 • ĐỢT ${rt.currentWave || 1}/${rt.totalWaves || 5} ${rt.activeEvent ? `• ${rt.activeEvent.title}` : ''}`}
            idleLabel={rt.phase === 'EXPLODED' ? '💥 BOM ĐÃ NỔ!' : 'CHỜ MC THẢ ĐỢT BOM'}
            size="compact"
          />

          {/* Full-Width Interactive Bomb Vault Arena on TOP + Action Pad BELOW */}
          <div className="space-y-3">
            <BombPassStage
              state={state}
              compact
              selfPairId={pair.id}
              canSelectTarget={canThrowNow}
              onSelectTarget={(tid) => { void handleThrowTo(tid); }}
            />

            <div className="flex flex-col justify-center">
              {rt.phase === 'EXPLODED' ? (
                <div className="arcade-panel-pink p-5 text-center">
                  <div className="text-4xl">💥💣💥</div>
                  <div className="mt-2 font-display text-lg font-extrabold text-[#ffd166] sm:text-xl">
                    <SkystoneText text={rt.summaryText ?? ''} iconSize={16} />
                  </div>
                </div>
              ) : isHolder && rt.targetSelectEndsAt ? (
                <div className="arcade-panel-pink space-y-2.5 p-3.5 shadow-[0_6px_0_#040710,0_0_28px_rgba(255,46,116,0.5)]">
                  <div className="animate-pulse border-2 border-[#ffd166] bg-[#ff2e74] px-3 py-1 text-center font-pixel text-[10px] font-bold text-white">
                    🎯 CHẠM TRỰC TIẾP ĐỘI TRÊN SÂN HOẶC BẤM DƯỚI ĐỂ NÉM TRONG 3S! (+{bp.passReward} <SSIcon size={12} />)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {otherPairs.map((op) => (
                      <button
                        key={op.id}
                        onClick={() => { void handleThrowTo(op.id, op.name); }}
                        className="kahoot-btn kahoot-yellow p-3 text-left text-xs font-extrabold uppercase"
                      >
                        🎯 {op.name} <span className="opacity-70">({op.score} <SSIcon size={11} />)</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : isHolder && isGolden ? (
                <div className="arcade-panel-gold space-y-2 p-4 text-center shadow-[0_6px_0_#040710,0_0_28px_rgba(255,209,102,0.45)]">
                  <div className="font-pixel text-xs uppercase text-[#ffd166]">
                    🎁 HỘP QUÀ HOÀNG KIM (+400 <SSIcon size={12} />)
                  </div>
                  <div className="font-display text-sm font-extrabold text-white sm:text-base">
                    Đội bạn đang giữ Hộp Quà Vàng — KHÔNG cần ném đi!
                  </div>
                  <div className="text-xs font-bold text-[#ffd166]/90">
                    Cẩn thận canh chừng: Hộp Quà có thể bất ngờ biến lại thành Bom nổ bất cứ lúc nào!
                  </div>
                </div>
              ) : isHolder && rt.currentQuestion ? (
                <div className="arcade-panel-pink space-y-2.5 p-3.5 shadow-[0_6px_0_#040710,0_0_28px_rgba(255,46,116,0.5)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="animate-pulse border-2 border-[#ffd166] bg-[#ff2e74] px-3 py-1 font-pixel text-[10px] font-bold text-white">
                      💣 ĐỘI BẠN ĐANG ÔM BOM! GỠ CHỐT ({rt.locksDone ?? 0}/{rt.locksRequired ?? 1}) ĐỂ NÉM (+{bp.passReward} <SSIcon size={12} />)
                    </div>
                    {rt.myBombHoldExpiresAt && (
                      <div className={`border-2 bg-[#040710] px-2.5 py-1 font-pixel text-[10px] font-bold ${myBombHoldSec <= 4 ? 'animate-pulse border-[#ff2e74] text-[#ff2e74]' : 'border-[#ffd166] text-[#ffd166]'}`}>
                        ⏱️ QUÁ {rt.maxHoldSec ?? 10}S NỔ NGAY: {myBombHoldSec}S!
                      </div>
                    )}
                  </div>

                  {(rt.locksRequired ?? 1) === 2 && (
                    <div className="grid grid-cols-2 gap-2 text-[10px] font-extrabold uppercase">
                      <div className={`border-2 px-2 py-1 text-center ${rt.myLockCleared ? 'border-[#10e58f] bg-[#10e58f]/20 text-[#10e58f]' : 'border-[#ffd166] bg-[#040710] text-[#ffd166]'}`}>
                        BẠN: {rt.myLockCleared ? '✓ ĐÃ GỠ CHỐT' : '⏳ ĐANG GIẢI'}
                      </div>
                      <div className={`border-2 px-2 py-1 text-center ${rt.partnerLockCleared ? 'border-[#10e58f] bg-[#10e58f]/20 text-[#10e58f]' : 'border-[#223863] bg-[#040710] text-slate-300'}`}>
                        ĐỒNG ĐỘI: {rt.partnerLockCleared ? '✓ ĐÃ GỠ CHỐT' : '⏳ ĐANG GIẢI'}
                      </div>
                    </div>
                  )}

                  {rt.myLockCleared && (rt.locksRequired ?? 1) === 2 ? (
                    <div className="border-2 border-[#10e58f] bg-[#10e58f]/15 py-5 text-center">
                      <div className="font-pixel text-sm text-[#10e58f]">✓ BẠN ĐÃ GỠ XONG CHỐT 1/2!</div>
                      <div className="mt-1.5 text-xs font-bold text-white">
                        Chờ đồng đội giải xong câu của họ để bom bay đi!
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="font-display text-base font-extrabold leading-snug text-white sm:text-lg">
                        {rt.currentQuestion.prompt}
                      </div>

                      {stunned ? (
                        <div className="border-2 border-[#ff2e74] bg-[#ff2e74]/25 py-5 text-center font-pixel text-sm text-white">
                          ⏳ BẠN BỊ CHOÁNG 1.5S — ĐỒNG ĐỘI VẪN GIẢI ĐƯỢC!
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                          {rt.currentQuestion.options.map((opt, idx) => (
                            <button
                              key={idx}
                              onClick={async () => {
                                const res = await emitWithAck<{ correct: boolean; passedTo?: string; lockCleared?: boolean; locksDone?: number; locksRequired?: number; selectingTarget?: boolean }>('bomb:answer', {
                                  optionIndex: idx,
                                });
                                if (!res.ok) return notify(res.error || 'Lỗi!', true);
                                if (res.data?.passedTo) {
                                  soundFX.correct();
                                  notify(`💣 Đã ném bom sang ${res.data.passedTo}! +${bp.passReward} SS!`);
                                } else if (res.data?.selectingTarget) {
                                  soundFX.correct();
                                  notify('🎯 Đã gỡ hết chốt! Chọn đội để ném bom trong 3s!');
                                } else if (res.data?.lockCleared) {
                                  soundFX.pop();
                                  notify(`✓ Đã gỡ chốt ${res.data.locksDone}/${res.data.locksRequired}! Chờ đồng đội!`);
                                } else {
                                  soundFX.failER();
                                  notify('Sai rồi! Bạn bị choáng 1.5s!', true);
                                }
                              }}
                              className={`kahoot-btn ${KAHOOT_BTN[idx]} flex min-h-[74px] w-full min-w-0 flex-col items-stretch justify-between p-2.5 text-left sm:p-3`}
                            >
                              <div className="flex w-full items-center justify-between gap-2">
                                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center border-2 border-black/40 bg-black/25 font-pixel text-xs leading-none">
                                  {OPT_SHAPES[idx]}
                                </span>
                                <span className="shrink-0 border border-black/30 bg-black/20 px-1.5 py-0.5 font-pixel text-[9px] leading-none">
                                  {OPT_LETTERS[idx]}
                                </span>
                              </div>
                              <span className="mt-2 w-full break-words font-display text-xs font-extrabold leading-tight sm:text-sm">{opt}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <div className="arcade-panel-cyan flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{rt.phase === 'ACTIVE' ? '🛡️' : '💣'}</span>
                    <div className="font-display text-sm font-extrabold text-white sm:text-base">
                      {rt.phase === 'ACTIVE'
                        ? `ĐỘI BẠN ĐANG AN TOÀN! ĐANG CÓ ${activeBombs.length} QUẢ BOM TRÊN SÂN!`
                        : 'Sẵn sàng! 5 đợt bom cùng các sự kiện bất ngờ đang chờ phía trước!'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {rt.phase === 'ACTIVE' && (
                      <button
                        type="button"
                        onClick={() => {
                          soundFX.snowball();
                          void emitWithAck('spectator:cheer', { text: '💣 CHẠY ĐI!!' });
                        }}
                        className="kahoot-btn kahoot-cyan px-2.5 py-1 text-[10px] uppercase"
                      >
                        ❄️ CỔ VŨ!
                      </button>
                    )}
                    <div className="text-xs font-bold text-slate-300">
                      Đã chuyền: <strong className="text-[#ffd166]">{rt.passCount}</strong> • Đội bạn:{' '}
                      <strong className="text-[#10e58f]">{rt.passesByPair[pair.id] ?? 0}</strong> lần
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    // R6: BÀN TIỆC THAM LAM (GREED FEAST — Mobile-First + PC 3 Big Cards!)
    if (state.round === 'GREED_FEAST') {
      const gf = state.greedFeast;
      const rt = gf.runtime;
      const roundNum = Math.min(rt.currentRound + 1, gf.totalRounds);
      const isFinalRound = roundNum === gf.totalRounds;
      const canChoose = rt.phase === 'DISCUSS' || rt.phase === 'LOCK';
      const myChoice = rt.myChoice ?? null;
      const myMemberChoice = rt.myMemberChoice ?? null;
      const partnerMemberChoice = rt.partnerMemberChoice ?? null;
      const needsPartner = Boolean(rt.needsPartner);
      const choiceConflict = Boolean(rt.choiceConflict);
      const choiceLabel = (c: GreedFeastChoice | null) =>
        c === 'SAFE' ? '🛡️ ĂN CHẮC' : c === 'GREED' ? '🍗 ĂN THAM' : c === 'GRINCH' ? '😈 PHÁ ĐÁM' : 'Chưa chọn';
      const myLastResult = rt.lastResult?.pairResults.find((r) => r.pairId === pair.id) ?? null;

      const phaseTitle =
        rt.phase === 'DISCUSS'
          ? `THƯƠNG LƯỢNG (${gf.discussDurationSec}S)`
          : rt.phase === 'LOCK'
          ? `CHỐT THẺ (${gf.lockDurationSec}S)!`
          : rt.phase === 'REVEAL'
          ? 'LẬT THẺ & CHIA ĐIỂM!'
          : rt.phase === 'FINISHED'
          ? 'KẾT THÚC 4 HIỆP!'
          : 'CHỜ MC MỞ BÀN TIỆC';

      const cards: {
        id: GreedFeastChoice;
        emoji: string;
        title: string;
        rewardLabel: string;
        desc: string;
        btnClass: string;
        activeBorder: string;
        accentColor: string;
      }[] = [
        {
          id: 'SAFE',
          emoji: '🛡️',
          title: 'ĂN CHẮC',
          rewardLabel: `+${rt.safeReward} SS`,
          desc: 'Chắc chắn nhận điểm — an toàn tuyệt đối dù bàn tiệc nổ hay không!',
          btnClass: 'kahoot-green',
          activeBorder: '#10e58f',
          accentColor: '#10e58f',
        },
        {
          id: 'GREED',
          emoji: '🍗',
          title: 'ĂN THAM',
          rewardLabel: `CHIA NỒI ${rt.pot.toLocaleString()} SS`,
          desc: `Cẩn thận nổ! Nếu < ${rt.explodeThreshold} đội Ăn Tham thì chia đều nồi ${rt.pot.toLocaleString()} SS; nếu nổ thì 0 SS!`,
          btnClass: 'kahoot-yellow',
          activeBorder: '#ffd166',
          accentColor: '#ffd166',
        },
        {
          id: 'GRINCH',
          emoji: '😈',
          title: 'PHÁ ĐÁM',
          rewardLabel: `+${rt.grinchReward} SS NẾU NỔ`,
          desc: `Nhận +${rt.grinchReward} SS nếu nổ bàn tiệc (≥ ${rt.explodeThreshold} đội Ăn Tham), ngược lại 0 SS!`,
          btnClass: 'kahoot-red',
          activeBorder: '#ff2e74',
          accentColor: '#ff2e74',
        },
      ];

      const handlePick = async (choice: GreedFeastChoice) => {
        if (!canChoose) return;
        const res = await emitWithAck<{ choice: GreedFeastChoice }>('greed:choose', { choice });
        if (!res.ok) return notify(res.error || 'Không thể chọn thẻ!', true);
        soundFX.pop();
        const label = choiceLabel(choice);
        if (needsPartner && partnerMemberChoice !== choice) {
          notify(`Đã chọn ${label} (1/2) — cần đồng đội chọn giống để chốt!`);
        } else {
          notify(`🤝 Đã đồng thuận chốt thẻ ${label} (2/2)!`);
        }
      };

      return (
        <div className="space-y-3">
          <CountdownHUD
            endsAt={rt.endsAt}
            startedAt={rt.startedAt}
            durationSec={rt.durationSec ?? gf.discussDurationSec}
            serverTime={state.serverTime}
            label={`VÒNG 6 • BÀN TIỆC THAM LAM — HIỆP ${roundNum}/${gf.totalRounds} • ${phaseTitle}`}
            idleLabel={rt.phase === 'FINISHED' ? '🏆 KẾT THÚC BÀN TIỆC!' : 'CHỜ MC BẮT ĐẦU HIỆP 1/4'}
            size="compact"
          />

          {/* Compact Round / Pot / Threshold HUD */}
          <div className={`arcade-panel p-3 ${isFinalRound ? 'border-[#ffd166]' : 'border-[#00e5ff]'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="border-2 border-[#ffd166] bg-[#ffd166] px-2 py-0.5 font-pixel text-[10px] text-[#040710]">
                  HIỆP {roundNum}/{gf.totalRounds}
                </span>
                {isFinalRound && (
                  <span className="border border-[#ff2e74] bg-[#ff2e74] px-2 py-0.5 font-pixel text-[9px] text-white">
                    ĐÊM TIỆC CUỐI
                  </span>
                )}
                <span className="text-xs font-extrabold text-[#ff8fb4] sm:text-sm">
                  💥 Nổ nếu ≥ <strong className="font-pixel text-[#ffd166]">{rt.explodeThreshold}</strong> đội Ăn Tham
                </span>
              </div>

              <div className="flex items-center gap-1.5 border-2 border-[#ffd166] bg-[#1a1306] px-2.5 py-1">
                <E7Icon id="skystone" size={18} />
                <span className="font-pixel text-xs text-[#ffd166]">{rt.pot.toLocaleString()}</span>
              </div>
            </div>

            {canChoose && (
              <div className="mt-2 space-y-2 border-t border-[#223863] pt-2 text-xs font-bold">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={myChoice ? 'text-[#10e58f]' : choiceConflict ? 'text-[#ff8fb4]' : 'text-[#ffd166]'}>
                    {myChoice
                      ? `🤝 ĐÃ ĐỒNG THUẬN CHỐT (2/2): ${choiceLabel(myChoice)}`
                      : choiceConflict
                      ? `⚠️ HAI BẠN ĐANG LỆCH THẺ! Phải chọn giống nhau mới chốt (hết giờ mặc định 🛡️ ĂN CHẮC).`
                      : myMemberChoice || partnerMemberChoice
                      ? `⏳ ĐANG CHỜ ĐỒNG THUẬN (1/2) — cả 2 phải chọn cùng 1 thẻ mới chốt!`
                      : '⏳ Chưa chọn thẻ — cả 2 cùng chọn 1 thẻ để chốt (hết giờ mặc định 🛡️ ĂN CHẮC)!'}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Chế độ đồng thuận 2/2
                  </span>
                </div>
                {needsPartner && (
                  <div className="grid grid-cols-2 gap-2 text-[10px] font-extrabold uppercase">
                    <div className={`border-2 px-2 py-1 text-center ${myMemberChoice ? 'border-[#00e5ff] bg-[#061c33] text-[#00e5ff]' : 'border-[#223863] bg-[#040710] text-slate-400'}`}>
                      BẠN: {choiceLabel(myMemberChoice)}
                    </div>
                    <div className={`border-2 px-2 py-1 text-center ${partnerMemberChoice ? 'border-[#ffd166] bg-[#1a1306] text-[#ffd166]' : 'border-[#223863] bg-[#040710] text-slate-400'}`}>
                      {partner?.name ?? 'ĐỒNG ĐỘI'}: {choiceLabel(partnerMemberChoice)}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3 Giant Touch-Friendly Choice Cards (Mobile-first 1 col -> Desktop 3 cols) */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {cards.map((card) => {
              const isAgreed = myChoice === card.id;
              const isMyPick = myMemberChoice === card.id;
              const isPartnerPick = partnerMemberChoice === card.id;
              const isHighlighted = isAgreed || isMyPick;
              return (
                <button
                  key={card.id}
                  type="button"
                  disabled={!canChoose}
                  onClick={() => handlePick(card.id)}
                  style={{
                    borderColor: isHighlighted ? '#ffffff' : isPartnerPick ? '#ffd166' : card.activeBorder,
                    boxShadow: isAgreed
                      ? `0 0 0 3px #10e58f, 0 6px 0 #040710`
                      : isMyPick
                      ? `0 0 0 3px ${card.activeBorder}, 0 6px 0 #040710`
                      : '0 4px 0 #040710',
                  }}
                  className={`kahoot-btn ${card.btnClass} relative flex min-h-[120px] w-full min-w-0 flex-col items-stretch justify-between p-4 text-left transition-transform active:translate-y-0.5 disabled:cursor-not-allowed sm:min-h-[146px] ${
                    !canChoose && !isAgreed ? 'opacity-50' : ''
                  } ${isHighlighted ? 'scale-[1.01]' : ''}`}
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl sm:text-3xl">{card.emoji}</span>
                      <span className="font-display text-lg font-extrabold uppercase tracking-wide sm:text-xl">
                        {card.title}
                      </span>
                    </div>
                    {isAgreed ? (
                      <span className="shrink-0 border-2 border-white bg-[#040710] px-2 py-0.5 font-pixel text-[9px] text-[#10e58f]">
                        ✓ CHỐT 2/2
                      </span>
                    ) : isMyPick ? (
                      <span className="shrink-0 border-2 border-[#00e5ff] bg-[#040710] px-2 py-0.5 font-pixel text-[9px] text-[#00e5ff]">
                        BẠN (1/2)
                      </span>
                    ) : isPartnerPick ? (
                      <span className="shrink-0 animate-pulse border-2 border-[#ffd166] bg-[#040710] px-2 py-0.5 font-pixel text-[9px] text-[#ffd166]">
                        ĐỒNG ĐỘI CHỌN!
                      </span>
                    ) : null}
                  </div>

                  <div className="my-2 border-2 border-black/35 bg-black/30 px-2.5 py-1.5 font-pixel text-xs text-white sm:text-sm">
                    <SkystoneText text={card.rewardLabel} iconSize={13} />
                  </div>

                  <p className="text-xs font-bold leading-snug opacity-95">
                    <SkystoneText text={card.desc} iconSize={12} />
                  </p>
                </button>
              );
            })}
          </div>

          {/* Reveal Feedback Banner for My Team */}
          {(rt.phase === 'REVEAL' || rt.phase === 'FINISHED') && myLastResult && (
            <div
              className={`arcade-panel p-3.5 text-center ${
                myLastResult.pointsAwarded > 0 ? 'border-[#10e58f] bg-[#041d14]' : 'border-[#ff2e74] bg-[#260614]'
              }`}
            >
              <div className="font-display text-base font-extrabold uppercase text-white sm:text-lg">
                Đội bạn đã chọn{' '}
                <span className="text-[#ffd166]">
                  {myLastResult.choice === 'SAFE'
                    ? '🛡️ ĂN CHẮC'
                    : myLastResult.choice === 'GREED'
                    ? '🍗 ĂN THAM'
                    : '😈 PHÁ ĐÁM'}
                </span>{' '}
                ➔{' '}
                <span className={myLastResult.pointsAwarded > 0 ? 'text-[#10e58f]' : 'text-[#ff2e74]'}>
                  {myLastResult.pointsAwarded > 0 ? <>+{myLastResult.pointsAwarded} <SSIcon size={14} />!</> : <>0 <SSIcon size={14} />!</>}
                </span>
              </div>
              {rt.summaryText && <div className="mt-1 text-xs font-bold text-slate-300"><SkystoneText text={rt.summaryText} iconSize={12} /></div>}
            </div>
          )}

          {/* Compact Live Banquet Stage Preview */}
          <GreedFeastStage state={state} compact selfPairId={pair.id} />
        </div>
      );
    }

    // R7: VÒNG TRÒN SINH TỒN (Survival Circle — 1 Life, 12s Turn, Auto-Grading)
    if (state.round === 'GLASS_BRIDGE') {
      return (
        <div className="space-y-3">
          <SurvivalCircleStage state={state} compact selfPairId={pair.id} />
          <SurvivalCirclePlayerInput state={state} selfPairId={pair.id} />
        </div>
      );
    }

    // R8: VỀ ĐÍCH — KHẮC ẤN SOULBURN (Full-Width 2-Column Retro Arcade Finale!)
    if (state.round === 'SOULBURN_FINALE') {
      const sb = state.soulburnFinale;
      const rt = sb.runtime;
      const isMyTurn = Boolean(state.selfPair && state.selfPair.id === rt.activePairId);
      const curTier = (rt.pack[rt.currentSlotIndex] ?? 400) as SoulburnTier;
      const activePair = state.pairs.find((p) => p.id === rt.activePairId);

      return (
        <div className="space-y-3">
          <CountdownHUD
            endsAt={rt.endsAt}
            startedAt={rt.startedAt}
            durationSec={rt.durationSec ?? sb.tierTimeLimitSec[curTier] ?? 12}
            serverTime={state.serverTime}
            label={rt.soulburnArmed ? `🔥 SOULBURN ×2 — CÂU #${rt.currentSlotIndex + 1}` : `VÒNG 8 • VỀ ĐÍCH — CÂU #${rt.currentSlotIndex + 1}`}
            idleLabel={
              rt.phase === 'IDLE'
                ? 'CHỜ MC MỜI ĐỘI LÊN SÀN'
                : rt.phase === 'PACK_SELECT'
                ? 'CHỌN GÓI CÂU HỎI'
                : rt.phase === 'READY'
                ? rt.soulburnArmed
                  ? '🔥 ĐÃ BẬT SOULBURN!'
                  : 'CHUẨN BỊ MỞ CÂU HỎI'
                : rt.phase === 'LOCKED'
                ? '⏱️ HẾT GIỜ — CHỜ MC CHẤM'
                : rt.phase === 'STEAL'
                ? '🔔 CƯỚP ĐIỂM!'
                : rt.phase === 'JUDGED'
                ? 'ĐÃ CHẤM ĐIỂM'
                : '🏁 HOÀN THÀNH LƯỢT'
            }
            size="compact"
          />

          <div className="flex flex-col-reverse gap-3 lg:grid lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-7">
              <SoulburnFinaleStage state={state} compact />
            </div>

            <div className="flex flex-col justify-center lg:col-span-5">
              {isMyTurn ? (
                <div className="arcade-panel-cyan space-y-4 p-5">
                  <div className="pixel-glitch-sm text-center font-display text-lg font-extrabold uppercase text-[#00e5ff]">
                    🎤 TỚI LƯỢT ĐỘI BẠN LÊN SÀN VỀ ĐÍCH!
                  </div>

                  {rt.phase === 'PACK_SELECT' && (() => {
                    const approvedIds = rt.packApprovedBy ?? [];
                    const iApproved = approvedIds.includes(self.id);
                    const partnerOnline = Boolean(partner && partner.connected);
                    const partnerApproved = Boolean(partner && approvedIds.includes(partner.id));
                    return (
                    <div className="space-y-3">
                      <div className="text-center font-pixel text-[10px] uppercase tracking-wider text-[#ffd166]">
                        ĐỒNG THUẬN CHỌN GÓI (200 / 400 / 600 <SSIcon size={12} />)
                      </div>

                      {/* Custom per-slot tier selector */}
                      <div className="grid grid-cols-3 gap-2">
                        {rt.pack.map((tier, idx) => (
                          <div key={idx} className="border-2 border-[#223863] bg-[#040710]/90 p-2 text-center shadow-[0_3px_0_#040710]">
                            <div className="mb-1.5 font-pixel text-[9px] uppercase text-slate-300">
                              CÂU #{idx + 1}
                            </div>
                            <div className="flex flex-col gap-1.5">
                              {([200, 400, 600] as SoulburnTier[]).map((t) => {
                                const selected = tier === t;
                                const activeCls =
                                  t === 200
                                    ? 'border-[#10e58f] bg-[#10e58f] text-[#040710]'
                                    : t === 400
                                    ? 'border-[#00e5ff] bg-[#00e5ff] text-[#040710]'
                                    : 'border-[#ff2e74] bg-[#ff2e74] text-white';
                                return (
                                  <button
                                    key={t}
                                    type="button"
                                    onClick={() => {
                                      const next = [...rt.pack] as SoulburnTier[];
                                      next[idx] = t;
                                      soundFX.pop();
                                      void emitWithAck('soulburn:setPack', { pack: next, confirm: false });
                                    }}
                                    className={`inline-flex items-center justify-center gap-0.5 border-2 py-1.5 font-pixel text-[11px] font-extrabold transition-colors ${
                                      selected
                                        ? `${activeCls} shadow-[0_2px_0_#040710]`
                                        : 'border-[#223863] bg-[#0a1224] text-slate-400 hover:border-slate-400 hover:text-white'
                                    }`}
                                  >
                                    {t} <SSIcon size={11} />
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Quick presets */}
                      <div className="space-y-1.5">
                        <div className="text-center font-pixel text-[9px] uppercase text-slate-400">
                          HOẶC CHỌN NHANH GÓI GỢI Ý
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => { soundFX.pop(); void emitWithAck('soulburn:setPack', { pack: [200, 200, 400], confirm: false }); }}
                            className="kahoot-btn kahoot-green py-2 text-[11px] uppercase"
                          >
                            An Toàn<br />200-200-400
                          </button>
                          <button
                            type="button"
                            onClick={() => { soundFX.pop(); void emitWithAck('soulburn:setPack', { pack: [200, 400, 600], confirm: false }); }}
                            className="kahoot-btn kahoot-cyan py-2 text-[11px] uppercase"
                          >
                            Cân Bằng<br />200-400-600
                          </button>
                          <button
                            type="button"
                            onClick={() => { soundFX.pop(); void emitWithAck('soulburn:setPack', { pack: [400, 600, 600], confirm: false }); }}
                            className="kahoot-btn kahoot-red py-2 text-[11px] uppercase"
                          >
                            All-In<br />400-600-600
                          </button>
                        </div>
                      </div>

                      <div className="border border-[#223863] bg-[#040710] px-3 py-1.5 text-center text-xs font-bold text-slate-300">
                        Tổng gốc:{' '}
                        <span className="text-[#ffd166]">{rt.pack.reduce((a, b) => a + b, 0)} <SSIcon size={12} /></span>
                        {' • '}Tối đa (Soulburn ×2):{' '}
                        <span className="text-[#00e5ff]">
                          {rt.pack.reduce((a, b) => a + b, 0) + Math.max(...rt.pack)} <SSIcon size={12} />
                        </span>
                      </div>

                      {partnerOnline && (
                        <div className="grid grid-cols-2 gap-2 text-[10px] font-extrabold uppercase">
                          <div className={`border-2 px-2 py-1 text-center ${iApproved ? 'border-[#10e58f] bg-[#10e58f]/15 text-[#10e58f]' : 'border-[#223863] bg-[#040710] text-slate-300'}`}>
                            BẠN: {iApproved ? '✓ ĐÃ ĐỒNG Ý' : '⏳ CHƯA CHỐT'}
                          </div>
                          <div className={`border-2 px-2 py-1 text-center ${partnerApproved ? 'border-[#10e58f] bg-[#10e58f]/15 text-[#10e58f]' : 'border-[#223863] bg-[#040710] text-slate-300'}`}>
                            {partner?.name}: {partnerApproved ? '✓ ĐÃ ĐỒNG Ý' : '⏳ CHỜ ĐỒNG Ý'}
                          </div>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={async () => {
                          const res = await emitWithAck('soulburn:setPack', { pack: rt.pack, confirm: true });
                          if (res.ok) {
                            soundFX.pop();
                            notify(partnerOnline && !partnerApproved ? 'Đã bấm đồng ý (1/2) — chờ đồng đội xác nhận!' : `Đã chốt gói ${rt.pack.join('-')}!`);
                          } else {
                            notify(res.error || 'Không thể chốt gói!', true);
                          }
                        }}
                        className={`kahoot-btn w-full py-4 text-sm uppercase ${
                          partnerOnline && partnerApproved && !iApproved
                            ? 'kahoot-green animate-pulse ring-4 ring-white'
                            : 'kahoot-yellow'
                        }`}
                      >
                        {partnerOnline
                          ? iApproved
                            ? `⏳ ĐÃ ĐỒNG Ý (${approvedIds.length}/2) — CHỜ ĐỒNG ĐỘI`
                            : partnerApproved
                            ? `✓ ĐỒNG Ý CHỐT GÓI (${rt.pack.join(' – ')}) [2/2]!`
                            : `🤝 ĐỀ XUẤT CHỐT GÓI (${rt.pack.join(' – ')}) [1/2]`
                          : `✓ CHỐT GÓI (${rt.pack.join(' – ')})`}
                      </button>
                    </div>
                    );
                  })()}

                  {rt.phase === 'READY' && !rt.soulburnUsed && (() => {
                    const sbVotes = rt.soulburnVoteBy ?? [];
                    const iVotedSb = sbVotes.includes(self.id);
                    const partnerOnline = Boolean(partner && partner.connected);
                    const partnerVotedSb = Boolean(partner && sbVotes.includes(partner.id));
                    return (
                    <button
                      onClick={async () => {
                        const next = !rt.soulburnArmed;
                        const res = await emitWithAck('soulburn:toggleArm', { armed: next });
                        if (res.ok) {
                          if (next) soundFX.playEventSfx('soulburn');
                          notify(
                            next && partnerOnline && !partnerVotedSb
                              ? '🔥 Đã đề xuất Soulburn (1/2) — chờ đồng đội xác nhận!'
                              : next
                              ? `🔥 ĐÃ BẬT SOULBURN CHO CÂU #${rt.currentSlotIndex + 1}!`
                              : 'Đã tắt Soulburn'
                          );
                        } else {
                          notify(res.error || 'Không thể bật/tắt Soulburn!', true);
                        }
                      }}
                      className={`kahoot-btn w-full py-5 text-base uppercase ${
                        rt.soulburnArmed
                          ? 'kahoot-red ring-4 ring-[#00e5ff]'
                          : partnerVotedSb && !iVotedSb
                          ? 'kahoot-yellow animate-pulse ring-4 ring-white'
                          : 'kahoot-cyan'
                      }`}
                    >
                      {rt.soulburnArmed ? (
                        '🔥 HỦY SOULBURN (ĐANG BẬT ×2 / -50%)'
                      ) : partnerOnline && partnerVotedSb && !iVotedSb ? (
                        <>🔥 ĐỒNG Ý BẬT SOULBURN (2/2)! (+{curTier * 2} / -{Math.round(curTier / 2)} <SSIcon size={14} />)</>
                      ) : partnerOnline && iVotedSb ? (
                        '⏳ ĐÃ ĐỀ XUẤT SOULBURN (1/2) — CHỜ ĐỒNG ĐỘI...'
                      ) : (
                        <>🔥 BẬT SOULBURN CÂU #{rt.currentSlotIndex + 1} (+{curTier * 2} / -{Math.round(curTier / 2)} <SSIcon size={14} />)</>
                      )}
                    </button>
                    );
                  })()}

                  {rt.phase === 'QUESTION_OPEN' && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!soulburnText.trim()) return;
                        const res = await emitWithAck('soulburn:submit', { text: soulburnText });
                        if (res.ok) {
                          soundFX.pop();
                          setSoulburnText('');
                          notify('Đã gửi đáp án cho MC!');
                        } else {
                          notify(res.error || 'Không gửi được đáp án!', true);
                        }
                      }}
                      className="space-y-3"
                    >
                      <div className="text-center text-xs font-bold text-slate-300">
                        Chỉ cần 1 trong 2 trả lời đúng! Nếu cả 2 cùng nộp mà <strong className="text-[#ff8fb4]">1 ĐÚNG 1 SAI sẽ bị trừ -25% điểm</strong>!
                      </div>
                      {rt.memberSubmissions && Object.keys(rt.memberSubmissions).length > 0 && (
                        <div className="border-2 border-[#10e58f] bg-[#061c15] px-3 py-2 text-xs font-bold text-[#10e58f]">
                          {Object.values(rt.memberSubmissions).map((ms) => (
                            <div key={ms.playerId}>
                              {ms.playerName}: &ldquo;<span className="text-white">{ms.text}</span>&rdquo;
                            </div>
                          ))}
                          <div className="mt-1 text-[10px] text-[#00e5ff]">✓ Đã gửi cho MC — chờ hết giờ hoặc chốt đáp án!</div>
                        </div>
                      )}
                      <div className="flex gap-2">
                        <input
                          value={soulburnText}
                          onChange={(e) => setSoulburnText(e.target.value)}
                          placeholder="Nhập đáp án nhanh..."
                          className="flex-1 border-2 border-[#00e5ff] bg-[#040710] px-3.5 py-3 text-base font-bold text-white outline-none focus:border-[#ffd166]"
                        />
                        <button type="submit" className="kahoot-btn kahoot-yellow px-5 py-3 text-sm uppercase">
                          GỬI
                        </button>
                      </div>
                    </form>
                  )}
                  {(rt.phase === 'LOCKED' || rt.phase === 'JUDGED' || rt.phase === 'TURN_DONE') && (
                    <div className="border-2 border-[#223863] bg-[#040710] p-4 text-center text-sm font-bold text-slate-200">
                      {rt.phase === 'LOCKED' && '🔒 Hết giờ trả lời — chờ MC chấm điểm!'}
                      {rt.phase === 'JUDGED' && '⚖️ Đã chấm xong — chờ MC mở câu tiếp theo hoặc pha cướp điểm!'}
                      {rt.phase === 'TURN_DONE' && '🏁 Đội bạn đã hoàn thành lượt Về Đích — chờ MC mời đội kế tiếp!'}
                    </div>
                  )}
                </div>
              ) : rt.phase === 'STEAL' ? (
                <div className="arcade-panel-gold space-y-3 p-5 text-center">
                  <div className="font-display text-lg font-extrabold uppercase text-[#ffd166]">
                    🔔 CƯỚP ĐIỂM — {activePair?.name ?? 'Đội chính'} trả lời sai!
                  </div>
                  {rt.stealBuzzPairId ? (
                    state.selfPair?.id === rt.stealBuzzPairId ? (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!soulburnText.trim()) return;
                          const res = await emitWithAck('soulburn:submit', { text: soulburnText });
                          if (res.ok) { soundFX.pop(); setSoulburnText(''); notify('Đã gửi đáp án cướp cho MC!'); }
                          else notify(res.error || 'Không gửi được đáp án cướp!', true);
                        }}
                        className="flex gap-2"
                      >
                        <input
                          value={soulburnText}
                          onChange={(e) => setSoulburnText(e.target.value)}
                          placeholder="Đáp án cướp điểm..."
                          className="flex-1 border-2 border-[#ffd166] bg-[#040710] px-3.5 py-3 text-base font-bold text-white outline-none"
                        />
                        <button type="submit" className="kahoot-btn kahoot-yellow px-5 py-3 text-sm uppercase">GỬI</button>
                      </form>
                    ) : (
                      <div className="text-sm font-bold text-slate-200">
                        {state.pairs.find((p) => p.id === rt.stealBuzzPairId)?.name} đã bấm chuông trước! Chờ MC chấm...
                      </div>
                    )
                  ) : (
                    <>
                      <div className="text-xs font-bold text-slate-300">
                        Bấm chuông nhanh nhất trong 5s để cướp: đúng +{Math.round(curTier / 2)} <SSIcon size={12} /> • sai -{Math.round(curTier / 2)} <SSIcon size={12} />
                      </div>
                      {state.selfPair && state.selfPair.id !== rt.activePairId && (
                        <button
                          onClick={async () => {
                            const res = await emitWithAck('soulburn:steal', {});
                            if (res.ok) { soundFX.pop(); notify('🔔 Bạn đã giành quyền cướp!'); } else notify(res.error || 'Lỗi!', true);
                          }}
                          className="kahoot-btn kahoot-red w-full py-8 text-xl uppercase"
                        >
                          🔔 BẤM CHUÔNG CƯỚP!
                        </button>
                      )}
                    </>
                  )}
                </div>
              ) : (
                <div className="arcade-panel p-6 text-center text-sm font-bold text-slate-300">
                  {activePair
                    ? `Đang xem lượt Về Đích của ${activePair.name} (nếu đội chính trả lời sai, các đội khác được bấm chuông cướp điểm!)`
                    : 'Chờ MC mời đội tiếp theo lên sàn Về Đích Soulburn!'}
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    // R9 SPLIT OR STEAL — ONLY Top 1 Champion Pair plays; everyone else watches as Spectators
    if (state.round === 'SPLIT_STEAL') {
      const ss = state.splitSteal.runtime;
      const champPair = state.pairs.find((p) => p.id === ss.championPairId) ?? state.pairs[0] ?? null;
      const myLocked = Boolean(self.slot && ss.lockedSlots[self.slot]);
      const chosenDraft = splitStealDraft;

      return (
        <div className="space-y-3">
          {isChamp ? (
            <div className="arcade-panel-gold space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ffd166]/40 pb-2">
                <div className="font-pixel text-[10px] uppercase text-[#ffd166]">
                  👑 BẠN LÀ NHÀ VÔ ĐỊCH #1 (PARTNER {self.slot})
                </div>
                <div className="text-xs font-bold text-slate-300">
                  Đồng đội: <span className="text-white">{partner?.name ?? 'Chưa có'}</span>
                </div>
              </div>

              {ss.status === 'SETUP' && (
                <div className="border-2 border-[#223863] bg-[#040710] p-4 text-center text-sm font-bold text-slate-200">
                  Chúc mừng hai bạn đã về đích #1! Hãy chờ MC bắt đầu 60 giây tranh luận Split or Steal.
                </div>
              )}

              {ss.status === 'DEBATING' && (
                <div className="border-2 border-[#ffd166] bg-[#1f1606] p-4 text-center">
                  <div className="font-pixel text-[10px] uppercase text-[#ffd166]">🗣️ ĐANG TRONG 60S TRANH LUẬN</div>
                  <div className="mt-1.5 text-sm font-bold text-white">
                    Hãy thương lượng trực tiếp với <span className="text-[#00e5ff]">{partner?.name ?? 'đồng đội'}</span>!
                    Nút chọn bí mật SPLIT / STEAL sẽ mở ngay khi hết giờ tranh luận hoặc khi MC mở khóa.
                  </div>
                </div>
              )}

              {ss.status === 'DECIDING' && (
                myLocked ? (
                  <div className="border-2 border-[#10e58f] bg-[#061c15] p-4 text-center">
                    <div className="font-pixel text-[10px] uppercase text-[#10e58f]">🔒 BẠN ĐÃ KHÓA QUYẾT ĐỊNH BÍ MẬT!</div>
                    <div className="mt-1.5 font-display text-xl font-extrabold text-white">
                      Lựa chọn của bạn: {ss.myChoice === 'SPLIT' ? '🤝 SPLIT (CHIA ĐÔI)' : '🗡️ STEAL (CƯỚP 100%)'}
                    </div>
                    <div className="mt-1 text-xs text-slate-300">
                      Quyết định được giữ bí mật tuyệt đối. Đang chờ đồng đội khóa & MC mở hộp!
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="text-center text-xs font-extrabold uppercase text-[#ffd166]">
                      CHỌN QUYẾT ĐỊNH BÍ MẬT CỦA BẠN (KHÔNG LỘ CHO ĐỒNG ĐỘI)
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => { soundFX.pop(); setSplitStealDraft('SPLIT'); }}
                        className={`kahoot-btn kahoot-green flex flex-col items-center py-5 text-center uppercase ${
                          chosenDraft === 'SPLIT' ? 'ring-4 ring-white' : 'opacity-90'
                        }`}
                      >
                        <span className="text-xl font-extrabold">🤝 SPLIT</span>
                        <span className="mt-1 text-[10px] font-bold opacity-90">Chia đôi 50/50</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { soundFX.pop(); setSplitStealDraft('STEAL'); }}
                        className={`kahoot-btn kahoot-red flex flex-col items-center py-5 text-center uppercase ${
                          chosenDraft === 'STEAL' ? 'ring-4 ring-white' : 'opacity-90'
                        }`}
                      >
                        <span className="text-xl font-extrabold">🗡️ STEAL</span>
                        <span className="mt-1 text-[10px] font-bold opacity-90">Cướp sạch 100%</span>
                      </button>
                    </div>
                    {chosenDraft && (
                      <button
                        type="button"
                        onClick={async () => {
                          soundFX.lock();
                          const res = await emitWithAck('splitSteal:choice', { choice: chosenDraft });
                          if (res.ok) setSplitStealDraft(null);
                          else notify(res.error || 'Không thể chốt.', true);
                        }}
                        className="kahoot-btn kahoot-yellow w-full py-3.5 text-sm uppercase"
                      >
                        🔒 XÁC NHẬN KHÓA BÍ MẬT: {chosenDraft === 'SPLIT' ? '🤝 SPLIT' : '🗡️ STEAL'} (KHÔNG THỂ ĐỔI)
                      </button>
                    )}
                  </div>
                )
              )}

              {ss.status === 'LOCKED' && (
                <div className="border-2 border-[#10e58f] bg-[#061c15] p-4 text-center">
                  <div className="font-pixel text-[10px] uppercase text-[#10e58f]">🔒 CẢ HAI ĐÃ KHÓA QUYẾT ĐỊNH BÍ MẬT!</div>
                  <div className="mt-1 text-sm font-bold text-white">
                    Lựa chọn của bạn: <span className="text-[#ffd166]">{ss.myChoice === 'SPLIT' ? '🤝 SPLIT' : '🗡️ STEAL'}</span> — Chờ MC bấm MỞ HỘP!
                  </div>
                </div>
              )}

              {ss.status === 'REVEALED' && ss.outcome && (
                <div className="border-2 border-[#ffd166] bg-[#1f1606] p-3 text-center text-sm font-extrabold text-[#ffd166]">
                  🎁 Đã mở hộp công bố kết quả Chung Kết!
                </div>
              )}
            </div>
          ) : (
            <div className="arcade-panel-cyan flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <div>
                <div className="font-pixel text-[9px] uppercase text-[#00e5ff]">
                  👀 CHẾ ĐỘ KHÁN GIẢ CHUNG KẾT
                </div>
                <div className="mt-0.5 text-xs font-bold text-slate-200">
                  Split or Steal chỉ dành riêng cho Cặp Vô Địch #1{' '}
                  <span className="text-[#ffd166]">{champPair?.name ?? 'Top 1'}</span>. Cùng theo dõi màn đấu trí quyết định!
                </div>
              </div>
            </div>
          )}

          <SplitStealStage
            state={state}
            compact
            selfPlayerId={self.id}
            canMoveCrowd={!isChamp}
            onMove={handleMove}
            canComment
            onComment={async (text) => {
              const res = await emitWithAck('chat:all', { text });
              if (res.ok) soundFX.pop();
              else notify(res.error || 'Không gửi được bình luận.', true);
            }}
          />
        </div>
      );
    }

    return (
      <div className="arcade-panel mx-auto my-8 max-w-md p-6 text-center">
        <div className="font-pixel text-xs uppercase text-[#ffd166]">ĐANG TẢI NỘI DUNG VÒNG...</div>
        <p className="mt-2 text-xs text-slate-300">Chờ MC mở câu hỏi hoặc lượt thi đấu.</p>
      </div>
    );
  };

  return (
    <div className="relative flex min-h-dvh flex-col pb-6 pt-3 sm:pt-4">
      <PixelWinterBackdrop snowEnabled showPines={false} />
      <ChristmasGarland count={22} />
      <header
        style={{ borderBottomColor: myPairColor }}
        className="sticky top-0 z-30 mt-2 border-b-2 bg-[#050a14]/95 px-3 py-3 sm:px-5 sm:py-3.5"
      >
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <HeroAvatar id={myDisplayAvatar} size={34} borderColor={myPairColor} />
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-extrabold text-white sm:text-base">
                {pair ? pair.name : self.name}
                {self.slot && <span className="ml-1 text-xs" style={{ color: myPairColor }}>[{self.slot}]</span>}
              </div>
              <div className="flex items-center gap-1 text-[11px] font-bold text-[#ffd166] sm:text-xs">
                <span className="hidden sm:inline">#{state.roomCode}{pair ? ' • ' : ''}</span>
                {pair ? `#${pairRank} • ${pair.score.toLocaleString('vi-VN')}` : <span className="sm:hidden">#{state.roomCode}</span>}
                {pair && <E7Icon id="skystone" size={13} />}
              </div>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            {state.round !== 'FINISHED' && (
              <button
                type="button"
                onClick={() => setRulesOpen(true)}
                title="Xem luật chơi vòng này"
                className="arcade-btn-hover flex min-h-[36px] min-w-[36px] items-center justify-center gap-1 border-2 border-[#00e5ff] bg-[#06182c] px-2 py-1.5 text-[10px] font-bold uppercase text-[#00e5ff] hover:bg-[#00e5ff] hover:text-[#040710]"
              >
                <BookOpen className="h-3.5 w-3.5" /> <span className="hidden sm:inline">LUẬT</span>
              </button>
            )}
            <button
              onClick={() => setBxhOpen((v) => !v)}
              title="Bảng xếp hạng"
              className={`arcade-btn-hover flex min-h-[36px] min-w-[36px] items-center justify-center gap-1 border-2 px-2 py-1.5 text-[10px] font-bold uppercase ${
                bxhOpen ? 'border-[#ffd166] bg-[#ffd166] text-[#050a14]' : 'border-[#ffd166] bg-[#1a1406] text-[#ffd166]'
              }`}
            >
              <Crown className="h-3.5 w-3.5" /> <span className="hidden sm:inline">BXH</span>
            </button>
            {pair && (
              <button onClick={() => setChatOpen(true)} title="Chat mật cặp đôi" className="arcade-btn-hover relative flex min-h-[36px] min-w-[36px] items-center justify-center gap-1 border-2 border-[#00e5ff] bg-[#071626] px-2 py-1.5 text-[10px] font-bold text-[#00e5ff]">
                <MessageSquare className="h-3.5 w-3.5" /> <span className="hidden sm:inline">CHAT CẶP</span>
                {unreadChat > 0 && <span className="absolute -right-1 -top-1 bg-[#ff2e74] px-1 text-[8px] text-white">{unreadChat}</span>}
              </button>
            )}
            <button
              onClick={() => {
                const next = !sfxOn;
                setSfxOn(next);
                soundFX.setEnabled(next);
                soundFX.setBgm(next && !muteGlobalToasts);
              }}
              title={sfxOn ? 'Tắt âm thanh' : 'Bật âm thanh'}
              className={`arcade-btn-hover flex min-h-[36px] min-w-[36px] items-center justify-center border-2 p-1.5 ${sfxOn ? 'border-[#00e5ff] bg-[#071626] text-[#00e5ff]' : 'border-[#223863] text-slate-500'}`}
            >
              {sfxOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={() => {
                if (window.confirm('Bạn muốn thoát phòng chơi hiện tại?')) {
                  localStorage.removeItem(tokenStorageKey);
                  window.location.href = '/';
                }
              }}
              title="Thoát phòng"
              className="arcade-btn-hover flex min-h-[36px] min-w-[36px] items-center justify-center border-2 border-[#223863] p-1.5 text-slate-400 hover:border-[#ff2e74] hover:text-[#ff2e74]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>
      <main className="relative z-10 mx-auto w-full max-w-[1440px] flex-1 px-3 pt-3.5 sm:px-5 sm:pt-4">
        {visibleToast && (
          <div
            className={`mb-2 border-2 px-3 py-1.5 text-center shadow-lg ${
              visibleToast.kind === 'success'
                ? 'border-[#10e58f] bg-[#07261b]/95 text-[#10e58f]'
                : visibleToast.kind === 'dual' || visibleToast.kind === 'warning'
                ? 'border-[#ffd166] bg-[#1a1406]/95 text-[#ffd166]'
                : visibleToast.kind === 'er' || visibleToast.kind === 'danger'
                ? 'border-[#ff2e74] bg-[#240814]/95 text-[#ff8fb4]'
                : 'border-[#00e5ff] bg-[#071626]/95 text-[#00e5ff]'
            }`}
          >
            <div className="font-pixel text-[11px] uppercase"><SkystoneText text={visibleToast.title} iconSize={13} /></div>
            {visibleToast.message && (
              <div className="mt-0.5 text-xs font-bold text-white"><SkystoneText text={visibleToast.message} iconSize={13} /></div>
            )}
          </div>
        )}
        {feedback && <div className="mb-2 border border-[#10e58f] bg-[#10e58f]/20 px-3 py-1 text-center text-xs font-bold text-[#10e58f]"><SkystoneText text={feedback} iconSize={12} /></div>}
        {errorMsg && <div className="mb-2 border border-[#ff2e74] bg-[#ff2e74]/20 px-3 py-1 text-center text-xs font-bold text-white">{errorMsg}</div>}
        {renderBody()}
      </main>
      {pair && <PairChat open={chatOpen} onClose={() => setChatOpen(false)} messages={state.pairChat} selfId={self.id} pairName={pair.name} partnerName={partner?.name} />}
      {bxhOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040710]/85 p-3" onClick={() => setBxhOpen(false)}>
          <div className="arcade-panel-gold flex max-h-[82dvh] w-full max-w-xl flex-col p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between gap-2 border-b-2 border-[#223863] pb-2">
              <div className="flex items-center gap-2">
                <E7Icon id="legend" size={22} />
                <span className="font-display text-base font-extrabold uppercase text-[#ffd166]">
                  BẢNG XẾP HẠNG TRỰC TIẾP ({state.pairs.length} CẶP)
                </span>
              </div>
              <button onClick={() => setBxhOpen(false)} className="border-2 border-[#ff2e74] bg-[#040710] px-2.5 py-1 font-pixel text-[10px] text-[#ff2e74]">
                ĐÓNG ✕
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
              <LeaderboardList pairs={state.pairs} players={state.players} highlightPairId={pair?.id} />
            </div>
          </div>
        </div>
      )}
      <SummonModal
        summon={activeSummon}
        playAudio={sfxOn && !muteGlobalToasts}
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
        playAudio={sfxOn && !muteGlobalToasts}
        onComplete={handleCutsceneDone}
        onOpenRules={handleCutsceneDone}
        onSkipAll={handleCutsceneSkipAll}
      />
      {state.round !== 'FINISHED' && (
        <RoundRulesModal open={rulesOpen} round={state.round} onClose={() => setRulesOpen(false)} />
      )}
    </div>
  );
}
