import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Monitor, Radio, Shield, Volume2, VolumeX } from 'lucide-react';
import { PixelWinterBackdrop } from '../components/PixelWinterBackdrop';
import { E7Icon, NpcAvatar } from '../components/E7Assets';
import { soundFX } from '../lib/sound';

const SPLASH_CARDS = [
  { label: 'Vòng 3 • Chiếm Lãnh Thổ', sub: 'Garo • Mở rộng từng ô từ căn cứ', npc: 'garo' as const, color: '#10e58f', art: '/e7/splash/orbis-day.jpg' },
  { label: 'Vòng 5 • Bom Quà Nổ', sub: 'Huche • Giải nhanh ném bom!', npc: 'huche' as const, color: '#ff2e74', art: '/e7/splash/orbis-night.jpg' },
  { label: 'Vòng 6 • Bàn Tiệc Tham Lam', sub: 'Garo • Ăn Chắc, Ăn Tham hay Phá Đám?', npc: 'garo' as const, color: '#ffd166', art: '/e7/splash/sweet-lobby.jpg' },
  { label: 'Vòng 7 • Vòng Tròn Sinh Tồn', sub: 'Goblicus • Gõ tên tướng xoay vòng 12s', npc: 'goblicus' as const, color: '#38bdf8', art: '/e7/splash/ep-salome.jpg' },
];

