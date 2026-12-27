import { useEffect, useRef, useState } from 'react';
import { Play, Square, Volume2, VolumeX, RotateCcw } from 'lucide-react';
import type { SoulburnMediaType, SoulburnPhase, SoulburnRevealFocus } from '../../../shared/types';
import { soundFX } from '../lib/sound';
import { SoulburnMathVisual } from './SoulburnMathVisual';

const MEDIA_LABELS: Record<SoulburnMediaType, string> = {
  none: 'VĂN BẢN',
  image_pixel: 'ẢNH PIXEL',
  image_silhouette: 'GÓC CẬN LÀM MỜ',
  image_zoom: 'ẢNH ZOOM CẬN CẢNH',
  image_icon: 'ICON KỸ NĂNG / EE',
  image_creator: 'CỘNG ĐỒNG CREATOR',
  audio_s3: 'AUDIO KỸ NĂNG S3',
  audio_ost: 'AUDIO NHẠC NỀN OST',
  video_custom: 'VIDEO / VOICE HOST TỰ QUAY',
  math_anim: 'MÔ PHỎNG TOÁN CHIẾN THUẬT',
};

const EQ_HEIGHTS = [35, 72, 50, 92, 60, 84, 42, 96, 68, 52, 88, 46, 76, 38];

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Compact Krillion.io retro pixel-arcade audio player (0px sharp corners, solid dark surface).
 * Used inside PreviewPage cards and anywhere a standalone themed audio player is needed.
 */
export function ArcadeAudioPlayer({
  src,
  compact = true,
  accent = 'gold',
}: {
  src: string;
  compact?: boolean;
  accent?: 'gold' | 'cyan';
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [err, setErr] = useState(false);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setErr(false);
  }, [src]);

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      if (duration > 0 && currentTime >= duration - 0.05) el.currentTime = 0;
      el.play()
        .then(() => setPlaying(true))
        .catch(() => {
          setPlaying(false);
          setErr(true);
        });
    }
  };

  const toggleMute = () => {
    const el = audioRef.current;
    if (!el) return;
    el.muted = !muted;
    setMuted(!muted);
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = audioRef.current;
    if (!el || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    el.currentTime = ratio * duration;
    setCurrentTime(el.currentTime);
  };

  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const accentHex = accent === 'cyan' ? '#00e5ff' : '#ffd166';

  return (
    <div
      className={`border-2 bg-[#060d1c] shadow-[0_3px_0_#040710] ${
        accent === 'cyan' ? 'border-[#00e5ff]' : 'border-[#ffd166]'
      } ${compact ? 'p-2' : 'p-3'}`}
    >
      <audio
        ref={audioRef}
        src={src}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setCurrentTime(0);
        }}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
        onError={() => {
          setPlaying(false);
          setErr(true);
        }}
        className="hidden"
      />
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={togglePlay}
          className={`kahoot-btn flex items-center justify-center px-2.5 py-1.5 text-[10px] uppercase ${
            playing ? 'kahoot-red' : accent === 'cyan' ? 'kahoot-cyan' : 'kahoot-yellow'
          }`}
          title={playing ? 'Dừng' : 'Phát'}
        >
          {playing ? <Square className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3 fill-current" />}
        </button>

        {/* Retro pixel equalizer + progress bar */}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex h-3.5 items-end gap-[2px] bg-[#040710] px-1.5 py-0.5 border border-[#223863]">
            {EQ_HEIGHTS.map((h, i) => (
              <span
                key={i}
                style={{
                  height: playing ? `${h}%` : '22%',
                  backgroundColor: playing ? (i % 3 === 0 ? '#00e5ff' : i % 3 === 1 ? '#ffd166' : '#ff2e74') : '#223863',
                  animationDelay: `${i * 75}ms`,
                }}
                className={`flex-1 transition-all duration-150 ${playing ? 'animate-pulse' : ''}`}
              />
            ))}
          </div>
          <div
            onClick={handleSeek}
            className="relative h-2 w-full cursor-pointer border border-[#223863] bg-[#040710]"
            title="Nhấn để tua"
          >
            <div
              style={{ width: `${pct}%`, backgroundColor: accentHex }}
              className="h-full transition-[width] duration-100"
            />
          </div>
        </div>

        <div className="shrink-0 font-mono text-[10px] font-bold text-slate-200">
          {formatClock(currentTime)}/{formatClock(duration)}
        </div>

        <button
          type="button"
          onClick={toggleMute}
          className="border border-[#223863] bg-[#040710] p-1 text-slate-300 hover:border-[#00e5ff] hover:text-[#00e5ff]"
          title={muted ? 'Bật tiếng' : 'Tắt tiếng'}
        >
          {muted ? <VolumeX className="h-3.5 w-3.5 text-[#ff2e74]" /> : <Volume2 className="h-3.5 w-3.5" />}
        </button>
      </div>
      {err && (
        <div className="mt-1.5 font-mono text-[10px] text-[#ff2e74]">
          Không phát được file: {src}
        </div>
      )}
    </div>
  );
}

