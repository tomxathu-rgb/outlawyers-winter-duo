import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { ROUND_INFO, ROUND_NPC_HOST, type RoundType } from '../../../shared/types';
import { SkystoneText } from './E7Assets';

interface RoundRuleSpec {
  stageTag: string;
  accent: string;
  panelClass: string;
  goal: string;
  bullets: string[];
  events?: { name: string; desc: string }[];
  scoring: string[];
  tip: string;
}

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
const EASE_TECH: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const ROUND_RULES: Record<RoundType, RoundRuleSpec> = {
  LOBBY: {
    stageTag: 'SẢNH CHỜ',
    accent: '#00e5ff',
    panelClass: 'arcade-panel-cyan',
    goal: 'Ghép cặp 2 người trước khi khai mạc.',
    bullets: [
      'Di chuyển bằng Click/Chạm hoặc WASD.',
      'Tạo đội, vào đội thiếu 1 người, hoặc vào bể Summon.',
    ],
    scoring: ['Chưa tính điểm — kiểm tra kết nối & chat thử!'],
    tip: 'Bật loa SFX/BGM để nghe trọn hiệu ứng!',
  },
  QUIZ: {
    stageTag: 'VÒNG 1 / 8 // KHỞI ĐỘNG',
    accent: '#ff2e74',
    panelClass: 'arcade-panel-pink',
    goal: '20 câu trắc nghiệm Epic Seven — chạy vào ô A/B/C/D.',
    bullets: [
      '10–15s mỗi câu, tự động công bố đáp án khi hết giờ.',
      'Bấm nút A/B/C/D hoặc chạy nhân vật vào ô.',
      'Thống nhất đáp án: 1 đúng 1 sai chỉ nhận 50% điểm câu!',
    ],
    scoring: [
      'Đúng (cả 2 đúng hoặc 1 đúng): +40 đến +60 SS.',
      'Lệch (1 đúng 1 sai): chỉ nhận 50% điểm câu.',
      'Cả 2 sai: 0 SS.',
    ],
    tip: 'Thống nhất nhanh để tránh bị trừ điểm lệch!',
  },
  OBSTACLE: {
    stageTag: 'VÒNG 2 / 8 // CHƯỚNG NGẠI VẬT',
    accent: '#00e5ff',
    panelClass: 'arcade-panel-cyan',
    goal: 'Giải 4 hàng ngang lật ảnh & tìm Từ Khóa trung tâm.',
    bullets: [
      '20s/hàng. Slot A & B có gợi ý riêng — nhập CÙNG đáp án để chốt!',
      'Hết giờ tự lật hàng & mở mảnh ảnh gợi ý.',
      'Bấm chuông giải Từ Khóa bất cứ lúc nào (2/2 xác nhận).',
    ],
    scoring: [
      'Đúng hàng ngang: +80 SS (+30 SS nhanh nhất).',
      'Đúng CNV: +150 đến +300 SS (càng sớm càng cao).',
      'Bấm chuông sai: khóa quyền chuông bộ này.',
    ],
    tip: 'Đọc kỹ gợi ý riêng ở Slot A & B rồi thống nhất chữ!',
  },
  TERRITORY: {
    stageTag: 'VÒNG 3 / 8 // CHIẾM LÃNH THỔ',
    accent: '#10e58f',
    panelClass: 'arcade-panel',
    goal: '2 phe Covenant vs Moonlight — trả lời liên tục mở rộng bản đồ!',
    bullets: [
      'Đúng 1 câu = tô 1 ô lân cận (giáp địch thì TÔ ĐÈ CƯỚP THẲNG).',
      'Sai bị choáng cá nhân 1.5s.',
    ],
    scoring: [
      'Mỗi ô chiếm: +25 SS • 20s cuối FRENZY: +1 ô bonus/câu.',
      'Phe thắng khi hết giờ: +250 SS/đội.',
    ],
    tip: 'Đẩy sát đất địch rồi trả lời liên tục để cướp thẳng!',
  },
  VIDEO_RUSH: {
    stageTag: 'VÒNG 4 / 8 // TĂNG TỐC',
    accent: '#ffd166',
    panelClass: 'arcade-panel-gold',
    goal: 'Nhìn ảnh/video rõ dần & gõ đáp án nhanh nhất!',
    bullets: [
      'Hình/video rõ dần theo đồng hồ.',
      'Cả 2 nhập khớp đáp án để chốt mốc thời gian.',
    ],
    scoring: [
      'Top 1: +300 SS • Top 2: +220 SS • Top 3: +150 SS • Top 4+: +80 SS.',
    ],
    tip: 'Bấm "CHỌN THEO ĐỒNG ĐỘI" để chốt siêu nhanh!',
  },
  BOMB_PASS: {
    stageTag: 'VÒNG 5 / 8 // BOM QUÀ NỔ (5 ĐỢT)',
    accent: '#ff2e74',
    panelClass: 'arcade-panel-pink',
    goal: 'Sống sót 5 đợt bom (Đợt 2–5 có sự kiện bất ngờ)!',
    bullets: [
      'Ôm bom: cả 2 giải đúng câu riêng (2/2) → có 3s chọn đội ném bom.',
      'CHỐNG ÔM BOM: Cầm quá 10s (8s ở Ngòi Siêu Tốc) = NỔ NGAY!',
      'Trả lời sai bị choáng cá nhân 1.5s.',
    ],
    events: [
      { name: '💣 ĐỢT 1 • TIÊU CHUẨN', desc: '5 bom, giới hạn cầm 10s.' },
      { name: '⚡ BÃO BOM (TỐI ĐA 10 BOM)', desc: 'Tới 10 bom cùng lúc, sống sót ×1.25!' },
      { name: '🔥 CHUYỀN ×2 ĐIỂM', desc: 'Mỗi pha chuyền nhận ×2 (+300 SS)!' },
      { name: '⏱️ NGÒI SIÊU TỐC (22S)', desc: 'Cầm tối đa 8s — chuyền & phạt nổ ×1.5!' },
      { name: '🎁 HOÀNG KIM', desc: 'Bom hóa Quà Vàng (+400 SS) hoặc biến ngược lại!' },
    ],
    scoring: [
      'Chuyền bom: +150 SS • Sống sót: +250 SS • Quà Vàng: +400 SS.',
      'Nổ bom (hết giờ hoặc quá 10s/8s): -350 SS & mất thưởng sống sót.',
    ],
    tip: 'Đừng ôm bom chờ giây cuối — giải nhanh rồi ném liền!',
  },
  GREED_FEAST: {
    stageTag: 'VÒNG 6 / 8 // BÀN TIỆC THAM LAM',
    accent: '#ffd166',
    panelClass: 'arcade-panel-gold',
    goal: '4 hiệp đấu trí: chọn ĂN CHẮC, ĂN THAM hay PHÁ ĐÁM?',
    bullets: [
      '75s Thương Lượng + 15s Chốt Thẻ bí mật.',
      'Cả 2 chọn CÙNG thẻ mới chốt (lệch/chưa chọn = ĂN CHẮC).',
    ],
    scoring: [
      '🛡️ ĂN CHẮC: +150 SS (Hiệp cuối +200 SS) chắc ăn.',
      '🍗 ĂN THAM: Chia Nồi Quà nếu KHÔNG nổ; nổ = 0 SS.',
      '😈 PHÁ ĐÁM: +350 SS (Hiệp cuối +500 SS) nếu NỔ; không nổ = 0 SS.',
    ],
    tip: 'Tung hỏa mù lúc thương lượng — đừng tin lời hứa!',
  },
  GLASS_BRIDGE: {
    stageTag: 'VÒNG 7 / 8 // VÒNG TRÒN SINH TỒN',
    accent: '#00e5ff',
    panelClass: 'arcade-panel-cyan',
    goal: 'Gõ tên tướng theo chủ đề xoay vòng — loại trực tiếp 1 mạng!',
    bullets: [
      'Các đội xếp vòng tròn cố định, chủ đề chỉ lộ diện khi bắt đầu vòng.',
      'Tới lượt đội nào, gõ tên tướng đúng chủ đề rồi nhấn Enter trong 12 giây.',
      'Gõ sai hoặc trùng tên đã gọi vẫn được gõ tiếp trong thời gian còn lại.',
      'Hết 12 giây chưa gõ đúng = bị loại khỏi chủ đề hiện tại!',
    ],
    scoring: [
      'Top 1 sống sót: +300 SS • Top 2: +150 SS • Top 3: +75 SS.',
    ],
    tip: 'Nhớ kỹ tên các tướng đội trước đã gọi để tránh bị trùng!',
  },
  SOULBURN_FINALE: {
    stageTag: 'VÒNG 8 / 8 // VỀ ĐÍCH SOULBURN',
    accent: '#22d3ee',
    panelClass: 'arcade-panel-cyan',
    goal: 'Chọn gói 3 câu (200/400/600 SS) & bật SOULBURN ×2 quyết định!',
    bullets: [
      'Chốt gói & bật Soulburn cần 2/2 đồng thuận.',
      'Chỉ cần 1 người đúng là ăn điểm; 1 đúng 1 sai bị phạt -25%!',
      'Đội chính sai → các đội khác có 5s bấm chuông CƯỚP ĐIỂM.',
    ],
    scoring: [
      'Đúng thường: +200/400/600 SS • Sai thường: 0 SS.',
      '🔥 SOULBURN: Đúng +200% • Sai -50% điểm gói!',
      '🔔 CƯỚP ĐIỂM: Đúng +50% • Sai -50% điểm gói!',
    ],
    tip: 'Thống nhất 1 đáp án để tránh bị phạt 1 đúng 1 sai!',
  },
  SPLIT_STEAL: {
    stageTag: 'CHUNG KẾT // CHIA HAY CƯỚP',
    accent: '#ff2e74',
    panelClass: 'arcade-panel-gold',
    goal: 'Cặp #1 đấu 1v1: SPLIT (50/50) hay STEAL (100%)?',
    bullets: [
      '60s tranh luận trực diện trong khi khán giả cổ vũ trực tiếp.',
      'Khóa bí mật SPLIT hoặc STEAL rồi MC mở hộp!',
    ],
    scoring: [
      'Cả 2 SPLIT: Chia đôi 50/50.',
      '1 SPLIT – 1 STEAL: Người STEAL ăn 100%!',
      'Cả 2 STEAL: Mất trắng → GIVEAWAY cả server!',
    ],
    tip: 'Thử thách niềm tin cuối cùng!',
  },
  FINISHED: {
    stageTag: 'TRAO GIẢI // HALL OF FAME',
    accent: '#ffd166',
    panelClass: 'arcade-panel-gold',
    goal: 'Vinh danh Top 3 & Danh Hiệu Đặc Biệt!',
    bullets: [
      'Tổng kết điểm số & trao các giải phụ.',
      'Gửi BXH trực tiếp về Discord.',
    ],
    scoring: ["Chúc mừng các Heir của Outlawyer's Winter Duo!"],
    tip: 'Chụp ảnh kỷ niệm bục trao giải nhé!',
  },
};