export function HomePage() {
  const navigate = useNavigate();
  const [roomCode, setRoomCode] = useState('OTLYCHRISTMAS');
  const [nickname, setNickname] = useState('');
  const [audioOn, setAudioOn] = useState(true);

  // Play chill Winter Lo-Fi BGM on Home screen once browser audio is unlocked
  useEffect(() => {
    soundFX.setGameContext('LOBBY', false, false);
    if (!audioOn) {
      soundFX.setBgm(false);
      soundFX.setEnabled(false);
      return;
    }
    const startChill = () => {
      soundFX.unlock(true);
      soundFX.setBgm(true);
    };
    if (soundFX.bgmEnabled) {
      startChill();
      return;
    }
    window.addEventListener('pointerdown', startChill, { once: true });
    window.addEventListener('keydown', startChill, { once: true });
    return () => {
      window.removeEventListener('pointerdown', startChill);
      window.removeEventListener('keydown', startChill);
    };
  }, [audioOn]);

  // Always stop Home BGM on unmount so navigating to /preview or /stage never overlaps 2 audio tracks
  useEffect(() => {
    return () => {
      soundFX.setBgm(false);
    };
  }, []);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (roomCode.trim()) p.set('room', roomCode.trim().toUpperCase());
    if (nickname.trim()) p.set('name', nickname.trim());
    navigate(`/arena?${p.toString()}`);
  };

  return (
    <div className="relative flex min-h-dvh flex-col px-3 py-4 sm:px-6 sm:py-5">
      <PixelWinterBackdrop snowEnabled showPines />

      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-4">
        {/* Krillion-style top bar */}
        <header className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#223863] pb-2.5 text-xs font-bold uppercase tracking-wider">
          <div className="flex items-center gap-2 text-[#00e5ff]">
            <E7Icon id="arky" size={20} />
            <span className="font-pixel text-[11px]">OTULOWYET</span>
            <span className="text-slate-500">//</span>
            <span className="text-[#ffd166]">27.12.2026</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 border border-[#00e5ff]/60 bg-[#040710] px-2.5 py-0.5 font-pixel text-[10px] text-[#00e5ff]">
              <E7Icon id="skystone" size={13} /> 8 VÒNG + CHUNG KẾT
            </span>
            <span className="hidden items-center gap-1.5 border border-[#10e58f]/60 bg-[#040710] px-2.5 py-0.5 font-pixel text-[10px] text-[#10e58f] sm:inline-flex">
              LIVE 2D ARENA
            </span>
            <button
              type="button"
              onClick={() => {
                const next = !audioOn;
                setAudioOn(next);
                soundFX.setEnabled(next);
                soundFX.setBgm(next);
              }}
              title={audioOn ? 'Tắt âm thanh' : 'Bật âm thanh'}
              className={`border p-1 ${
                audioOn
                  ? 'border-[#00e5ff] bg-[#071626] text-[#00e5ff]'
                  : 'border-[#223863] bg-[#040710] text-slate-500'
              }`}
            >
              {audioOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>
          </div>
        </header>

        {/* Retro Hero Banner */}
        <section className="relative h-40 overflow-hidden border-2 border-[#00e5ff] bg-[#040710] shadow-[0_6px_0_#040710,0_0_24px_rgba(0,229,255,0.18)] sm:h-52 lg:h-60">
          <img
            src="/e7/splash/xmas-2026.webp"
            alt="Epic Seven Christmas 2026 Winter Event"
            className="h-full w-full object-cover object-center opacity-75"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050a14] via-[#050a14]/65 to-[#050a14]/30" />
          <div className="crt-scanlines absolute inset-0 opacity-25" />

          <div className="absolute inset-0 flex flex-col items-center justify-center p-3.5 text-center sm:p-6">
            <div className="mb-1 border border-[#ffd166] bg-[#040710]/90 px-2.5 py-0.5 font-pixel text-[9px] uppercase tracking-widest text-[#ffd166] sm:text-[10px]">
              27.12 // OFFICIAL EPIC SEVEN DUO EVENT
            </div>
            <h1 className="pixel-glitch-title font-display text-2xl font-extrabold uppercase sm:text-5xl">
              OUTLAWYER&apos;S WINTER DUO
            </h1>
            <p className="mt-1.5 max-w-2xl text-[11px] font-medium text-slate-200 sm:text-sm">
              Nhập mã phòng &amp; tên Discord bên dưới để vào quảng trường thi đấu cùng đồng đội!
            </p>
          </div>
        </section>

        {/* Join Room + Player Leaderboard */}
        <section className="grid shrink-0 gap-3 lg:grid-cols-12">
          <form onSubmit={handleJoin} className="arcade-panel-cyan p-3.5 sm:p-4 lg:col-span-8">
            <div className="krillion-divider mb-2.5">VÀO PHÒNG CHƠI</div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="font-pixel text-[10px] uppercase text-[#00e5ff]">MÃ PHÒNG</span>
                <input
                  value={roomCode}
                  onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  maxLength={20}
                  placeholder="OTLYCHRISTMAS"
                  autoComplete="off"
                  className="min-h-[44px] w-full border-2 border-[#223863] bg-[#040710] px-3 py-2 font-pixel text-base text-[#ffd166] outline-none focus:border-[#00e5ff] sm:text-sm"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-pixel text-[10px] uppercase text-[#00e5ff]">TÊN DISCORD</span>
                <input
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  maxLength={24}
                  placeholder="Nhập tên..."
                  autoComplete="nickname"
                  className="min-h-[44px] w-full border-2 border-[#223863] bg-[#040710] px-3 py-2 text-base font-bold text-white outline-none focus:border-[#00e5ff] sm:text-sm"
                />
              </label>
            </div>
            <button
              type="submit"
              className="kahoot-btn kahoot-red mt-3 flex min-h-[48px] w-full touch-manipulation items-center justify-center gap-2 py-2.5 text-sm uppercase"
            >
              BẮT ĐẦU CHƠI <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <button
            type="button"
            onClick={() => navigate('/standings')}
            className="arcade-panel arcade-card-hover flex touch-manipulation flex-col justify-between p-4 text-left hover:border-[#10e58f] lg:col-span-4"
          >
            <div className="flex items-center justify-between">
              <E7Icon id="legend" size={26} />
              <span className="border border-[#10e58f]/60 bg-[#040710] px-2 py-0.5 font-pixel text-[9px] text-[#10e58f]">LIVE</span>
            </div>
            <div className="mt-3">
              <div className="font-display text-base font-extrabold uppercase text-white sm:text-lg">BẢNG XẾP HẠNG</div>
              <div className="mt-0.5 text-xs font-bold text-slate-400">Xem điểm &amp; đội hình trực tiếp</div>
            </div>
            <div className="mt-3 font-pixel text-[10px] text-[#10e58f]">XEM BXH »</div>
          </button>
        </section>

        {/* Featured Rounds */}
        <section>
          <div className="krillion-divider mb-2">VÒNG THI NỔI BẬT</div>
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {SPLASH_CARDS.map((c) => (
              <div
                key={c.label}
                className="arcade-panel arcade-card-hover overflow-hidden"
                style={{ borderColor: c.color }}
              >
                <div className="relative h-20 overflow-hidden border-b-2 border-[#040710] sm:h-24">
                  <img src={c.art} alt={c.label} className="h-full w-full object-cover" />
                  <div className="absolute right-1.5 top-1.5">
                    <NpcAvatar id={c.npc} size={30} borderColor={c.color} />
                  </div>
                </div>
                <div className="p-2.5">
                  <div className="truncate font-display text-xs font-extrabold uppercase" style={{ color: c.color }}>
                    {c.label}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-300">{c.sub}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
        {/* Discreet Staff / MC Area — separated from player controls */}
        <footer className="mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[#223863] pt-2.5 text-[10px] font-bold uppercase text-slate-500">
          <span>OUTLAWYER&apos;S WINTER DUO • 27.12</span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-600">KHU VỰC BTC:</span>
            <button
              type="button"
              onClick={() => navigate('/broadcast')}
              className="inline-flex items-center gap-1 border border-[#223863] bg-[#040710] px-2 py-0.5 text-slate-400 hover:border-[#00e5ff] hover:text-[#00e5ff]"
            >
              <Monitor className="h-3 w-3" /> SÂN KHẤU
            </button>
            <button
              type="button"
              onClick={() => navigate('/control')}
              className="inline-flex items-center gap-1 border border-[#223863] bg-[#040710] px-2 py-0.5 text-slate-400 hover:border-[#ffd166] hover:text-[#ffd166]"
            >
              <Shield className="h-3 w-3" /> MC PANEL
            </button>
            <button
              type="button"
              onClick={() => navigate('/rehearsal')}
              className="inline-flex items-center gap-1 border border-[#223863] bg-[#040710] px-2 py-0.5 text-slate-400 hover:border-[#ff2e74] hover:text-[#ff2e74]"
            >
              <Radio className="h-3 w-3" /> LIVE PREVIEW
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
