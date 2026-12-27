import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import type { ClientGameState, SanitizedVideoRushItem } from '../../../shared/types';
import { HeroAvatar, SSIcon } from './E7Assets';
import { PixelSprite } from './PixelArt';
import { soundFX } from '../lib/sound';

interface VideoRushStageProps {
  item: SanitizedVideoRushItem;
  status: 'IDLE' | 'PLAYING' | 'LOCKED' | 'REVEALED';
  startedAt: number | null;
  serverTime?: number;
  state?: ClientGameState;
  selfPairId?: string | null;
  compact?: boolean;
}

export function VideoRushStage({
  item,
  status,
  startedAt,
  serverTime,
  state,
  selfPairId = null,
  compact = false,
}: VideoRushStageProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const offsetRef = useRef<number>(typeof serverTime === 'number' ? serverTime - Date.now() : 0);
  const [progress, setProgress] = useState(0); // 0 -> 1
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [videoRatio, setVideoRatio] = useState<number | null>(null);
  const [mediaErr, setMediaErr] = useState(false);

  useEffect(() => {
    setVideoRatio(null);
    setMediaErr(false);
  }, [item.videoUrl, item.imageUrl]);

  useEffect(() => {
    return () => {
      soundFX.setExternalDuck(false);
    };
  }, []);

  useEffect(() => {
    if (typeof serverTime === 'number') {
      offsetRef.current = serverTime - Date.now();
    }
  }, [serverTime]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(document.fullscreenElement === frameRef.current);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    const el = frameRef.current;
    if (!el) return;
    if (document.fullscreenElement === el) {
      void document.exitFullscreen().catch(() => {});
    } else if (el.requestFullscreen) {
      void el.requestFullscreen().catch(() => {});
    } else if (videoRef.current && 'webkitEnterFullscreen' in videoRef.current) {
      (videoRef.current as HTMLVideoElement & { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.();
    }
  };

  useEffect(() => {
    if (status === 'REVEALED' || status === 'LOCKED') {
      setProgress(1);
      return;
    }
    if (status !== 'PLAYING' || !startedAt) {
      setProgress(0);
      return;
    }

    const totalMs = Math.max(1000, item.durationSec * 1000);

    const tick = () => {
      const elapsed = Date.now() + offsetRef.current - startedAt;
      setProgress(Math.max(0, Math.min(1, elapsed / totalMs)));
    };
    tick();
    const timer = setInterval(tick, 100);
    return () => clearInterval(timer);
  }, [status, startedAt, item.durationSec]);

  // Sync HTML5 video element across IDLE / PLAYING / LOCKED / REVEALED
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;

    const playWithAudioFallback = () => {
      vid.muted = false;
      void vid.play()
        .then(() => soundFX.setExternalDuck(true))
        .catch(() => {
          soundFX.setExternalDuck(false);
          vid.muted = true;
          void vid.play().catch(() => {});
        });
    };

    if (status === 'PLAYING' && startedAt) {
      const elapsedSec = Math.max(0, (Date.now() + offsetRef.current - startedAt) / 1000);
      if (vid.readyState >= 1 && Math.abs(vid.currentTime - elapsedSec) > 1.2) {
        vid.currentTime = Math.min(elapsedSec, Number.isFinite(vid.duration) ? vid.duration : elapsedSec);
      }
      playWithAudioFallback();
    } else if (status === 'REVEALED') {
      const targetEnd = Number.isFinite(vid.duration) ? Math.min(item.durationSec, vid.duration) : item.durationSec;
      if (vid.readyState >= 1 && vid.currentTime < targetEnd) {
        vid.currentTime = targetEnd;
      }
      if (vid.paused && (!Number.isFinite(vid.duration) || vid.currentTime < vid.duration - 0.1)) {
        playWithAudioFallback();
      }
    } else if (status === 'LOCKED') {
      vid.pause();
      soundFX.setExternalDuck(false);
    } else if (status === 'IDLE') {
      vid.pause();
      vid.currentTime = 0;
      soundFX.setExternalDuck(false);
    }
  }, [status, startedAt, item.durationSec, item.videoUrl]);

  // Progressive slow-reveal math for PIXEL_ZOOM mode (Olympia-style, crisp & fair!)
  const p = status === 'REVEALED' || status === 'LOCKED' ? 1 : progress;
  const scale = status === 'REVEALED' || status === 'LOCKED' ? 1 : 2.0 - p * 1.0;
  const blurPx = status === 'REVEALED' || status === 'LOCKED' ? 0 : Math.max(0, (1 - p * 1.18) * 11);
  const gridOpacity = status === 'REVEALED' || status === 'LOCKED' ? 0 : Math.max(0, (1 - p * 1.25) * 0.5);

  // Ordered lock-in board: shows clearly who locked in 1st, 2nd, 3rd... with zero overlap
  const lockInBoard = useMemo(() => {
    if (!state || state.pairs.length === 0) {
      return { submitted: [], waitingCount: 0 };
    }
    const rt = state.videoRush.runtime;
    const pairMap = new Map(state.pairs.map((pair) => [pair.id, pair]));
    const resultMap = new Map(rt.rankedResults.map((r) => [r.pairId, r]));

    const entries = [...(rt.submittedEntries ?? [])].sort((a, b) => a.elapsedMs - b.elapsedMs);
    const submitted = entries
      .map((entry, idx) => {
        const pair = pairMap.get(entry.pairId);
        if (!pair) return null;
        const res = resultMap.get(entry.pairId);
        return {
          pair,
          order: idx + 1,
          elapsedMs: entry.elapsedMs,
          verdict: status === 'REVEALED' ? res?.verdict ?? 'WRONG' : null,
          speedRank: status === 'REVEALED' ? res?.speedRank ?? null : null,
          pointsAwarded: status === 'REVEALED' ? res?.pointsAwarded ?? 0 : 0,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    return {
      submitted,
      waitingCount: Math.max(0, state.pairs.length - submitted.length),
    };
  }, [state, status]);

  const frameRatio = item.revealMode === 'VIDEO' && videoRatio ? videoRatio : 16 / 9;
  const maxFrameVh = compact ? 58 : 66;

  return (
    <div className="space-y-2">
      <div
        ref={frameRef}
        onDoubleClick={toggleFullscreen}
        style={
          isFullscreen
            ? undefined
            : {
                aspectRatio: `${frameRatio}`,
                maxWidth: `min(100%, calc(${maxFrameVh}vh * ${frameRatio}))`,
              }
        }
        className={`relative mx-auto w-full overflow-hidden border-2 border-[#00e5ff] bg-[#040710] shadow-[0_0_24px_rgba(0,229,255,0.2)] ${
          isFullscreen ? 'flex h-screen items-center justify-center' : ''
        }`}
      >
        {mediaErr ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 bg-[#040710] p-4 text-center text-slate-300">
            <PixelSprite id="film" size={40} />
            <div className="font-pixel text-[10px] text-[#ff2e74]">KHÔNG TẢI ĐƯỢC MEDIA VÒNG 4</div>
            <div className="text-[11px] text-slate-400">Kiểm tra file video/ảnh hoặc reload trang.</div>
          </div>
        ) : item.revealMode === 'VIDEO' && item.videoUrl ? (
          <video
            key={item.videoUrl}
            ref={videoRef}
            src={item.videoUrl}
            playsInline
            onPlay={(e) => { if (!e.currentTarget.muted) soundFX.setExternalDuck(true); }}
            onPause={() => soundFX.setExternalDuck(false)}
            onEnded={() => soundFX.setExternalDuck(false)}
            onError={() => { soundFX.setExternalDuck(false); setMediaErr(true); }}
            onLoadedMetadata={(e) => {
              const { videoWidth, videoHeight } = e.currentTarget;
              if (videoWidth > 0 && videoHeight > 0) {
                setVideoRatio(videoWidth / videoHeight);
              }
            }}
            className={`h-full w-full ${isFullscreen ? 'object-contain' : 'object-cover'}`}
          />
        ) : item.imageUrl ? (
          <>
            <img
              src={item.imageUrl}
              alt={item.title}
              onError={() => setMediaErr(true)}
              style={{
                transform: `scale(${scale.toFixed(3)})`,
                filter: `blur(${blurPx.toFixed(1)}px) contrast(${(1.2 - p * 0.2).toFixed(2)})`,
                transition: 'transform 120ms linear, filter 120ms linear',
              }}
              className="h-full w-full object-cover"
            />
            <div className="pixel-grid-mask absolute inset-0" style={{ opacity: gridOpacity }} />
          </>
        ) : (
          <div className="flex h-full items-center justify-center text-slate-400">
            <PixelSprite id="film" size={48} />
          </div>
        )}

        {/* Minimal Corner Telemetry Overlay */}
        <div className="pointer-events-none absolute left-2 top-2 flex items-center gap-1.5 border border-[#00e5ff]/60 bg-[#050a14]/85 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#00e5ff]">
          <PixelSprite id="film" size={12} />
          {item.revealMode === 'VIDEO' ? 'VIDEO' : 'DECRYPT'} {Math.round(p * 100)}%
        </div>

        {/* Fullscreen Toggle Button (Works on Stage, Spectate & Player POVs!) */}
        <button
          type="button"
          onClick={toggleFullscreen}
          title={isFullscreen ? 'Thoát toàn màn hình' : 'Xem toàn màn hình'}
          className="absolute right-2 top-2 z-20 flex items-center gap-1 border-2 border-[#00e5ff] bg-[#050a14]/90 px-2 py-1 font-pixel text-[9px] uppercase text-[#00e5ff] hover:bg-[#00e5ff] hover:text-[#040710]"
        >
          {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">{isFullscreen ? 'THU NHỎ' : 'FULL MÀN HÌNH'}</span>
        </button>

        {status === 'IDLE' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#050a14]/88 p-4 text-center">
            <PixelSprite id="film" size={compact ? 36 : 48} />
            <div className="mt-2 font-display text-lg font-bold uppercase tracking-wider text-white sm:text-2xl">
              SẴN SÀNG PHÁT TĂNG TỐC
            </div>
            <div className="mt-1 text-xs text-slate-400">Chờ MC bấm bắt đầu để phát video / ảnh...</div>
          </div>
        )}

        {status === 'REVEALED' && item.answer && (
          <div className="absolute inset-x-0 bottom-0 border-t-2 border-[#10e58f] bg-[#04140d]/92 px-4 py-2 text-center">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#10e58f]">
              ĐÁP ÁN CHÍNH XÁC
            </div>
            <div className="font-display text-xl font-bold text-white sm:text-3xl">{item.answer}</div>
          </div>
        )}
      </div>

      {/* Speed Tier Progress Bar */}
      <div className="space-y-1">
        <div className="h-2 w-full overflow-hidden border border-[#223863] bg-[#040710]">
          <div
            className="h-full bg-gradient-to-r from-[#ff2e74] via-[#ffd166] to-[#00e5ff] transition-all duration-100"
            style={{ width: `${Math.round(p * 100)}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
          <span className="inline-flex items-center gap-0.5 text-[#ffd166]">#1: +{item.tierPoints[0]} <SSIcon size={11} /></span>
          <span className="inline-flex items-center gap-0.5 text-[#00e5ff]">#2: +{item.tierPoints[1]} <SSIcon size={11} /></span>
          <span className="inline-flex items-center gap-0.5 text-[#10e58f]">#3: +{item.tierPoints[2]} <SSIcon size={11} /></span>
          <span className="inline-flex items-center gap-0.5 text-slate-300">#4+: +{item.tierPoints[3]} <SSIcon size={11} /></span>
        </div>
      </div>

      {/* Compact Lock-In Order Strip (Full Stage/Spectate only) */}
      {!compact && state && state.pairs.length > 0 && lockInBoard.submitted.length > 0 && (
        <div className="arcade-panel border-[#ffd166]/60 bg-[#061022] p-2">
          <div className="mb-1.5 flex items-center justify-between text-[10px] font-bold uppercase">
            <span className="font-pixel text-[9px] text-[#00e5ff]">⚡ THỨ TỰ CHỐT</span>
            <span className="font-pixel text-[9px] text-[#ffd166]">
              {lockInBoard.submitted.length}/{state.pairs.length} ĐỘI
            </span>
          </div>
          <div className="flex max-h-[84px] flex-wrap gap-1.5 overflow-y-auto">
            {lockInBoard.submitted.map((entry) => {
              const isSelfPair = selfPairId === entry.pair.id;
              const isCorrect = entry.verdict === 'CORRECT';
              const isWrong = entry.verdict === 'WRONG';
              const borderColor = isSelfPair
                ? '#ffffff'
                : isCorrect
                ? '#10e58f'
                : isWrong
                ? '#ff2e74'
                : entry.order === 1
                ? '#ffd166'
                : '#223863';

              return (
                <div
                  key={entry.pair.id}
                  style={{ borderColor }}
                  className={`inline-flex items-center gap-1.5 border bg-[#040710] px-2 py-1 text-[10px] font-bold ${
                    isWrong ? 'opacity-60' : ''
                  }`}
                >
                  <span className="font-pixel text-[8px] text-[#ffd166]">#{entry.order}</span>
                  <HeroAvatar id={entry.pair.avatar} size={18} borderColor={entry.pair.color} />
                  <span className="max-w-[82px] truncate text-white">{entry.pair.name}</span>
                  <span className="font-mono text-[#00e5ff]">{(entry.elapsedMs / 1000).toFixed(1)}s</span>
                  {isCorrect && <span className="text-[#10e58f]">+{entry.pointsAwarded}</span>}
                  {isWrong && <span className="text-[#ff8fb4]">✗</span>}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
