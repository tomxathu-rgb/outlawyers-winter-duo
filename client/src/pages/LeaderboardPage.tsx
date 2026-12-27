import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUND_INFO, type ClientGameState } from '../../../shared/types';
import { emitWithAck, getSocket } from '../lib/socket';
import { PixelWinterBackdrop } from '../components/PixelWinterBackdrop';
import { E7Icon, HeroAvatar } from '../components/E7Assets';
import { LeaderboardList } from '../components/LeaderboardList';

export function LeaderboardPage() {
  const [state, setState] = useState<ClientGameState | null>(null);

  useEffect(() => {
    const socket = getSocket();
    const onState = (s: ClientGameState) => setState(s);
    const joinSpectator = () => {
      void emitWithAck('spectator:join');
    };
    socket.on('state:update', onState);
    socket.on('connect', joinSpectator);
    joinSpectator();
    return () => {
      socket.off('state:update', onState);
      socket.off('connect', joinSpectator);
    };
  }, []);

  const soloPlayers = state ? state.players.filter((p) => !p.pairId && p.inSoloPool && !p.isBot) : [];
  const roundMeta = state ? ROUND_INFO[state.round] : null;

  return (
    <div className="relative flex min-h-dvh flex-col px-3 py-4 sm:px-6 sm:py-5">
      <PixelWinterBackdrop snowEnabled />
      <div className="relative z-10 mx-auto w-full max-w-4xl space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#223863] pb-2.5">
          <div className="flex items-center gap-2">
            <Link to="/" className="border-2 border-[#223863] bg-[#040710] px-2.5 py-1 font-pixel text-[10px] text-[#00e5ff] hover:border-[#00e5ff]">
              ← TRANG CHỦ
            </Link>
            <E7Icon id="legend" size={24} />
            <span className="font-display text-sm font-extrabold uppercase text-[#ffd166] sm:text-base">
              OUTLAWYER&apos;S WINTER DUO • BXH TRỰC TIẾP
            </span>
          </div>
          <div className="flex items-center gap-2">
            {state && (
              <span className="border border-[#00e5ff] bg-[#040710] px-2.5 py-0.5 font-pixel text-[10px] text-[#00e5ff]">
                PHÒNG #{state.roomCode}
              </span>
            )}
            <Link to="/arena" className="kahoot-btn kahoot-red px-3 py-1 text-[10px] uppercase">
              VÀO CHƠI »
            </Link>
          </div>
        </header>

        {!state ? (
          <div className="arcade-panel p-8 text-center font-pixel text-xs text-[#00e5ff]">ĐANG KẾT NỐI BẢNG XẾP HẠNG...</div>
        ) : (
          <>
            <div className="arcade-panel-cyan flex flex-wrap items-center justify-between gap-2 p-3">
              <div>
                <div className="font-pixel text-[10px] text-[#00e5ff]">VÒNG HIỆN TẠI</div>
                <div className="font-display text-lg font-extrabold uppercase text-white">
                  {roundMeta?.title ?? state.round}
                </div>
              </div>
              <div className="flex gap-3 text-right font-pixel text-[10px]">
                <div className="border border-[#ffd166]/60 bg-[#040710] px-2.5 py-1.5 text-[#ffd166]">
                  {state.pairs.length} CẶP ĐÔI
                </div>
                <div className="border border-[#10e58f]/60 bg-[#040710] px-2.5 py-1.5 text-[#10e58f]">
                  {state.connectedPlayerCount} ONLINE
                </div>
              </div>
            </div>

            <section className="arcade-panel-gold p-4">
              <div className="krillion-divider mb-3">BẢNG XẾP HẠNG CẶP ĐÔI</div>
              <LeaderboardList pairs={state.pairs} players={state.players} />
            </section>

            {soloPlayers.length > 0 && (
              <section className="arcade-panel p-4">
                <div className="krillion-divider mb-3">ĐĂNG KÝ ĐƠN — CHỜ GHÉP RANDOM NGÀY 27.12 ({soloPlayers.length} NGƯỜI)</div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {soloPlayers.map((p) => (
                    <div key={p.id} className="flex items-center gap-2 border-2 border-[#223863] bg-[#040710] p-2">
                      <HeroAvatar id={p.avatar} size={32} borderColor="#00e5ff" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-extrabold text-white">{p.name}</div>
                        {p.discordUsername && (
                          <div className="truncate font-mono text-[10px] text-[#00e5ff]">@{p.discordUsername}</div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