export function RoundRulesModal({
  open,
  round,
  onClose,
}: {
  open: boolean;
  round: RoundType;
  onClose: () => void;
}) {
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const info = ROUND_INFO[round];
  const rule = ROUND_RULES[round];
  const npc = ROUND_NPC_HOST[round];

  // Stagger choreography: crisp cyber-HUD sequential scan-lock wave
  const bulletBaseDelay = 0.22;
  const bulletStep = 0.085;
  const eventsBaseDelay = bulletBaseDelay + rule.bullets.length * bulletStep + 0.07;
  const eventStep = 0.07;
  const scoringBaseDelay =
    rule.events && rule.events.length > 0
      ? eventsBaseDelay + rule.events.length * eventStep + 0.07
      : bulletBaseDelay + rule.bullets.length * bulletStep + 0.07;
  const scoringStep = 0.075;
  const footerDelay = scoringBaseDelay + rule.scoring.length * scoringStep + 0.06;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key={`rules-backdrop-${round}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
          className="fixed inset-0 z-[96] flex items-center justify-center bg-black/88 p-3 sm:p-6"
          onClick={onClose}
        >
          <motion.div
            key={`rules-panel-${round}`}
            initial={
              reduceMotion
                ? { opacity: 0 }
                : { opacity: 0, clipPath: 'inset(0% 0% 100% 0%)', y: -8 }
            }
            animate={
              reduceMotion
                ? { opacity: 1 }
                : { opacity: 1, clipPath: 'inset(0% 0% 0% 0%)', y: 0 }
            }
            exit={
              reduceMotion
                ? { opacity: 0 }
                : { opacity: 0, clipPath: 'inset(0% 0% 100% 0%)', y: -6 }
            }
            transition={{ duration: 0.34, ease: EASE_TECH }}
            onClick={(e) => e.stopPropagation()}
            style={{
              borderColor: rule.accent,
              ['--tech-beam' as string]: rule.accent,
              ['--tech-glow' as string]: `${rule.accent}55`,
            }}
            className={`${rule.panelClass} relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto p-4 sm:p-6 shadow-[0_8px_0_#040710,0_0_44px_rgba(0,229,255,0.3)]`}
          >
            <div className="crt-scanlines pointer-events-none absolute inset-0 opacity-15" />
            {!reduceMotion && <div className="tech-hud-scanline" />}

            {/* Crisp Tech-HUD Corner Brackets */}
            <div className="pointer-events-none absolute left-1.5 top-1.5 z-20 h-3.5 w-3.5 border-l-2 border-t-2" style={{ borderColor: rule.accent }} />
            <div className="pointer-events-none absolute right-1.5 top-1.5 z-20 h-3.5 w-3.5 border-r-2 border-t-2" style={{ borderColor: rule.accent }} />
            <div className="pointer-events-none absolute bottom-1.5 left-1.5 z-20 h-3.5 w-3.5 border-b-2 border-l-2" style={{ borderColor: rule.accent }} />
            <div className="pointer-events-none absolute bottom-1.5 right-1.5 z-20 h-3.5 w-3.5 border-b-2 border-r-2" style={{ borderColor: rule.accent }} />

            <div className="relative z-10 space-y-4">
              {/* Header with Prominent Close Button */}
              <motion.div
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -12, clipPath: 'inset(0 100% 0 0)' }}
                animate={{ opacity: 1, x: 0, clipPath: 'inset(0 0% 0 0)' }}
                transition={{ duration: 0.28, delay: 0.05, ease: EASE_TECH }}
                className="flex items-start justify-between gap-3 border-b-2 border-[#223863] pb-3"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={`/e7/npcs/${npc.npc}.png`}
                    alt={npc.name}
                    className="h-12 w-12 shrink-0 border-2 bg-[#040710] object-cover"
                    style={{ borderColor: rule.accent }}
                  />
                  <div>
                    <div className="font-pixel text-[9px] uppercase tracking-widest" style={{ color: rule.accent }}>
                      📖 LUẬT CHƠI // {rule.stageTag}
                    </div>
                    <h2 className="pixel-glitch-sm mt-0.5 font-display text-xl font-extrabold uppercase text-white sm:text-2xl">
                      {info.title}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="kahoot-btn kahoot-red flex shrink-0 items-center gap-1 px-3 py-1.5 text-[11px] uppercase"
                  aria-label="Đóng luật chơi"
                >
                  <X className="h-4 w-4" /> ĐÓNG
                </button>
              </motion.div>

              {/* Goal Card */}
              <motion.div
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -14, clipPath: 'inset(0 100% 0 0)' }}
                animate={{ opacity: 1, x: 0, clipPath: 'inset(0 0% 0 0)' }}
                transition={{ duration: 0.3, delay: 0.13, ease: EASE_TECH }}
                style={{
                  ['--reveal-delay' as string]: '130ms',
                  ['--tech-glow' as string]: 'rgba(255, 209, 102, 0.45)',
                }}
                className="arcade-card-hover tech-tile-reveal border-2 border-[#ffd166]/70 bg-[#1a1306]/90 px-3.5 py-2.5"
              >
                <div className="font-pixel text-[9px] uppercase text-[#ffd166]">🎯 MỤC TIÊU VÒNG NÀY</div>
                <p className="mt-1 text-sm font-bold text-white">
                  <SkystoneText text={rule.goal} iconSize={14} />
                </p>
              </motion.div>

              {/* How to play — each rule box scans in one by one */}
              <div className="space-y-1.5">
                <motion.div
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, clipPath: 'inset(0 100% 0 0)' }}
                  animate={{ opacity: 1, clipPath: 'inset(0 0% 0 0)' }}
                  transition={{ duration: 0.24, delay: 0.18, ease: EASE_TECH }}
                  className="krillion-divider"
                >
                  CÁCH CHƠI
                </motion.div>
                <ul className="space-y-1.5 text-xs font-medium text-slate-200 sm:text-sm">
                  {rule.bullets.map((b, i) => {
                    const d = bulletBaseDelay + i * bulletStep;
                    return (
                      <motion.li
                        key={i}
                        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -12, clipPath: 'inset(0 100% 0 0)' }}
                        animate={{ opacity: 1, x: 0, clipPath: 'inset(0 0% 0 0)' }}
                        transition={{
                          duration: 0.28,
                          delay: reduceMotion ? 0 : d,
                          ease: EASE_TECH,
                        }}
                        style={{
                          ['--reveal-delay' as string]: `${Math.round(d * 1000)}ms`,
                          ['--tech-glow' as string]: `${rule.accent}52`,
                        }}
                        className="arcade-rule-card tech-tile-reveal flex items-start gap-2 border border-[#223863] bg-[#040710]/90 px-3 py-2"
                      >
                        <span className="mt-0.5 shrink-0 font-pixel text-[10px]" style={{ color: rule.accent }}>
                          0{i + 1}
                        </span>
                        <span>
                          <SkystoneText text={b} iconSize={14} />
                        </span>
                      </motion.li>
                    );
                  })}
                </ul>
              </div>

              {/* Round-specific Event Explanations — each event card scans in one by one */}
              {rule.events && rule.events.length > 0 && (
                <div className="space-y-1.5">
                  <motion.div
                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, clipPath: 'inset(0 100% 0 0)' }}
                    animate={{ opacity: 1, clipPath: 'inset(0 0% 0 0)' }}
                    transition={{ duration: 0.24, delay: reduceMotion ? 0 : eventsBaseDelay - 0.04, ease: EASE_TECH }}
                    className="krillion-divider"
                  >
                    CHI TIẾT CÁC SỰ KIỆN TRONG VÒNG
                  </motion.div>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {rule.events.map((ev, i) => {
                      const d = eventsBaseDelay + i * eventStep;
                      return (
                        <motion.div
                          key={i}
                          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -10, clipPath: 'inset(0 100% 0 0)' }}
                          animate={{ opacity: 1, x: 0, clipPath: 'inset(0 0% 0 0)' }}
                          transition={{
                            duration: 0.28,
                            delay: reduceMotion ? 0 : d,
                            ease: EASE_TECH,
                          }}
                          style={{
                            ['--reveal-delay' as string]: `${Math.round(d * 1000)}ms`,
                            ['--tech-glow' as string]: 'rgba(255, 209, 102, 0.4)',
                          }}
                          className="arcade-rule-card tech-tile-reveal border-2 border-[#223863] bg-[#040710]/95 p-2.5"
                        >
                          <div className="font-pixel text-[9px] uppercase text-[#ffd166]">{ev.name}</div>
                          <div className="mt-1 text-xs font-medium leading-snug text-slate-200">
                            <SkystoneText text={ev.desc} iconSize={13} />
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Scoring — each scoring card scans in one by one */}
              <div className="space-y-1.5">
                <motion.div
                  initial={reduceMotion ? { opacity: 0 } : { opacity: 0, clipPath: 'inset(0 100% 0 0)' }}
                  animate={{ opacity: 1, clipPath: 'inset(0 0% 0 0)' }}
                  transition={{ duration: 0.24, delay: reduceMotion ? 0 : scoringBaseDelay - 0.04, ease: EASE_TECH }}
                  className="krillion-divider"
                >
                  CÁCH TÍNH ĐIỂM
                </motion.div>
                <div className="space-y-1.5">
                  {rule.scoring.map((s, i) => {
                    const d = scoringBaseDelay + i * scoringStep;
                    return (
                      <motion.div
                        key={i}
                        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -12, clipPath: 'inset(0 100% 0 0)' }}
                        animate={{ opacity: 1, x: 0, clipPath: 'inset(0 0% 0 0)' }}
                        transition={{
                          duration: 0.28,
                          delay: reduceMotion ? 0 : d,
                          ease: EASE_TECH,
                        }}
                        style={{
                          ['--reveal-delay' as string]: `${Math.round(d * 1000)}ms`,
                          ['--tech-glow' as string]: 'rgba(16, 229, 143, 0.45)',
                        }}
                        className="arcade-rule-card tech-tile-reveal border-l-4 border-[#10e58f] bg-[#061c15]/90 px-3 py-2 text-xs font-bold text-slate-100 sm:text-sm"
                      >
                        <SkystoneText text={s} iconSize={14} />
                      </motion.div>
                    );
                  })}
                </div>
              </div>

              {/* Pro Tip + Bottom Close Button */}
              <motion.div
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -8, clipPath: 'inset(0 100% 0 0)' }}
                animate={{ opacity: 1, x: 0, clipPath: 'inset(0 0% 0 0)' }}
                transition={{
                  duration: 0.26,
                  delay: reduceMotion ? 0 : footerDelay,
                  ease: EASE_TECH,
                }}
                className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-[#223863] pt-3"
              >
                <div className="text-xs font-bold text-[#00e5ff]">
                  💡 <span className="text-white">{npc.name}:</span> &ldquo;{rule.tip}&rdquo;
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="kahoot-btn kahoot-green flex items-center gap-1.5 px-5 py-2.5 text-xs uppercase"
                >
                  <X className="h-3.5 w-3.5" /> ĐÓNG LUẬT CHƠI — VÀO GAME!
                </button>
              </motion.div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
