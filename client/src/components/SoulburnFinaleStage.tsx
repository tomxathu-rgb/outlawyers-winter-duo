import { motion, AnimatePresence } from 'framer-motion';
import type { ClientGameState, SoulburnTier } from '../../../shared/types';
import { CountdownHUD } from './CountdownHUD';
import { E7Icon, HeroAvatar, SkystoneText, SSIcon } from './E7Assets';
import { SoulburnMediaBox } from './SoulburnMediaBox';

const TIER_STYLES: Record<
  SoulburnTier,
  { label: string; border: string; bg: string; text: string; badgeBg: string }
> = {
  200: {
    label: '200 SS • DỄ',
    border: 'border-[#10e58f]',
    bg: 'bg-[#061c15]',
    text: 'text-[#10e58f]',
    badgeBg: 'bg-[#10e58f] text-[#040710]',
  },
  400: {
    label: '400 SS • VỪA',
    border: 'border-[#00e5ff]',
    bg: 'bg-[#06182c]',
    text: 'text-[#00e5ff]',
    badgeBg: 'bg-[#00e5ff] text-[#040710]',
  },
  600: {
    label: '600 SS • KHÓ',
    border: 'border-[#ff2e74]',
    bg: 'bg-[#240917]',
    text: 'text-[#ff2e74]',
    badgeBg: 'bg-[#ff2e74] text-white',
  },
};