export function SoulburnMediaBox({
  questionId,
  mediaType,
  mediaUrl,
  revealUrl,
  revealFocus,
  answerRevealed = false,
  phase,
  endsAt,
  serverTime,
  autoPlayOnOpen = false,
  compact = false,
  onAudioPlayingChange,
}: {
  questionId: string;
  mediaType?: SoulburnMediaType;
  mediaUrl?: string;
  revealUrl?: string;
  revealFocus?: SoulburnRevealFocus;
  answerRevealed?: boolean;
  phase: SoulburnPhase;
  endsAt: number | null;
  serverTime: number;
  autoPlayOnOpen?: boolean;
  compact?: boolean;
  onAudioPlayingChange?: (playing: boolean) => void;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onAudioChangeRef = useRef(onAudioPlayingChange);
  onAudioChangeRef.current = onAudioPlayingChange;
  const serverOffsetRef = useRef<number>(serverTime - Date.now());
  serverOffsetRef.current = serverTime - Date.now();
  const [imgError, setImgError] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [zoomedOut, setZoomedOut] = useState(false);
  const [revealReplayKey, setRevealReplayKey] = useState(0);

  const notifyAudioPlaying = (playing: boolean) => {
    setIsPlaying(playing);
    soundFX.setExternalDuck(playing);
    onAudioChangeRef.current?.(playing);
  };

  const isAudio = mediaType === 'audio_s3' || mediaType === 'audio_ost';
  const isVideo = mediaType === 'video_custom';
  const isImage =
    mediaType === 'image_pixel' ||
    mediaType === 'image_silhouette' ||
    mediaType === 'image_zoom' ||
    mediaType === 'image_icon' ||
    mediaType === 'image_creator';

  const canZoomReveal = Boolean(isImage && revealUrl && answerRevealed);

  // Reset error/playing state when question changes & restore BGM on unmount
  useEffect(() => {
    setImgError(false);
    setAudioError(false);
    setAutoplayBlocked(false);
    setCurrentTime(0);
    setDuration(0);
    setZoomedOut(false);
    notifyAudioPlaying(false);
    return () => {
      soundFX.setExternalDuck(false);
      onAudioChangeRef.current?.(false);
    };
  }, [questionId, mediaUrl]);

  // Smooth zoom-out animation when answer is revealed (starts tightly zoomed on the cropped corner, then zooms out to full artwork)
  useEffect(() => {
    if (!canZoomReveal) {
      setZoomedOut(false);
      return;
    }
    setZoomedOut(false);
    const t = window.setTimeout(() => {
      setZoomedOut(true);
    }, 120);
    return () => window.clearTimeout(t);
  }, [canZoomReveal, questionId, revealUrl, revealReplayKey]);

  // Auto-play on QUESTION_OPEN (for Stage) and stop when leaving QUESTION_OPEN (split from endsAt timer so updates never restart media!)
  useEffect(() => {
    if (!isAudio && !isVideo) return;
    const el = isVideo ? videoRef.current : audioRef.current;
    if (!el) return;

    const stopMedia = () => {
      try {
        el.pause();
        el.currentTime = 0;
      } catch {
        // ignore media element errors
      }
      setCurrentTime(0);
      notifyAudioPlaying(false);
    };

    if (phase !== 'QUESTION_OPEN') {
      stopMedia();
      return;
    }

    if (autoPlayOnOpen && mediaUrl) {
      el.currentTime = 0;
      el.play()
        .then(() => {
          setAutoplayBlocked(false);
          notifyAudioPlaying(true);
        })
        .catch(() => {
          setAutoplayBlocked(true);
          notifyAudioPlaying(false);
        });
    }
    return undefined;
  }, [isAudio, isVideo, phase, autoPlayOnOpen, mediaUrl, questionId]);

  // Hard auto-stop when endsAt expires without restarting playback when endsAt changes
  useEffect(() => {
    if ((!isAudio && !isVideo) || phase !== 'QUESTION_OPEN' || !endsAt) return undefined;
    const remainingMs = Math.max(0, endsAt - (Date.now() + serverOffsetRef.current));
    const timer = window.setTimeout(() => {
      const el = isVideo ? videoRef.current : audioRef.current;
      if (!el) return;
      try {
        el.pause();
        el.currentTime = 0;
      } catch {
        // ignore media element errors
      }
      setCurrentTime(0);
      notifyAudioPlaying(false);
    }, remainingMs);
    return () => window.clearTimeout(timer);
  }, [isAudio, isVideo, phase, endsAt, questionId]);

  if (!mediaType || mediaType === 'none' || !mediaUrl) return null;

  const badgeLabel = MEDIA_LABELS[mediaType] ?? mediaType.toUpperCase();

  if (mediaType === 'math_anim') {
    return (
      <div className="border-2 border-[#00e5ff] bg-[#040710] p-2.5 shadow-[0_4px_0_#040710]">
        <div className="mb-2 flex items-center justify-between gap-2 border-b border-[#223863] pb-1.5">
          <span className="bg-[#00e5ff] px-2 py-0.5 font-pixel text-[9px] font-extrabold text-[#040710]">
            ⚡ {badgeLabel}
          </span>
          <span className="font-mono text-[10px] text-[#ffd166]">{questionId}</span>
        </div>
        <SoulburnMathVisual questionId={questionId} mediaUrl={mediaUrl} compact={compact} />
      </div>
    );
  }

  if (isImage) {
    const focus = revealFocus ?? { xPct: 50, yPct: 50, zoom: 3.2 };
    return (
      <div
        className={`border-2 bg-[#040710] p-2.5 shadow-[0_4px_0_#040710] ${
          canZoomReveal ? 'border-[#10e58f]' : 'border-[#00e5ff]'
        }`}
      >
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#223863] pb-1.5">
          <div className="flex items-center gap-2">
            <span
              className={`px-2 py-0.5 font-pixel text-[9px] font-extrabold text-[#040710] ${
                canZoomReveal ? 'bg-[#10e58f]' : 'bg-[#00e5ff]'
              }`}
            >
              {canZoomReveal ? '🔍 ZOOM-OUT CHỨNG MINH ĐÁP ÁN' : `🖼 ${badgeLabel}`}
            </span>
            {canZoomReveal && (
              <button
                type="button"
                onClick={() => setRevealReplayKey((k) => k + 1)}
                className="flex items-center gap-1 border border-[#223863] bg-[#0a1224] px-2 py-0.5 font-pixel text-[8px] uppercase text-[#ffd166] hover:border-[#ffd166]"
                title="Chạy lại hiệu ứng zoom-out"
              >
                <RotateCcw className="h-2.5 w-2.5" /> PHÁT LẠI ZOOM
              </button>
            )}
          </div>
          <span className="font-mono text-[10px] text-slate-400">{questionId}</span>
        </div>
        {imgError ? (
          <div className="flex flex-col items-center justify-center border-2 border-dashed border-[#ffd166]/60 bg-[#0a1224] px-4 py-6 text-center">
            <div className="font-pixel text-[10px] uppercase text-[#ffd166]">
              CHƯA CÓ FILE ẢNH TRÊN Ổ ĐĨA
            </div>
            <div className="mt-1 font-mono text-xs text-slate-300">{mediaUrl}</div>
          </div>
        ) : canZoomReveal && revealUrl ? (
          <div className="relative flex justify-center overflow-hidden border border-[#10e58f]/60 bg-[#070d1c] p-2">
            <img
              key={`${questionId}-reveal-${revealReplayKey}`}
              src={revealUrl}
              alt={`${questionId} FULL REVEAL`}
              onError={() => setImgError(true)}
              style={{
                transformOrigin: `${focus.xPct}% ${focus.yPct}%`,
                transform: zoomedOut ? 'scale(1)' : `scale(${focus.zoom})`,
                filter: zoomedOut ? 'blur(0px)' : 'blur(7px)',
                transition: zoomedOut
                  ? 'transform 2.4s cubic-bezier(0.16, 1, 0.3, 1), filter 1.8s ease-out'
                  : 'none',
              }}
              className={`object-contain will-change-transform ${
                compact ? 'max-h-52' : 'max-h-80 md:max-h-96'
              }`}
            />
          </div>
        ) : (
          <div className="flex justify-center bg-[#02040a] p-2">
            <img
              src={mediaUrl}
              alt={`${questionId} ${badgeLabel}`}
              onError={() => setImgError(true)}
              className={`border border-[#223863] object-contain ${
                mediaType === 'image_pixel' ? '[image-rendering:pixelated]' : ''
              } ${compact ? 'max-h-44' : 'max-h-72 md:max-h-80'}`}
            />
          </div>
        )}
      </div>
    );
  }

  if (isAudio) {
    const canPlay = phase === 'QUESTION_OPEN';
    const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

    const handleToggle = () => {
      const el = audioRef.current;
      if (!el) return;
      if (isPlaying) {
        el.pause();
        el.currentTime = 0;
        setCurrentTime(0);
        notifyAudioPlaying(false);
      } else {
        el.currentTime = 0;
        el.play()
          .then(() => { setAutoplayBlocked(false); notifyAudioPlaying(true); })
          .catch((err: unknown) => {
            notifyAudioPlaying(false);
            const name = err instanceof DOMException ? err.name : '';
            if (name === 'NotAllowedError' || name === 'AbortError') setAutoplayBlocked(true);
            else setAudioError(true);
          });
      }
    };

    const handleToggleMute = () => {
      const el = audioRef.current;
      if (!el) return;
      el.muted = !muted;
      setMuted(!muted);
    };

    const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
      const el = audioRef.current;
      if (!el || !duration || !canPlay) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      el.currentTime = ratio * duration;
      setCurrentTime(el.currentTime);
    };

    return (
      <div className="arcade-panel-gold bg-[#060d1c] p-3">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#223863] pb-2">
          <div className="flex items-center gap-2">
            <span className="bg-[#ffd166] px-2 py-0.5 font-pixel text-[9px] font-extrabold text-[#040710]">
              🔊 {badgeLabel}
            </span>
            <span className="font-mono text-[10px] text-slate-400">{questionId}</span>
          </div>
          <span
            className={`border px-2 py-0.5 font-pixel text-[8px] uppercase ${
              phase === 'QUESTION_OPEN'
                ? isPlaying
                  ? 'border-[#10e58f] bg-[#061c15] text-[#10e58f]'
                  : 'border-[#00e5ff] bg-[#06182c] text-[#00e5ff]'
                : 'border-[#223863] bg-[#040710] text-slate-400'
            }`}
          >
            {phase === 'QUESTION_OPEN'
              ? isPlaying
                ? '● LIVE • TỰ DỪNG KHI HẾT GIỜ'
                : '■ SẴN SÀNG PHÁT'
              : '⏹ ĐÃ KHÓA AUDIO'}
          </span>
        </div>

        <audio
          ref={audioRef}
          src={mediaUrl}
          preload="auto"
          onPlay={() => notifyAudioPlaying(true)}
          onPause={() => notifyAudioPlaying(false)}
          onEnded={() => {
            setCurrentTime(0);
            notifyAudioPlaying(false);
          }}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
          onError={() => {
            notifyAudioPlaying(false);
            setAudioError(true);
          }}
          className="hidden"
        />

        {/* Krillion.io Retro Pixel-Arcade Audio Deck */}
        <div className="flex flex-col gap-2.5 border-2 border-[#223863] bg-[#040710] p-2.5">
          {autoplayBlocked && !isPlaying && phase === 'QUESTION_OPEN' && (
            <button
              type="button"
              onClick={() => {
                const el = audioRef.current;
                if (!el) return;
                el.play()
                  .then(() => { setAutoplayBlocked(false); notifyAudioPlaying(true); })
                  .catch((err: unknown) => {
                    const name = err instanceof DOMException ? err.name : '';
                    if (name === 'NotAllowedError' || name === 'AbortError') setAutoplayBlocked(true);
                    else setAudioError(true);
                  });
              }}
              className="animate-pulse border-2 border-[#ff2e74] bg-[#2a0716] px-2.5 py-1.5 font-pixel text-[9px] uppercase text-[#ffd166]"
            >
              🔇 TRÌNH DUYỆT CHẶN AUTOPLAY — BẤM ĐỂ PHÁT AUDIO!
            </button>
          )}
          {/* Pixel Equalizer Bars */}
          <div className="flex h-9 items-end gap-1 border border-[#223863] bg-[#050a14] px-2 py-1">
            {EQ_HEIGHTS.map((h, i) => (
              <div
                key={i}
                style={{
                  height: isPlaying ? `${h}%` : '18%',
                  backgroundColor: isPlaying
                    ? i % 3 === 0
                      ? '#00e5ff'
                      : i % 3 === 1
                      ? '#ffd166'
                      : '#ff2e74'
                    : '#1a2c50',
                  animationDelay: `${i * 80}ms`,
                }}
                className={`flex-1 transition-all duration-150 ${isPlaying ? 'animate-pulse' : ''}`}
              />
            ))}
          </div>

          {/* Controls + Sharp Progress Bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={!canPlay && !isPlaying}
              onClick={handleToggle}
              className={`kahoot-btn flex items-center gap-1.5 px-3 py-1.5 text-[10px] uppercase ${
                isPlaying
                  ? 'kahoot-red'
                  : canPlay
                  ? 'kahoot-yellow'
                  : 'cursor-not-allowed border-[#223863] bg-[#0a1224] text-slate-500 opacity-50'
              }`}
            >
              {isPlaying ? (
                <>
                  <Square className="h-3 w-3 fill-current" /> DỪNG
                </>
              ) : (
                <>
                  <Play className="h-3 w-3 fill-current" /> PHÁT AUDIO
                </>
              )}
            </button>

            <div className="min-w-[120px] flex-1">
              <div
                onClick={handleSeek}
                className={`relative h-3 w-full border-2 border-[#223863] bg-[#0a1224] ${
                  canPlay ? 'cursor-pointer' : 'cursor-default'
                }`}
                title="Tiến trình âm thanh"
              >
                <div
                  style={{ width: `${pct}%` }}
                  className="h-full bg-[#00e5ff] transition-[width] duration-100"
                />
              </div>
            </div>

            <div className="border border-[#223863] bg-[#0a1224] px-2 py-1 font-mono text-[11px] font-bold text-[#ffd166]">
              {formatClock(currentTime)} / {formatClock(duration)}
            </div>

            <button
              type="button"
              onClick={handleToggleMute}
              className="border-2 border-[#223863] bg-[#0a1224] p-1.5 text-slate-200 hover:border-[#00e5ff] hover:text-[#00e5ff]"
              title={muted ? 'Bật tiếng' : 'Tắt tiếng'}
            >
              {muted ? <VolumeX className="h-4 w-4 text-[#ff2e74]" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {audioError && (
          <div className="mt-2 border-2 border-dashed border-[#ff2e74] bg-[#240917] px-2.5 py-1.5 text-[11px] text-rose-200">
            Chưa tìm thấy file audio: <code className="text-[#ffd166]">{mediaUrl}</code>.
          </div>
        )}
      </div>
    );
  }

  if (isVideo) {
    const canPlay = phase === 'QUESTION_OPEN';
    const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

    const handleToggleVideo = () => {
      const el = videoRef.current;
      if (!el) return;
      if (isPlaying) {
        el.pause();
        el.currentTime = 0;
        setCurrentTime(0);
        notifyAudioPlaying(false);
      } else {
        el.currentTime = 0;
        el.play()
          .then(() => { setAutoplayBlocked(false); notifyAudioPlaying(true); })
          .catch((err: unknown) => {
            notifyAudioPlaying(false);
            const name = err instanceof DOMException ? err.name : '';
            if (name === 'NotAllowedError' || name === 'AbortError') setAutoplayBlocked(true);
            else setAudioError(true);
          });
      }
    };

    const handleToggleMute = () => {
      const el = videoRef.current;
      if (!el) return;
      el.muted = !muted;
      setMuted(!muted);
    };

    return (
      <div className="arcade-panel-pink bg-[#060d1c] p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#223863] pb-1.5">
          <div className="flex items-center gap-2">
            <span className="bg-[#ff2e74] px-2 py-0.5 font-pixel text-[9px] font-extrabold text-white">
              🎬 {badgeLabel}
            </span>
            <span className="font-mono text-[10px] text-slate-400">{questionId}</span>
          </div>
          <span className="font-pixel text-[8px] uppercase text-[#ffd166]">
            {phase === 'QUESTION_OPEN' ? (isPlaying ? '● ĐANG PHÁT CLIP' : '■ SẴN SÀNG PHÁT') : '⏹ ĐÃ KHÓA CLIP'}
          </span>
        </div>

        <div className="border-2 border-[#223863] bg-black">
          {autoplayBlocked && !isPlaying && phase === 'QUESTION_OPEN' && (
            <button
              type="button"
              onClick={handleToggleVideo}
              className="w-full animate-pulse border-b-2 border-[#ff2e74] bg-[#2a0716] px-2.5 py-1.5 font-pixel text-[9px] uppercase text-[#ffd166]"
            >
              🔇 TRÌNH DUYỆT CHẶN AUTOPLAY — BẤM ĐỂ PHÁT VIDEO!
            </button>
          )}
          <video
            ref={videoRef}
            src={mediaUrl}
            playsInline
            preload="metadata"
            onPlay={() => notifyAudioPlaying(true)}
            onPause={() => notifyAudioPlaying(false)}
            onEnded={() => {
              setCurrentTime(0);
              notifyAudioPlaying(false);
            }}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
            onError={() => {
              notifyAudioPlaying(false);
              setAudioError(true);
            }}
            className={`mx-auto w-full object-contain ${compact ? 'max-h-44' : 'max-h-72 md:max-h-80'}`}
          />
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!canPlay && !isPlaying}
            onClick={handleToggleVideo}
            className={`kahoot-btn flex items-center gap-1.5 px-3 py-1.5 text-[10px] uppercase ${
              isPlaying
                ? 'kahoot-red'
                : canPlay
                ? 'kahoot-cyan'
                : 'cursor-not-allowed border-[#223863] bg-[#0a1224] text-slate-500 opacity-50'
            }`}
          >
            {isPlaying ? (
              <>
                <Square className="h-3 w-3 fill-current" /> DỪNG CLIP
              </>
            ) : (
              <>
                <Play className="h-3 w-3 fill-current" /> PHÁT CLIP
              </>
            )}
          </button>

          <div className="min-w-[100px] flex-1">
            <div className="h-3 w-full border-2 border-[#223863] bg-[#0a1224]">
              <div style={{ width: `${pct}%` }} className="h-full bg-[#ff2e74] transition-[width] duration-100" />
            </div>
          </div>

          <div className="border border-[#223863] bg-[#0a1224] px-2 py-1 font-mono text-[11px] font-bold text-[#ffd166]">
            {formatClock(currentTime)} / {formatClock(duration)}
          </div>

          <button
            type="button"
            onClick={handleToggleMute}
            className="border-2 border-[#223863] bg-[#0a1224] p-1.5 text-slate-200 hover:border-[#00e5ff] hover:text-[#00e5ff]"
            title={muted ? 'Bật tiếng' : 'Tắt tiếng'}
          >
            {muted ? <VolumeX className="h-4 w-4 text-[#ff2e74]" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>

        {audioError && (
          <div className="mt-2 border-2 border-dashed border-[#ff2e74] bg-[#240917] px-2.5 py-1.5 text-[11px] text-rose-200">
            Chưa tìm thấy file video: <code className="text-[#ffd166]">{mediaUrl}</code>.
          </div>
        )}
      </div>
    );
  }

  return null;
}
