import { BellRing, CheckCircle2, HelpCircle, Lock } from 'lucide-react';
import type { ClientGameState } from '../../../shared/types';
import { CountdownHUD } from './CountdownHUD';
import { E7Icon, HeroAvatar, SSIcon } from './E7Assets';

interface OlympiaObstacleBoardProps {
  state: ClientGameState;
  selfPairId?: string | null;
}

export function OlympiaObstacleBoard({ state, selfPairId = null }: OlympiaObstacleBoardProps) {
  const obs = state.obstacle;
  if (!obs) return null;

  const activeRow = obs.activeRowIndex !== null ? obs.rows[obs.activeRowIndex] : null;
  const keywordRaw = obs.keywordRevealed && obs.mainKeyword ? obs.mainKeyword.toUpperCase() : null;
  const keywordChars = (
    keywordRaw ?? obs.mainKeywordMask.replace(/ {2}/g, '§').replace(/ /g, '').replace(/§/g, ' ')
  ).split('');
  const solvedPair = obs.keywordSolvedByPairId
    ? state.pairs.find((p) => p.id === obs.keywordSolvedByPairId)
    : null;
  const buzzPair = obs.activeBuzz ? state.pairs.find((p) => p.id === obs.activeBuzz?.pairId) : null;
  const revealedPiecesCount = obs.revealedPieces.filter(Boolean).length;
  const submittedCount = activeRow ? activeRow.submittedPairIds.length : 0;
  const submittedPct = state.pairs.length > 0 ? Math.round((submittedCount / state.pairs.length) * 100) : 0;

  // 12-tile Hard-Mode Olympia Hidden Picture config
  const tileOwner = [0, 2, 1, 3, 3, 1, 0, 2, 2, 3, 1, 0];
  const openCount = obs.keywordRevealed ? 4 : revealedPiecesCount;
  const stageEffects = [
    { blur: 24, zoom: 3.0, gray: 100, label: 'SIÊU MỜ • 3.0×' },
    { blur: 16, zoom: 2.6, gray: 100, label: 'RẤT MỜ • 2.6×' },
    { blur: 10, zoom: 2.0, gray: 70, label: 'MỜ • 2.0×' },
    { blur: 5, zoom: 1.45, gray: 35, label: 'LỘ DẦN • 1.45×' },
    { blur: 2, zoom: 1.0, gray: 0, label: 'GẦN RÕ' },
  ];
  const fx = stageEffects[Math.min(openCount, 4)];
  const imgStyle = obs.keywordRevealed
    ? { filter: 'none', transform: 'scale(1)' }
    : {
        filter: `blur(${fx.blur}px) grayscale(${fx.gray}%) contrast(1.08)`,
        transform: `scale(${fx.zoom})`,
      };

  return (
    <div className="space-y-3">
      {/* ALWAYS-VISIBLE TOP COUNTDOWN BAR FOR ROUND 2 */}
      <CountdownHUD
        endsAt={activeRow?.status === 'OPEN' ? obs.endsAt : null}
        startedAt={obs.startedAt}
        durationSec={obs.durationSec ?? 20}
        serverTime={state.serverTime}
        label={
          activeRow
            ? `VÒNG 2 • HÀNG NGANG #${activeRow.rowIndex + 1} (${activeRow.letterCount} CHỮ CÁI)`
            : 'VÒNG 2 • CHƯỚNG NGẠI VẬT'
        }
        idleLabel={
          obs.keywordRevealed
            ? '🏆 ĐÃ GIẢI MÃ CHƯỚNG NGẠI VẬT!'
            : activeRow?.status === 'LOCKED'
            ? '⏱️ HẾT GIỜ — CHỜ MC CHẤM & LẬT Ô!'
            : activeRow?.status === 'REVEALED'
            ? '✓ ĐÃ LẬT HÀNG — CHỜ MỞ HÀNG TIẾP'
            : 'CHỜ MC MỞ HÀNG NGANG (1 → 4) • 20S/HÀNG'
        }
        size="normal"
      />

      {/* ZONE 1: HERO MAIN OBSTACLE KEYWORD BANNER — WARM CRIMSON & GOLD (OLYMPIA CNV) */}
      <div className="relative overflow-hidden border-4 border-[#ffd166] bg-[#1e0b16] px-4 py-4 shadow-[0_6px_0_#040710,0_0_28px_rgba(255,209,102,0.22)] sm:px-6 sm:py-5">
        <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-15" />
        <div className="relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#ffd166]/45 pb-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="bg-[#ffd166] px-3 py-1 font-pixel text-[10px] font-bold uppercase text-[#040710] shadow-[0_2px_0_#040710]">
                ★ TỪ KHÓA CHƯỚNG NGẠI VẬT ★
              </span>
              <span className="pixel-glitch-sm font-display text-lg font-extrabold uppercase text-white sm:text-2xl">
                {obs.puzzleTitle}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="border-2 border-[#ffd166] bg-[#040710] px-2.5 py-1 font-pixel text-xs text-[#ffd166]">
                +{obs.currentBonusPoints} <SSIcon size={13} />
              </span>
              <span className="border-2 border-[#ff2e74] bg-[#040710] px-2.5 py-1 font-pixel text-xs text-[#ff8fb4]">
                {obs.mainKeywordLength} CHỮ CÁI
              </span>
            </div>
          </div>

          {/* GIANT OLYMPIA KEYWORD TILES */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            {keywordChars.map((ch, idx) =>
              ch === ' ' ? (
                <div key={idx} className="w-4 sm:w-6" />
              ) : (
                <div
                  key={idx}
                  className={`flex h-12 w-10 items-center justify-center border-2 font-display text-2xl font-extrabold uppercase transition-all duration-300 sm:h-14 sm:w-12 sm:text-3xl ${
                    obs.keywordRevealed
                      ? 'border-[#10e58f] bg-[#10e58f] text-[#040710] shadow-[0_4px_0_#040710,0_0_20px_rgba(16,229,143,0.65)]'
                      : 'border-[#ffd166] bg-[#040710] text-[#ffd166] shadow-[0_4px_0_#040710,0_0_14px_rgba(255,209,102,0.3)]'
                  }`}
                >
                  {obs.keywordRevealed ? ch : '?'}
                </div>
              )
            )}
          </div>

          {solvedPair && obs.keywordRevealed && (
            <div className="mt-3 flex items-center justify-center gap-2.5 border-2 border-[#10e58f] bg-[#07261b] px-4 py-2">
              <HeroAvatar id={solvedPair.avatar} size={28} borderColor={solvedPair.color} />
              <span className="font-display text-sm font-extrabold uppercase text-[#10e58f] sm:text-base">
                🏆 {solvedPair.name} CHINH PHỤC CHƯỚNG NGẠI VẬT!
              </span>
            </div>
          )}
        </div>
      </div>

      {/* CLEAR OLYMPIA SECTION SEPARATOR BETWEEN MAIN CNV & HORIZONTAL CROSSWORD ROWS */}
      <div className="flex items-center gap-3 py-1">
        <div className="h-[3px] flex-1 bg-[#00e5ff]/60" />
        <span className="border-2 border-[#00e5ff] bg-[#041428] px-3 py-1 font-pixel text-[10px] uppercase tracking-wider text-[#00e5ff] shadow-[0_3px_0_#040710]">
          ▼ PHẦN Ô CHỮ HÀNG NGANG (4 GỢI Ý) ▼
        </span>
        <div className="h-[3px] flex-1 bg-[#00e5ff]/60" />
      </div>

      {/* Active Keyword Buzz Siren Banner */}
      {obs.activeBuzz && (
        <div className="arcade-panel-pink animate-urgent-pulse flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <BellRing className="h-6 w-6 text-[#ffd166]" />
            {buzzPair && <HeroAvatar id={buzzPair.avatar} size={36} borderColor={buzzPair.color} />}
            <div>
              <div className="font-pixel text-[10px] uppercase text-[#ffd166]">
                🔔 TÍN HIỆU TRẢ LỜI CHƯỚNG NGẠI VẬT!
              </div>
              <div className="font-display text-lg font-extrabold text-white sm:text-xl">
                {obs.activeBuzz.pairName}{' '}
                <span className="text-xs font-normal text-slate-300">({obs.activeBuzz.playerName})</span>
              </div>
            </div>
          </div>
          <div className="min-w-[200px] border-2 border-[#ffd166] bg-[#040710] px-4 py-2 text-center font-display text-lg font-extrabold uppercase sm:text-2xl">
            {obs.activeBuzz.answerText?.trim() ? (
              <span className="text-[#ffd166]">"{obs.activeBuzz.answerText}"</span>
            ) : (
              <span className="animate-pulse font-pixel text-[11px] text-slate-400">
                ĐANG GÕ ĐÁP ÁN...
              </span>
            )}
          </div>
        </div>
      )}

      {/* ZONE 2: COOL CYAN/NAVY OLYMPIA CROSSWORD BOARD + MYSTERY PICTURE */}
      <div className="grid items-stretch gap-3.5 lg:grid-cols-12">
        {/* Left Column: Olympia Blue/Cyan Crossword Panel (Active Question + 4 Horizontal Rows) */}
        <div className="arcade-panel-cyan flex flex-col justify-between gap-3 bg-[#051226]/95 p-3.5 lg:col-span-7">
          {/* Active Question Spotlight (Crisp & Easy to Read!) */}
          {activeRow && (activeRow.status === 'OPEN' || activeRow.status === 'LOCKED') && activeRow.question && (
            <div className="arcade-panel-cyan px-4 py-3.5">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold uppercase">
                <span className="bg-[#00e5ff] px-2.5 py-0.5 font-pixel text-[10px] text-[#040710]">
                  CÂU HỎI HÀNG #{activeRow.rowIndex + 1} • {activeRow.letterCount} CHỮ
                </span>
                <span className="font-pixel text-[11px] text-[#ffd166]">
                  ⚡ {submittedCount}/{state.pairs.length} ĐỘI ĐÃ CHỐT ({submittedPct}%)
                </span>
              </div>
              <div className="flex items-start gap-2.5 font-display text-lg font-extrabold leading-snug text-white sm:text-xl xl:text-2xl">
                <HelpCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#00e5ff]" />
                <span>{activeRow.question}</span>
              </div>
            </div>
          )}

          {/* 4 High-Contrast Olympia Horizontal Rows */}
          <div className="flex flex-1 flex-col justify-between gap-2.5">
            {obs.rows.map((row) => {
              const isActive = obs.activeRowIndex === row.rowIndex;
              const isRevealed = row.status === 'REVEALED';
              const isOpen = row.status === 'OPEN';
              const letters = (isRevealed && row.answer ? row.answer.toUpperCase() : row.letterPattern).split('');
              let nonSpaceIdx = 0;

              return (
                <div
                  key={row.id}
                  className={`border-2 px-3.5 py-3 shadow-[0_3px_0_#040710] transition-all ${
                    isRevealed
                      ? 'border-[#10e58f] bg-[#07261b]/95'
                      : isOpen
                      ? 'border-[#ffd166] bg-[#221906]/95 shadow-[0_3px_0_#040710,0_0_18px_rgba(255,209,102,0.28)]'
                      : isActive
                      ? 'border-[#00e5ff] bg-[#071c33]/95'
                      : 'border-[#34538a] bg-[#0b1730]/95'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center font-pixel text-sm font-bold ${
                          isRevealed
                            ? 'bg-[#10e58f] text-[#040710]'
                            : isOpen
                            ? 'bg-[#ffd166] text-[#040710]'
                            : 'border-2 border-[#3b5f9e] bg-[#040710] text-[#00e5ff]'
                        }`}
                      >
                        {row.rowIndex + 1}
                      </span>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {letters.map((ch, i) => {
                          if (ch === ' ') return <div key={i} className="w-2.5" />;
                          const curNonSpace = nonSpaceIdx++;
                          const isHighlight = row.highlightIndex !== undefined && curNonSpace === row.highlightIndex;
                          return (
                            <span
                              key={i}
                              className={`flex h-9 w-8 items-center justify-center border-2 font-display text-base font-extrabold uppercase sm:h-10 sm:w-9 sm:text-lg ${
                                isRevealed
                                  ? isHighlight
                                    ? 'border-[#ffd166] bg-[#ffd166] text-[#040710]'
                                    : 'border-[#10e58f] bg-[#042419] text-white'
                                  : isOpen
                                  ? isHighlight
                                    ? 'border-[#ffd166] bg-[#ffd166]/25 text-[#ffd166]'
                                    : 'border-[#00e5ff] bg-[#040710] text-[#00e5ff]'
                                  : isHighlight
                                  ? 'border-[#ffd166]/70 bg-[#1a1508] text-[#ffd166]'
                                  : 'border-[#4668a6] bg-[#060f22] text-slate-300'
                              }`}
                            >
                              {isRevealed ? ch : isHighlight ? '★' : '•'}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 text-xs font-extrabold">
                      <span className="border border-[#3b5f9e] bg-[#040710] px-2 py-0.5 text-slate-200">
                        {row.letterCount} CHỮ
                      </span>
                      {isOpen && (
                        <span className="bg-[#00e5ff]/20 px-2 py-0.5 text-[#00e5ff]">
                          {row.submittedPairIds.length}/{state.pairs.length}
                        </span>
                      )}
                      {isRevealed && (
                        <span className="flex items-center gap-1 text-[#10e58f]">
                          <CheckCircle2 className="h-3.5 w-3.5" /> {row.correctPairIds.length}
                        </span>
                      )}
                      <span className="flex items-center gap-1 font-pixel text-[10px] text-[#ffd166]">
                        +{row.points} <E7Icon id="skystone" size={12} />
                      </span>
                    </div>
                  </div>

                  {isRevealed && row.fastestPairId && (
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-[#ffd166]">
                      <E7Icon id="bm" size={13} />
                      Nhanh nhất (+30 <SSIcon size={11} />): {state.pairs.find((p) => p.id === row.fastestPairId)?.name}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Larger 12-Tile Hidden Picture + Clear Live Team Status Chips */}
        <div className="arcade-panel flex flex-col justify-between gap-3 p-3.5 lg:col-span-5">
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="font-pixel text-[10px] uppercase text-[#00e5ff]">
                HÌNH GỢI Ý ({revealedPiecesCount}/4 HÀNG)
              </span>
              <span className="border border-[#ffd166]/80 bg-[#040710] px-2 py-0.5 text-[10px] font-bold text-[#ffd166]">
                {obs.keywordRevealed ? 'RÕ 100%' : fx.label}
              </span>
            </div>

            <div className="relative h-[clamp(240px,36vh,360px)] w-full overflow-hidden border-2 border-[#ffd166] bg-[#040710]">
              {obs.imageUrl && (
                <img
                  src={obs.imageUrl}
                  alt={obs.puzzleTitle}
                  style={imgStyle}
                  className="h-full w-full object-cover transition-all duration-700"
                />
              )}

              <div className="absolute inset-0 grid grid-cols-4 grid-rows-3">
                {tileOwner.map((ownerRow, idx) => {
                  const open = obs.revealedPieces[ownerRow] || obs.keywordRevealed;
                  return (
                    <div
                      key={idx}
                      className={`flex flex-col items-center justify-center border border-[#00e5ff]/40 transition-all duration-500 ${
                        open
                          ? 'pointer-events-none scale-105 bg-transparent opacity-0'
                          : 'bg-[#071529]/95 opacity-100'
                      }`}
                    >
                      <Lock className="h-4 w-4 text-[#00e5ff]/75" />
                      <span className="mt-0.5 font-pixel text-xs text-[#ffd166]">#{ownerRow + 1}</span>
                    </div>
                  );
                })}
              </div>

              {!obs.keywordRevealed && revealedPiecesCount < 4 && (
                <div className="pointer-events-none absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center border-2 border-[#ffd166] bg-[#040710] shadow-[0_0_16px_rgba(255,209,102,0.4)]">
                  <span className="font-pixel text-sm text-[#ffd166]">?</span>
                  <span className="text-[9px] font-bold uppercase text-slate-200">CNV</span>
                </div>
              )}
            </div>
          </div>

          {/* Live Team Status Chips */}
          {state.pairs.length > 0 && (
            <div className="shrink-0">
              <div className="krillion-divider mb-1.5">TRẠNG THÁI {state.pairs.length} ĐỘI</div>
              <div className="grid max-h-[144px] grid-cols-2 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-3">
                {state.pairs.map((p) => {
                  const isBuzzing = obs.activeBuzz?.pairId === p.id;
                  const isSolver = obs.keywordSolvedByPairId === p.id && obs.keywordRevealed;
                  const isLockedBuzz = obs.lockedBuzzPairIds.includes(p.id);
                  const isSubmitted = Boolean(activeRow?.submittedPairIds.includes(p.id));
                  const isCorrect = Boolean(activeRow?.status === 'REVEALED' && activeRow.correctPairIds.includes(p.id));
                  const isWrong = Boolean(activeRow?.status === 'REVEALED' && activeRow.wrongPairIds.includes(p.id));
                  const isSelfPair = selfPairId === p.id;

                  let badge = '•';
                  let border = '#34538a';
                  let textColor = '#cbd5e1';
                  if (isBuzzing) { badge = '🚨'; border = '#ff2e74'; textColor = '#ffd166'; }
                  else if (isSolver) { badge = '🏆'; border = '#10e58f'; textColor = '#10e58f'; }
                  else if (isCorrect) { badge = '✓'; border = '#10e58f'; textColor = '#10e58f'; }
                  else if (isWrong) { badge = '✗'; border = '#ff2e74'; textColor = '#ff8fb4'; }
                  else if (isSubmitted && activeRow && activeRow.status !== 'HIDDEN') { badge = '⚡'; border = '#00e5ff'; textColor = '#00e5ff'; }

                  return (
                    <span
                      key={p.id}
                      style={{ borderColor: isSelfPair ? '#ffffff' : border }}
                      className={`flex min-w-0 items-center gap-1.5 border bg-[#040710] px-2 py-1 text-[11px] font-bold ${
                        isBuzzing ? 'animate-urgent-pulse bg-[#ff2e74]/25' : ''
                      }`}
                    >
                      <HeroAvatar id={p.avatar} size={18} borderColor={p.color} />
                      <span className="min-w-0 flex-1 truncate text-white">{p.name}</span>
                      <span className="shrink-0" style={{ color: textColor }}>{badge}</span>
                      {isLockedBuzz && <span className="shrink-0 text-[10px] text-[#ff8fb4]">🔒</span>}
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