export function SoulburnFinaleStage({
  state,
  compact = false,
}: {
  state: ClientGameState;
  compact?: boolean;
}) {
  const sb = state.soulburnFinale;
  const rt = sb.runtime;
  const q = sb.currentQuestion;
  const activePair = state.pairs.find((p) => p.id === rt.activePairId) ?? null;
  const activeMembers = activePair
    ? state.players.filter((p) => activePair.memberIds.includes(p.id))
    : [];
  const currentTier = (rt.pack[rt.currentSlotIndex] ?? 400) as SoulburnTier;
  const currentHalf = Math.round(currentTier / 2);
  const isSoulburn = rt.soulburnArmed;
  const showSoulburnActive =
    isSoulburn &&
    (rt.phase === 'READY' || rt.phase === 'QUESTION_OPEN' || rt.phase === 'LOCKED' || rt.phase === 'STEAL');

  return (
    <div className="space-y-2.5">
      {!compact && (
        <CountdownHUD
          endsAt={rt.endsAt}
          startedAt={rt.startedAt}
          durationSec={rt.durationSec ?? sb.tierTimeLimitSec[currentTier] ?? 12}
          serverTime={state.serverTime}
          size="compact"
          label={
            isSoulburn
              ? `🔥 SOULBURN KÍCH HOẠT — CÂU #${rt.currentSlotIndex + 1} (${currentTier} SS × 2)`
              : `VÒNG 8 • VỀ ĐÍCH SOULBURN — CÂU #${rt.currentSlotIndex + 1} (${currentTier} SS)`
          }
          idleLabel={
            rt.phase === 'IDLE'
              ? 'CHỜ MC MỜI ĐỘI LÊN SÀN VỀ ĐÍCH'
              : rt.phase === 'PACK_SELECT'
              ? `${activePair?.name ?? 'ĐỘI THI'} ĐANG CHỌN GÓI CÂU HỎI`
              : rt.phase === 'READY'
              ? isSoulburn
                ? '🔥 ĐÃ KHẮC ẤN SOULBURN — CHỜ MC MỞ CÂU HỎI!'
                : 'SẴN SÀNG — CÓ THỂ BẬT 🔥 SOULBURN TRƯỚC KHI MỞ CÂU!'
              : rt.phase === 'LOCKED'
              ? '⏱️ HẾT GIỜ — CHỜ MC CHẤM ĐIỂM!'
              : rt.phase === 'JUDGED'
              ? 'ĐÃ CÔNG BỐ KẾT QUẢ CÂU HỎI'
              : '🏁 HOÀN THÀNH LƯỢT VỀ ĐÍCH'
          }
        />
      )}

      {/* Main Retro Pixel-Arcade Arena Panel (Sharp 0px corners, Krillion.io style) */}
      <div
        className={`relative overflow-hidden transition-all ${
          showSoulburnActive
            ? 'arcade-panel-cyan shadow-[0_6px_0_#040710,0_0_36px_rgba(0,229,255,0.45)]'
            : rt.phase === 'JUDGED'
            ? rt.slotResults[rt.currentSlotIndex]?.verdict === 'CORRECT'
              ? 'arcade-panel border-[#10e58f] shadow-[0_6px_0_#040710,0_0_28px_rgba(16,229,143,0.35)]'
              : rt.slotResults[rt.currentSlotIndex]?.verdict === 'SKIPPED'
              ? 'arcade-panel-gold'
              : 'arcade-panel-pink shadow-[0_6px_0_#040710,0_0_28px_rgba(255,46,116,0.35)]'
            : 'arcade-panel-gold'
        } ${compact ? 'p-3' : 'p-5'}`}
      >
        <div className="crt-scanlines absolute inset-0 opacity-20" />

        <div className="relative z-10">
          {/* Soulburn High-Voltage Warning Banner */}
          {showSoulburnActive && (
            <div className="animate-urgent-pulse mb-4 flex flex-wrap items-center justify-center gap-2 border-2 border-[#00e5ff] bg-[#041d33] px-4 py-2.5 text-center shadow-[0_4px_0_#040710,0_0_24px_rgba(0,229,255,0.45)]">
              <span className="bg-[#00e5ff] px-2.5 py-0.5 font-pixel text-[10px] text-[#040710]">
                🔥 SOULBURN • NGÔI SAO HY VỌNG ×2
              </span>
              <span className="font-display text-sm font-extrabold uppercase tracking-wider text-white md:text-base">
                ĐÚNG <span className="text-[#10e58f]">+{currentTier * 2} <SSIcon size={14} /></span> // SAI{' '}
                <span className="text-[#ff2e74]">-{currentHalf} <SSIcon size={14} /></span>
              </span>
            </div>
          )}

          {/* IDLE State */}
          {rt.phase === 'IDLE' && (
            <div className="space-y-3 py-4 text-center">
              <div className="inline-flex items-center gap-2 border-2 border-[#00e5ff] bg-[#040710] px-3 py-1 font-pixel text-[10px] uppercase tracking-widest text-[#00e5ff]">
                🔥 VÒNG 8 // VỀ ĐÍCH KHẮC ẤN SOULBURN
              </div>
              <h2 className="pixel-glitch-title font-display text-2xl font-extrabold uppercase md:text-4xl">
                AI SẼ BỨT PHÁ NGAY TRƯỚC CHUNG KẾT?
              </h2>
              <p className="mx-auto max-w-2xl text-xs font-medium text-slate-200 md:text-sm">
                Mỗi cặp lên sàn chọn gói <strong className="text-[#ffd166]">{sb.questionsPerPair} câu</strong>{' '}
                (200 / 400 / 600 <SSIcon size={13} />) và có <strong className="text-[#00e5ff]">1 lần bật Soulburn</strong> trước khi mở câu:
                <span className="font-extrabold text-[#10e58f]"> Đúng +200% điểm gói</span> •{' '}
                <span className="font-extrabold text-[#ff2e74]">Sai -50% điểm gói</span>. Trả lời sai đội chính có thể mở <strong className="text-[#ffd166]">pha Cướp Điểm 5s</strong>: cướp đúng ăn +50% điểm gói (đội chính -50% nếu không Soulburn), cướp sai bị -50% điểm gói!
              </p>
              <div className="mx-auto grid max-w-xl grid-cols-3 gap-2 pt-1">
                {([200, 400, 600] as SoulburnTier[]).map((tier) => (
                  <div key={tier} className={`border-2 p-2.5 ${TIER_STYLES[tier].border} ${TIER_STYLES[tier].bg}`}>
                    <div className={`inline-flex items-center gap-1 font-pixel text-xs ${TIER_STYLES[tier].text}`}>{tier} <SSIcon size={12} /></div>
                    <div className="mt-0.5 text-[11px] font-bold uppercase text-slate-300">
                      {sb.tierTimeLimitSec[tier]} GIÂY
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Active Pair Spotlight Header */}
          {activePair && rt.phase !== 'IDLE' && (
            <div
              style={{ borderColor: activePair.color }}
              className="mb-4 flex flex-wrap items-center justify-between gap-3 border-2 bg-[#040710]/95 px-4 py-3 shadow-[0_4px_0_#040710]"
            >
              <div className="flex items-center gap-3">
                <HeroAvatar id={activePair.avatar} size={compact ? 44 : 60} borderColor={activePair.color} />
                <div>
                  <div className="font-pixel text-[9px] uppercase tracking-wider text-[#00e5ff]">
                    🎤 ĐANG LÊN SÀN VỀ ĐÍCH
                  </div>
                  <div className="pixel-glitch-sm font-display text-xl font-extrabold uppercase md:text-3xl">
                    {activePair.name}
                  </div>
                  {activeMembers.length > 0 && (
                    <div className="text-xs font-bold text-slate-300">
                      {activeMembers.map((m) => m.name).join(' & ')}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div
                  className={`border-2 px-3 py-1.5 font-pixel text-[10px] uppercase ${
                    rt.soulburnUsed
                      ? 'border-[#223863] bg-[#0a1224] text-slate-400'
                      : rt.soulburnArmed
                      ? 'border-[#00e5ff] bg-[#00e5ff] text-[#040710] shadow-[0_0_16px_rgba(0,229,255,0.6)]'
                      : 'border-[#00e5ff] bg-[#04182b] text-[#00e5ff]'
                  }`}
                >
                  {rt.soulburnUsed
                    ? '🔥 SOULBURN: ĐÃ DÙNG'
                    : rt.soulburnArmed
                    ? '🔥 SOULBURN: ĐANG BẬT!'
                    : '✨ SOULBURN: CÒN 1 LƯỢT'}
                </div>
                <div className="border-2 border-[#ffd166] bg-[#1a1306] px-3.5 py-1.5 text-right">
                  <div className="font-pixel text-[8px] uppercase text-[#ffd166]/80">TỔNG ĐIỂM</div>
                  <div className="flex items-center justify-end gap-1 font-pixel text-base text-[#ffd166] md:text-lg">
                    {activePair.score.toLocaleString('vi-VN')} <E7Icon id="skystone" size={16} />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Pack Slots Bar (Sharp Arcade Score Cards) */}
          {activePair && rt.phase !== 'IDLE' && (
            <div className="mb-4 grid grid-cols-3 gap-2.5">
              {rt.pack.map((tier, idx) => {
                const slot = rt.slotResults[idx];
                const isCurrent =
                  rt.phase !== 'PACK_SELECT' && rt.phase !== 'TURN_DONE' && idx === rt.currentSlotIndex;
                const style = TIER_STYLES[tier];
                return (
                  <div
                    key={idx}
                    className={`border-2 px-3 py-3 text-center shadow-[0_4px_0_#040710] transition-all ${
                      slot?.verdict === 'CORRECT'
                        ? 'border-[#10e58f] bg-[#07261b]'
                        : slot?.verdict === 'WRONG'
                        ? 'border-[#ff2e74] bg-[#290817]'
                        : slot?.verdict === 'SKIPPED'
                        ? 'border-[#ffd166] bg-[#1a1306]'
                        : isCurrent
                        ? 'border-[#ffd166] bg-[#1c1507] ring-2 ring-[#ffd166]/60'
                        : `${style.border} ${style.bg}`
                    }`}
                  >
                    <div className="flex items-center justify-center gap-1.5 font-pixel text-[9px] uppercase text-slate-200">
                      <span>CÂU #{idx + 1}</span>
                      {(slot?.soulburn || (isCurrent && rt.soulburnArmed)) && (
                        <span className="bg-[#00e5ff] px-1.5 py-0.5 text-[9px] font-extrabold text-[#040710]">
                          🔥 ×2
                        </span>
                      )}
                    </div>
                    <div className={`mt-1 inline-flex items-center gap-1 font-display text-xl font-extrabold md:text-2xl ${style.text}`}>
                      {tier} <SSIcon size={16} />
                    </div>
                    <div className="mt-1 font-pixel text-[10px]">
                      {slot?.verdict === 'CORRECT' ? (
                        <span className="inline-flex items-center gap-0.5 text-[#10e58f]">✓ +{slot.pointsDelta} <SSIcon size={11} /></span>
                      ) : slot?.verdict === 'WRONG' ? (
                        <span className="inline-flex items-center gap-0.5 text-[#ff2e74]">✗ {slot.pointsDelta} <SSIcon size={11} /></span>
                      ) : slot?.verdict === 'SKIPPED' ? (
                        <span className="text-[#ffd166]">⏭ BỎ QUA</span>
                      ) : isCurrent ? (
                        <span className="text-[#ffd166]">▶ ĐANG THI</span>
                      ) : (
                        <span className="text-slate-400">{sb.tierTimeLimitSec[tier]}S</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* PACK_SELECT */}
          {rt.phase === 'PACK_SELECT' && (
            <div className="border-2 border-[#ffd166] bg-[#040710]/90 p-6 text-center space-y-2 shadow-[0_4px_0_#040710]">
              <div className="font-pixel text-[10px] uppercase text-[#00e5ff]">ĐANG CHỌN GÓI CÂU HỎI</div>
              <div className="pixel-glitch-sm inline-flex items-center justify-center gap-1.5 font-display text-2xl font-extrabold uppercase text-[#ffd166] md:text-4xl">
                GÓI {rt.pack.join(' – ')} <SSIcon size={24} />
              </div>
              <p className="text-sm font-bold text-slate-200">
                Tổng điểm gốc:{' '}
                <strong className="text-[#ffd166]">{rt.pack.reduce((a, b) => a + b, 0)} <SSIcon size={14} /></strong> (tối đa{' '}
                <strong className="text-[#00e5ff]">
                  {rt.pack.reduce((a, b) => a + b, 0) + Math.max(...rt.pack)} <SSIcon size={14} />
                </strong>{' '}
                nếu trúng Soulburn!)
              </p>
            </div>
          )}

          {/* READY */}
          {rt.phase === 'READY' && (
            <div className="border-2 border-[#00e5ff] bg-[#040710]/90 p-6 text-center space-y-2.5 shadow-[0_4px_0_#040710]">
              <div className="inline-flex items-center justify-center gap-1 font-pixel text-[10px] uppercase tracking-widest text-[#ffd166]">
                CHUẨN BỊ MỞ CÂU #{rt.currentSlotIndex + 1} • MỨC {currentTier} <SSIcon size={12} /> ({sb.tierTimeLimitSec[currentTier]}S)
              </div>
              <div className="pixel-glitch-sm font-display text-2xl font-extrabold uppercase md:text-4xl">
                {rt.soulburnArmed
                  ? '🔥 ĐÃ KHẮC ẤN SOULBURN — CHƠI LỚN ×2 ĐIỂM!'
                  : rt.soulburnUsed
                  ? 'SẴN SÀNG MỞ CÂU HỎI!'
                  : 'ĐỘI CÓ MUỐN BẬT 🔥 SOULBURN CHO CÂU NÀY KHÔNG?'}
              </div>
            </div>
          )}

          {/* QUESTION_OPEN / LOCKED / JUDGED */}
          {(rt.phase === 'QUESTION_OPEN' || rt.phase === 'LOCKED' || rt.phase === 'STEAL' || rt.phase === 'JUDGED') && q && (
            <div className="space-y-3">
              <div
                className={`border-2 bg-[#040710]/95 shadow-[0_4px_0_#040710] ${
                  showSoulburnActive ? 'border-[#00e5ff]' : TIER_STYLES[q.tier].border
                } ${compact ? 'p-4' : 'p-6 md:p-7'}`}
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#223863] pb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 font-pixel text-[10px] uppercase ${TIER_STYLES[q.tier].badgeBg}`}>
                      CÂU #{rt.currentSlotIndex + 1} • {q.tier} <SSIcon size={12} /> {rt.soulburnArmed ? '🔥 SOULBURN ×2' : ''}
                    </span>
                    <span className="border border-[#223863] bg-[#0a1224] px-2 py-0.5 font-pixel text-[9px] text-[#00e5ff]">
                      {q.id}
                    </span>
                    {q.category && (
                      <span className="border border-[#223863] bg-[#0a1224] px-2 py-0.5 text-[11px] font-bold uppercase text-slate-200">
                        {q.category}
                      </span>
                    )}
                  </div>
                  <span className="border border-[#223863] bg-[#0a1224] px-2.5 py-0.5 font-pixel text-[10px] text-[#ffd166]">
                    ⏱ {q.timeLimitSec}S
                  </span>
                </div>
                {q.mediaType && q.mediaType !== 'none' && q.mediaUrl && (
                  <div className="mb-3">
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
                      autoPlayOnOpen={!compact}
                      compact={compact}
                    />
                  </div>
                )}
                <p
                  className={`font-display font-extrabold leading-snug text-white ${
                    compact ? 'text-lg sm:text-xl' : 'text-2xl md:text-4xl'
                  }`}
                >
                  {q.prompt}
                </p>
                {rt.submittedText && (
                  <div className={`mt-4 inline-flex flex-wrap items-center gap-2 border-2 px-3.5 py-2 text-sm ${rt.answerConflict ? 'border-[#ff2e74] bg-[#2a0716] text-[#ff8fb4]' : 'border-[#00e5ff] bg-[#061c33] text-[#00e5ff]'}`}>
                    <span className="font-pixel text-[10px] uppercase">{rt.submittedBy}:</span>
                    <span className="font-display text-base font-extrabold text-white">"{rt.submittedText}"</span>
                    {rt.answerConflict && (
                      <span className="bg-[#ff2e74] px-2 py-0.5 font-pixel text-[9px] text-white">
                        ⚠️ 1 ĐÚNG 1 SAI (-25%)
                      </span>
                    )}
                  </div>
                )}
              </div>

              {rt.phase === 'STEAL' && (
                <div className="border-2 border-[#ffd166] bg-[#1a1306] p-4 text-center shadow-[0_4px_0_#040710]">
                  <div className="pixel-glitch-sm font-display text-xl font-extrabold uppercase text-[#ffd166] md:text-2xl">
                    🔔 CƯỚP ĐIỂM!
                  </div>
                  <div className="mt-1 text-sm font-bold text-slate-200">
                    <SkystoneText
                      text={
                        rt.stealBuzzPairId
                          ? `${state.pairs.find((p) => p.id === rt.stealBuzzPairId)?.name ?? '?'} (${rt.stealBuzzBy}) giành quyền cướp điểm — chờ MC chấm!`
                          : `Cướp điểm 5s — cướp đúng +${currentHalf} SS, cướp sai -${currentHalf} SS`
                      }
                      iconSize={13}
                    />
                  </div>
                </div>
              )}

              {rt.phase === 'JUDGED' && rt.slotResults[rt.currentSlotIndex]?.steal && (
                <div className="border-2 border-[#ffd166] bg-[#1a1306] p-3 text-center font-display text-base font-extrabold text-[#ffd166]">
                  <SkystoneText
                    text={`🔔 ${rt.slotResults[rt.currentSlotIndex]?.steal?.pairName} ${
                      rt.slotResults[rt.currentSlotIndex]?.steal?.verdict === 'CORRECT'
                        ? `CƯỚP THÀNH CÔNG +${rt.slotResults[rt.currentSlotIndex]?.steal?.stealerDelta} SS (${
                            (rt.slotResults[rt.currentSlotIndex]?.steal?.mainPenalty ?? 0) < 0
                              ? `đội chính ${rt.slotResults[rt.currentSlotIndex]?.steal?.mainPenalty} SS`
                              : 'đội chính giữ nguyên điểm trừ Soulburn'
                          })`
                        : `CƯỚP TRƯỢT ${rt.slotResults[rt.currentSlotIndex]?.steal?.stealerDelta} SS`
                    }`}
                    iconSize={15}
                  />
                </div>
              )}

              {/* Spotlight Answer Reveal Banner (whenever MC clicks MỞ ĐÁP ÁN — even before JUDGED!) */}
              <AnimatePresence>
                {rt.answerRevealed && q.answer && rt.phase !== 'JUDGED' && (
                  <motion.div
                    key={`reveal-${q.id}`}
                    initial={{ opacity: 0, scale: 0.92, y: 12 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                    className="relative overflow-hidden border-4 border-[#ffd166] bg-[#1a1306] p-4 text-center shadow-[0_6px_0_#040710,0_0_32px_rgba(255,209,102,0.5)]"
                  >
                    <div className="crt-scanlines absolute inset-0 opacity-20" />
                    <div className="relative z-10">
                      <div className="font-pixel text-[10px] uppercase tracking-[0.2em] text-[#00e5ff]">
                        👁️ ĐÁP ÁN CHÍNH THỨC — VÒNG 8
                      </div>
                      <div className="pixel-glitch-sm mt-1 font-display text-2xl font-extrabold uppercase text-[#ffd166] md:text-3xl">
                        {q.answer}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {rt.phase === 'JUDGED' && (() => {
                const slotRes = rt.slotResults[rt.currentSlotIndex];
                const isOk = slotRes?.verdict === 'CORRECT';
                const isSkip = slotRes?.verdict === 'SKIPPED';
                const isSbResult = Boolean(slotRes?.soulburn);
                return (
                  <motion.div
                    key={`judged-${rt.currentSlotIndex}-${slotRes?.verdict}-${rt.answerRevealed ? 'ans' : 'no'}`}
                    initial={{ opacity: 0, scale: 0.86, y: 14 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
                    className={`relative overflow-hidden border-4 p-5 text-center shadow-[0_6px_0_#040710] ${
                      isOk && isSbResult
                        ? 'border-[#00e5ff] bg-[#041d33] shadow-[0_6px_0_#040710,0_0_44px_rgba(0,229,255,0.65)]'
                        : isOk
                        ? 'border-[#10e58f] bg-[#07261b] shadow-[0_6px_0_#040710,0_0_36px_rgba(16,229,143,0.55)]'
                        : isSkip
                        ? 'border-[#ffd166] bg-[#1a1306]'
                        : 'animate-arena-shake border-[#ff2e74] bg-[#2a0817] shadow-[0_6px_0_#040710,0_0_36px_rgba(255,46,116,0.55)]'
                    }`}
                  >
                    <div className="crt-scanlines absolute inset-0 opacity-20" />
                    {/* Burst sparks on Correct / Soulburn */}
                    {isOk && (
                      <div className="pointer-events-none absolute inset-0 overflow-hidden">
                        {Array.from({ length: 16 }, (_, i) => (
                          <span
                            key={i}
                            style={{
                              left: `${5 + i * 6}%`,
                              top: 0,
                              backgroundColor: isSbResult ? (i % 2 === 0 ? '#00e5ff' : '#ffd166') : ['#10e58f', '#ffd166', '#00e5ff'][i % 3],
                              ['--drift-x' as string]: `${((i % 5) - 2) * 24}px`,
                              animationDelay: `${(i % 6) * 45}ms`,
                            }}
                            className="animate-confetti absolute h-2 w-2"
                          />
                        ))}
                      </div>
                    )}
                    <div className="relative z-10">
                      <div className="mb-1 font-pixel text-[10px] uppercase tracking-widest text-[#00e5ff]">
                        {isOk && isSbResult
                          ? '⚡ OVERDRIVE SOULBURN ×2 ⚡'
                          : isOk
                          ? '★ SERVER RESULT // VERIFIED ★'
                          : isSkip
                          ? '⏭ SERVER RESULT // SKIPPED'
                          : '✖ SERVER RESULT // FAILED'}
                      </div>
                      <div className="pixel-glitch-title font-display text-2xl font-extrabold uppercase md:text-4xl">
                        <SkystoneText
                          text={
                            isOk
                              ? `✅ CHÍNH XÁC! +${slotRes?.pointsDelta} SS`
                              : isSkip
                              ? '⏭️ ĐÃ BỎ QUA (0 SS)'
                              : `❌ CHƯA CHÍNH XÁC! (${slotRes?.pointsDelta} SS)`
                          }
                          iconSize={24}
                        />
                      </div>
                      {q.answer && (
                        <motion.div
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.15 }}
                          className="mt-3 inline-block border-2 border-[#ffd166] bg-[#040710] px-5 py-1.5 font-display text-lg font-extrabold text-[#ffd166] shadow-[0_3px_0_#040710] md:text-xl"
                        >
                          ĐÁP ÁN: {q.answer}
                        </motion.div>
                      )}
                    </div>
                  </motion.div>
                );
              })()}
            </div>
          )}

          {/* TURN_DONE */}
          {rt.phase === 'TURN_DONE' && rt.summaryText && (
            <div className="border-2 border-[#ffd166] bg-[#1a1306] p-6 text-center shadow-[0_4px_0_#040710]">
              <div className="font-pixel text-[10px] uppercase text-[#00e5ff]">🏁 HOÀN THÀNH LƯỢT VỀ ĐÍCH</div>
              <div className="mt-1.5 font-display text-2xl font-extrabold text-[#ffd166] md:text-3xl">
                <SkystoneText text={rt.summaryText} iconSize={20} />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Completed Turns Strip */}
      {rt.completedTurns.length > 0 && (
        <div className="arcade-panel shrink-0 p-2.5">
          <div className="krillion-divider mb-1.5">
            ĐÃ HOÀN THÀNH VỀ ĐÍCH ({rt.completedTurns.length} ĐỘI)
          </div>
          <div className="flex max-h-[60px] flex-wrap gap-1.5 overflow-y-auto">
            {rt.completedTurns.map((t) => (
              <div
                key={`${t.pairId}-${t.completedAt}`}
                className="flex items-center gap-2 border-2 border-[#223863] bg-[#040710] px-2.5 py-1.5 text-xs"
              >
                <span className="font-extrabold text-white">{t.pairName}</span>
                <span
                  className={
                    t.totalDelta >= 0 ? 'font-pixel text-[11px] text-[#10e58f]' : 'font-pixel text-[11px] text-[#ff2e74]'
                  }
                >
                  <span className="inline-flex items-center gap-0.5">
                    {t.totalDelta >= 0 ? `+${t.totalDelta}` : t.totalDelta} <SSIcon size={11} />
                  </span>
                </span>
                {t.usedSoulburn && (
                  <span
                    className={`px-1 py-0.5 font-pixel text-[9px] ${
                      t.soulburnHit ? 'bg-[#00e5ff] text-[#040710]' : 'bg-[#ff2e74] text-white'
                    }`}
                  >
                    {t.soulburnHit ? '🔥✓' : '🔥✗'}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
