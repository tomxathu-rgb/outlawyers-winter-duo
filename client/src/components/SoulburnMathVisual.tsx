import React from 'react';

interface SoulburnMathVisualProps {
  questionId: string;
  mediaUrl?: string;
  compact?: boolean;
}

/**
 * Animated retro pixel-arcade tactical diagrams for Round 8 (Vòng 8) math & mechanics questions.
 * Strict Krillion.io style: 0px sharp corners, solid dark navy panels, cyan/magenta/gold/green accents.
 * Never reveals the numeric answer — always renders symbolic inputs + animated flow -> `?`.
 */
export function SoulburnMathVisual({ questionId, mediaUrl, compact = false }: SoulburnMathVisualProps) {
  const key = (mediaUrl || questionId).toLowerCase();
  const hClass = compact ? 'h-32' : 'h-44 md:h-52';

  const renderScene = () => {
    // 1. Q200_21: Base 108 + Speed Set (+25% Base) + 45 Gear + Decrease Speed (-30%) -> ?
    if (key.includes('q200_21') || key.includes('speed_debuff')) {
      return (
        <svg viewBox="0 0 640 180" className="h-full w-full" aria-label="Speed Set and Decrease Speed diagram">
          <defs>
            <linearGradient id="spdFlow" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#00e5ff" />
              <stop offset="100%" stopColor="#ff2e74" />
            </linearGradient>
          </defs>
          {/* Grid lines */}
          <path d="M0 45 H640 M0 90 H640 M0 135 H640" stroke="#162747" strokeWidth="1" strokeDasharray="4 4" />
          {/* Node 1: Base Speed + Speed Set */}
          <rect x="20" y="34" width="142" height="112" fill="#0a1224" stroke="#00e5ff" strokeWidth="2" />
          <rect x="20" y="34" width="142" height="22" fill="#00e5ff" />
          <text x="91" y="49" textAnchor="middle" fill="#040710" fontSize="11" fontWeight="900">BASE + SET</text>
          <text x="91" y="84" textAnchor="middle" fill="#ffffff" fontSize="22" fontWeight="900">108 SPD</text>
          <text x="91" y="108" textAnchor="middle" fill="#10e58f" fontSize="12" fontWeight="800">+25% BASE SET</text>
          <text x="91" y="128" textAnchor="middle" fill="#ffd166" fontSize="12" fontWeight="800">+45 GEAR</text>

          {/* Animated flow arrow 1 */}
          <line x1="168" y1="90" x2="226" y2="90" stroke="#00e5ff" strokeWidth="3" strokeDasharray="8 6">
            <animate attributeName="stroke-dashoffset" from="28" to="0" dur="0.9s" repeatCount="indefinite" />
          </line>
          <polygon points="226,83 240,90 226,97" fill="#00e5ff" />

          {/* Node 2: Decrease Speed Debuff */}
          <rect x="246" y="42" width="166" height="96" fill="#240917" stroke="#ff2e74" strokeWidth="2">
            <animate attributeName="stroke-opacity" values="1;0.45;1" dur="1.2s" repeatCount="indefinite" />
          </rect>
          <rect x="246" y="42" width="166" height="22" fill="#ff2e74" />
          <text x="329" y="57" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="900">DEBUFF TRONG TRẬN</text>
          {/* Downward animated chevrons */}
          <g fill="none" stroke="#ff2e74" strokeWidth="2.5">
            <polyline points="274,80 284,90 294,80">
              <animateTransform attributeName="transform" type="translate" values="0,-4;0,6;0,-4" dur="1s" repeatCount="indefinite" />
            </polyline>
            <polyline points="274,92 284,102 294,92">
              <animateTransform attributeName="transform" type="translate" values="0,-4;0,6;0,-4" dur="1s" repeatCount="indefinite" />
            </polyline>
          </g>
          <text x="348" y="96" textAnchor="middle" fill="#ffffff" fontSize="18" fontWeight="900">-30% SPD</text>
          <text x="348" y="118" textAnchor="middle" fill="#fda4af" fontSize="11" fontWeight="700">DECREASE SPEED</text>

          {/* Animated flow arrow 2 */}
          <line x1="418" y1="90" x2="476" y2="90" stroke="url(#spdFlow)" strokeWidth="3" strokeDasharray="8 6">
            <animate attributeName="stroke-dashoffset" from="28" to="0" dur="0.9s" repeatCount="indefinite" />
          </line>
          <polygon points="476,83 490,90 476,97" fill="#ffd166" />

          {/* Node 3: Result */}
          <rect x="496" y="42" width="124" height="96" fill="#1a1306" stroke="#ffd166" strokeWidth="2" />
          <rect x="496" y="42" width="124" height="22" fill="#ffd166" />
          <text x="558" y="57" textAnchor="middle" fill="#040710" fontSize="11" fontWeight="900">HIỆU DỤNG</text>
          <text x="558" y="106" textAnchor="middle" fill="#ffd166" fontSize="34" fontWeight="900">
            ?
            <animate attributeName="opacity" values="1;0.5;1" dur="1.1s" repeatCount="indefinite" />
          </text>
          <text x="558" y="126" textAnchor="middle" fill="#cbd5e1" fontSize="11" fontWeight="800">SPEED</text>
        </svg>
      );
    }

    // 2. Q200_22: CR Race — Hero A (210 SPD, start 15% CR) vs Hero B (300 SPD, start 0% CR)
    if (key.includes('q200_22') || key.includes('cr_race')) {
      return (
        <svg viewBox="0 0 640 180" className="h-full w-full" aria-label="Combat Readiness race diagram">
          <path d="M120 26 V158 M240 26 V158 M360 26 V158 M480 26 V158 M580 26 V158" stroke="#162747" strokeWidth="1" strokeDasharray="3 3" />
          <text x="120" y="20" textAnchor="middle" fill="#64748b" fontSize="10" fontWeight="800">0%</text>
          <text x="350" y="20" textAnchor="middle" fill="#64748b" fontSize="10" fontWeight="800">50%</text>
          <text x="580" y="20" textAnchor="middle" fill="#ffd166" fontSize="11" fontWeight="900">100% CR</text>
          <line x1="580" y1="26" x2="580" y2="158" stroke="#ffd166" strokeWidth="2" />

          {/* Track A */}
          <rect x="20" y="42" width="90" height="40" fill="#061c33" stroke="#00e5ff" strokeWidth="2" />
          <text x="65" y="59" textAnchor="middle" fill="#00e5ff" fontSize="11" fontWeight="900">HERO A</text>
          <text x="65" y="75" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="800">210 SPD</text>
          <rect x="120" y="48" width="460" height="28" fill="#0a1224" stroke="#223863" strokeWidth="2" />
          {/* Head start 15% */}
          <rect x="120" y="48" width="69" height="28" fill="#00e5ff" opacity="0.35" />
          <text x="154" y="66" textAnchor="middle" fill="#00e5ff" fontSize="10" fontWeight="900">+15%</text>
          {/* Animated runner A */}
          <rect x="189" y="51" width="24" height="22" fill="#00e5ff">
            <animate attributeName="x" values="189;492;492;189" keyTimes="0;0.72;0.9;1" dur="3.2s" repeatCount="indefinite" />
          </rect>
          <text x="520" y="67" textAnchor="middle" fill="#ffd166" fontSize="16" fontWeight="900">? %</text>

          {/* Track B */}
          <rect x="20" y="106" width="90" height="40" fill="#240917" stroke="#ff2e74" strokeWidth="2" />
          <text x="65" y="123" textAnchor="middle" fill="#ff2e74" fontSize="11" fontWeight="900">HERO B</text>
          <text x="65" y="139" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="800">300 SPD</text>
          <rect x="120" y="112" width="460" height="28" fill="#0a1224" stroke="#223863" strokeWidth="2" />
          {/* Animated runner B */}
          <rect x="120" y="115" width="24" height="22" fill="#ff2e74">
            <animate attributeName="x" values="120;556;556;120" keyTimes="0;0.72;0.9;1" dur="3.2s" repeatCount="indefinite" />
          </rect>
          <text x="556" y="168" textAnchor="middle" fill="#10e58f" fontSize="11" fontWeight="900">B CHẠM ĐÍCH</text>
        </svg>
      );
    }

    // 3. Q200_23: Attack 3000 + ATK UP (+50%) + VIGOR (+30%) + ATK DOWN (-50%)
    if (key.includes('q200_23') || key.includes('atk_stack')) {
      return (
        <svg viewBox="0 0 640 180" className="h-full w-full" aria-label="Attack buffs and debuff stacking">
          <rect x="22" y="42" width="134" height="96" fill="#0a1224" stroke="#00e5ff" strokeWidth="2" />
          <rect x="22" y="42" width="134" height="22" fill="#00e5ff" />
          <text x="89" y="57" textAnchor="middle" fill="#040710" fontSize="11" fontWeight="900">BASE ATK</text>
          <text x="89" y="106" textAnchor="middle" fill="#ffffff" fontSize="24" fontWeight="900">3,000</text>

          {/* 3 animated modifier badges */}
          <g>
            <rect x="184" y="22" width="246" height="36" fill="#061c15" stroke="#10e58f" strokeWidth="2">
              <animate attributeName="x" values="184;190;184" dur="1.6s" repeatCount="indefinite" />
            </rect>
            <text x="307" y="45" textAnchor="middle" fill="#10e58f" fontSize="14" fontWeight="900">▲ INCREASE ATK (+50%)</text>
          </g>
          <g>
            <rect x="184" y="72" width="246" height="36" fill="#1a1306" stroke="#ffd166" strokeWidth="2">
              <animate attributeName="x" values="190;184;190" dur="1.6s" repeatCount="indefinite" />
            </rect>
            <text x="307" y="95" textAnchor="middle" fill="#ffd166" fontSize="14" fontWeight="900">★ VIGOR (+30%)</text>
          </g>
          <g>
            <rect x="184" y="122" width="246" height="36" fill="#240917" stroke="#ff2e74" strokeWidth="2">
              <animate attributeName="x" values="184;190;184" dur="1.6s" repeatCount="indefinite" />
            </rect>
            <text x="307" y="145" textAnchor="middle" fill="#ff2e74" fontSize="14" fontWeight="900">▼ DECREASE ATK (-50%)</text>
          </g>

          <line x1="438" y1="90" x2="482" y2="90" stroke="#ffd166" strokeWidth="3" strokeDasharray="6 5">
            <animate attributeName="stroke-dashoffset" from="22" to="0" dur="0.8s" repeatCount="indefinite" />
          </line>
          <polygon points="482,83 496,90 482,97" fill="#ffd166" />

          <rect x="502" y="42" width="118" height="96" fill="#1a1306" stroke="#ffd166" strokeWidth="2" />
          <rect x="502" y="42" width="118" height="22" fill="#ffd166" />
          <text x="561" y="57" textAnchor="middle" fill="#040710" fontSize="11" fontWeight="900">ATK THỰC</text>
          <text x="561" y="108" textAnchor="middle" fill="#ffd166" fontSize="34" fontWeight="900">
            ?
            <animate attributeName="opacity" values="1;0.45;1" dur="1.1s" repeatCount="indefinite" />
          </text>
        </svg>
      );
    }

    // 4. Q200_24: 180% EFF vs 150% ER + 15% Absolute Resistance Wall
    if (key.includes('q200_24') || key.includes('eff_er_15')) {
      return (
        <svg viewBox="0 0 640 180" className="h-full w-full" aria-label="Effectiveness vs Effect Resistance 15% cap">
          <rect x="20" y="38" width="150" height="104" fill="#061c33" stroke="#00e5ff" strokeWidth="2" />
          <rect x="20" y="38" width="150" height="22" fill="#00e5ff" />
          <text x="95" y="53" textAnchor="middle" fill="#040710" fontSize="11" fontWeight="900">NGƯỜI TẤN CÔNG</text>
          <text x="95" y="92" textAnchor="middle" fill="#ffffff" fontSize="22" fontWeight="900">180% EFF</text>
          <text x="95" y="118" textAnchor="middle" fill="#00e5ff" fontSize="11" fontWeight="800">100% PROC SKILL</text>

          {/* Animated debuff projectiles hitting wall */}
          <line x1="176" y1="90" x2="294" y2="90" stroke="#ff2e74" strokeWidth="4" strokeDasharray="10 6">
            <animate attributeName="stroke-dashoffset" from="32" to="0" dur="0.7s" repeatCount="indefinite" />
          </line>

          {/* Pulsing Shield Wall: E7 Rule */}
          <rect x="300" y="24" width="144" height="132" fill="#240917" stroke="#ff2e74" strokeWidth="2.5">
            <animate attributeName="stroke-width" values="2;4;2" dur="1.4s" repeatCount="indefinite" />
          </rect>
          <rect x="300" y="24" width="144" height="22" fill="#ff2e74" />
          <text x="372" y="39" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="900">MỤC TIÊU + LUẬT E7</text>
          <text x="372" y="84" textAnchor="middle" fill="#ffffff" fontSize="22" fontWeight="900">150% ER</text>
          <rect x="314" y="100" width="116" height="42" fill="#040710" stroke="#ffd166" strokeWidth="1.5" strokeDasharray="4 3" />
          <text x="372" y="118" textAnchor="middle" fill="#ffd166" fontSize="10" fontWeight="900">LUẬT KHÁNG E7</text>
          <text x="372" y="134" textAnchor="middle" fill="#fda4af" fontSize="10" fontWeight="800">KHÔNG IGNORE ER</text>

          <line x1="450" y1="90" x2="494" y2="90" stroke="#ffd166" strokeWidth="3" strokeDasharray="6 5">
            <animate attributeName="stroke-dashoffset" from="22" to="0" dur="0.8s" repeatCount="indefinite" />
          </line>
          <polygon points="494,83 508,90 494,97" fill="#ffd166" />

          <rect x="514" y="38" width="106" height="104" fill="#1a1306" stroke="#ffd166" strokeWidth="2" />
          <rect x="514" y="38" width="106" height="22" fill="#ffd166" />
          <text x="567" y="53" textAnchor="middle" fill="#040710" fontSize="10" fontWeight="900">TỐI ĐA %</text>
          <text x="567" y="108" textAnchor="middle" fill="#ffd166" fontSize="32" fontWeight="900">?%</text>
        </svg>
      );
    }

    // 5. Q400_34: 1800 DEF -> 50% PEN -> 1 / (1 + DEF/300) -> ?% DMG
    if (key.includes('q400_34') || key.includes('def_pen_formula')) {
      return (
        <svg viewBox="0 0 640 180" className="h-full w-full" aria-label="Defense Penetration mitigation formula">
          <rect x="20" y="38" width="144" height="104" fill="#0a1224" stroke="#00e5ff" strokeWidth="2" />
          <rect x="20" y="38" width="144" height="22" fill="#00e5ff" />
          <text x="92" y="53" textAnchor="middle" fill="#040710" fontSize="11" fontWeight="900">GIÁP MỤC TIÊU</text>
          <text x="92" y="96" textAnchor="middle" fill="#ffffff" fontSize="22" fontWeight="900">1,800 DEF</text>
          <text x="92" y="122" textAnchor="middle" fill="#ff2e74" fontSize="12" fontWeight="900">⚡ XUYÊN 50%</text>

          {/* Animated piercing laser */}
          <line x1="170" y1="90" x2="236" y2="90" stroke="#ff2e74" strokeWidth="4" strokeDasharray="10 6">
            <animate attributeName="stroke-dashoffset" from="32" to="0" dur="0.65s" repeatCount="indefinite" />
          </line>
          <polygon points="236,82 252,90 236,98" fill="#ff2e74" />

          {/* Formula core */}
          <rect x="258" y="34" width="192" height="112" fill="#06182c" stroke="#10e58f" strokeWidth="2" />
          <rect x="258" y="34" width="192" height="22" fill="#10e58f" />
          <text x="354" y="49" textAnchor="middle" fill="#040710" fontSize="10" fontWeight="900">CÔNG THỨC GIẢM DMG E7</text>
          <text x="354" y="90" textAnchor="middle" fill="#ffffff" fontSize="18" fontWeight="900">1 / (1 + DEF / 300)</text>
          <rect x="282" y="106" width="144" height="24" fill="#040710" stroke="#223863" />
          <text x="354" y="122" textAnchor="middle" fill="#00e5ff" fontSize="11" fontWeight="800">DEF HIỆU DỤNG → %</text>

          <line x1="456" y1="90" x2="496" y2="90" stroke="#ffd166" strokeWidth="3" strokeDasharray="6 5">
            <animate attributeName="stroke-dashoffset" from="22" to="0" dur="0.8s" repeatCount="indefinite" />
          </line>
          <polygon points="496,83 510,90 496,97" fill="#ffd166" />

          <rect x="516" y="38" width="104" height="104" fill="#1a1306" stroke="#ffd166" strokeWidth="2" />
          <rect x="516" y="38" width="104" height="22" fill="#ffd166" />
          <text x="568" y="53" textAnchor="middle" fill="#040710" fontSize="10" fontWeight="900">DMG NHẬN</text>
          <text x="568" y="108" textAnchor="middle" fill="#ffd166" fontSize="30" fontWeight="900">?%</text>
        </svg>
      );
    }

    // 6. Q400_35: Zio 270 SPD (+20% CR + 5% RNG) vs Contester (? SPD)
    if (key.includes('q400_35') || key.includes('zio_speed_rng')) {
      return (
        <svg viewBox="0 0 640 180" className="h-full w-full" aria-label="Zio 270 Speed plus 20% CR and 5% RNG race">
          <line x1="584" y1="22" x2="584" y2="158" stroke="#ffd166" strokeWidth="2.5" />
          <text x="584" y="16" textAnchor="middle" fill="#ffd166" fontSize="10" fontWeight="900">100% CR</text>

          {/* Zio row */}
          <rect x="18" y="34" width="114" height="48" fill="#240917" stroke="#ff2e74" strokeWidth="2" />
          <text x="75" y="54" textAnchor="middle" fill="#ff2e74" fontSize="12" fontWeight="900">ZIO</text>
          <text x="75" y="72" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="800">270 SPD</text>

          <rect x="140" y="42" width="444" height="32" fill="#0a1224" stroke="#223863" strokeWidth="2" />
          <rect x="140" y="42" width="89" height="32" fill="#ff2e74" opacity="0.45" />
          <text x="184" y="62" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="900">+20% CR</text>
          <rect x="229" y="42" width="24" height="32" fill="#ffd166" opacity="0.65">
            <animate attributeName="opacity" values="0.85;0.3;0.85" dur="0.9s" repeatCount="indefinite" />
          </rect>
          <text x="241" y="36" textAnchor="middle" fill="#ffd166" fontSize="9" fontWeight="900">+5% RNG</text>
          <rect x="253" y="46" width="22" height="24" fill="#ff2e74">
            <animate attributeName="x" values="253;560;560;253" keyTimes="0;0.7;0.9;1" dur="2.8s" repeatCount="indefinite" />
          </rect>

          {/* Challenger row */}
          <rect x="18" y="102" width="114" height="48" fill="#061c33" stroke="#00e5ff" strokeWidth="2" />
          <text x="75" y="122" textAnchor="middle" fill="#00e5ff" fontSize="11" fontWeight="900">ĐỐI THỦ</text>
          <text x="75" y="141" textAnchor="middle" fill="#ffd166" fontSize="15" fontWeight="900">? SPD</text>

          <rect x="140" y="110" width="444" height="32" fill="#0a1224" stroke="#223863" strokeWidth="2" />
          <text x="164" y="130" textAnchor="middle" fill="#64748b" fontSize="10" fontWeight="800">0%</text>
          <rect x="140" y="114" width="22" height="24" fill="#00e5ff">
            <animate attributeName="x" values="140;562;562;140" keyTimes="0;0.68;0.9;1" dur="2.8s" repeatCount="indefinite" />
          </rect>
          <text x="362" y="166" textAnchor="middle" fill="#10e58f" fontSize="11" fontWeight="900">
            OUTSPEED 100% — VƯỢT CẢ +20% CR &amp; +5% RNG
          </text>
        </svg>
      );
    }

    // 7. Q400_36: Fire (80% Crit) -> Ice (50% Miss) -> Prob(Hit & Crit) = ?%
    if (key.includes('q400_36') || key.includes('element_miss_crit')) {
      return (
        <svg viewBox="0 0 640 180" className="h-full w-full" aria-label="Fire vs Ice Miss and Crit probability">
          <rect x="20" y="40" width="144" height="100" fill="#2a0d08" stroke="#ff2e74" strokeWidth="2" />
          <rect x="20" y="40" width="144" height="22" fill="#ff2e74" />
          <text x="92" y="55" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="900">🔥 HỆ FIRE</text>
          <text x="92" y="96" textAnchor="middle" fill="#ffd166" fontSize="22" fontWeight="900">80% CRIT</text>
          <text x="92" y="122" textAnchor="middle" fill="#fda4af" fontSize="11" fontWeight="800">ĐÁNH NGƯỢC HỆ</text>

          {/* Split branches */}
          <path d="M164 90 L236 52" stroke="#64748b" strokeWidth="2.5" strokeDasharray="5 4" />
          <path d="M164 90 L236 128" stroke="#00e5ff" strokeWidth="3" strokeDasharray="8 5">
            <animate attributeName="stroke-dashoffset" from="26" to="0" dur="0.8s" repeatCount="indefinite" />
          </path>

          {/* Top branch: MISS */}
          <rect x="242" y="24" width="194" height="50" fill="#0a1224" stroke="#64748b" strokeWidth="2" />
          <text x="339" y="46" textAnchor="middle" fill="#94a3b8" fontSize="13" fontWeight="900">50% MISS → 0% CRIT</text>
          <text x="339" y="64" textAnchor="middle" fill="#64748b" fontSize="10" fontWeight="700">MISS KHÔNG THỂ CHÍ MẠNG</text>

          {/* Bottom branch: HIT -> CRIT */}
          <rect x="242" y="100" width="194" height="56" fill="#061c33" stroke="#00e5ff" strokeWidth="2">
            <animate attributeName="stroke-opacity" values="1;0.45;1" dur="1.1s" repeatCount="indefinite" />
          </rect>
          <text x="339" y="124" textAnchor="middle" fill="#00e5ff" fontSize="13" fontWeight="900">❄️ KHÔNG MISS (50%)</text>
          <text x="339" y="144" textAnchor="middle" fill="#10e58f" fontSize="12" fontWeight="800">× 80% CRIT CHANCE</text>

          <line x1="442" y1="128" x2="492" y2="104" stroke="#ffd166" strokeWidth="3" strokeDasharray="6 5">
            <animate attributeName="stroke-dashoffset" from="22" to="0" dur="0.8s" repeatCount="indefinite" />
          </line>
          <polygon points="490,97 506,98 496,111" fill="#ffd166" />

          <rect x="510" y="40" width="110" height="100" fill="#1a1306" stroke="#ffd166" strokeWidth="2" />
          <rect x="510" y="40" width="110" height="22" fill="#ffd166" />
          <text x="565" y="55" textAnchor="middle" fill="#040710" fontSize="10" fontWeight="900">XÁC SUẤT</text>
          <text x="565" y="106" textAnchor="middle" fill="#ffd166" fontSize="30" fontWeight="900">?%</text>
        </svg>
      );
    }

    // 8. Q600_25: 1000 DEF +60% -70% -> 50% PEN -> 1/(1+DEF/300) × 10,000 -> ?
    if (key.includes('q600_25') || key.includes('def_mitigation_chain')) {
      return (
        <svg viewBox="0 0 640 180" className="h-full w-full" aria-label="3-step defense mitigation chain">
          {/* Step 1 */}
          <rect x="14" y="34" width="136" height="112" fill="#0a1224" stroke="#00e5ff" strokeWidth="2" />
          <rect x="14" y="34" width="136" height="20" fill="#00e5ff" />
          <text x="82" y="48" textAnchor="middle" fill="#040710" fontSize="10" fontWeight="900">1. BUFF/DEBUFF</text>
          <text x="82" y="80" textAnchor="middle" fill="#ffffff" fontSize="18" fontWeight="900">1,000 DEF</text>
          <text x="82" y="104" textAnchor="middle" fill="#10e58f" fontSize="12" fontWeight="900">+60% DEF UP</text>
          <text x="82" y="126" textAnchor="middle" fill="#ff2e74" fontSize="12" fontWeight="900">-70% DEF BREAK</text>

          <line x1="154" y1="90" x2="184" y2="90" stroke="#00e5ff" strokeWidth="3" strokeDasharray="6 4">
            <animate attributeName="stroke-dashoffset" from="20" to="0" dur="0.7s" repeatCount="indefinite" />
          </line>

          {/* Step 2 */}
          <rect x="188" y="44" width="118" height="92" fill="#240917" stroke="#ff2e74" strokeWidth="2" />
          <rect x="188" y="44" width="118" height="20" fill="#ff2e74" />
          <text x="247" y="58" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="900">2. XUYÊN GIÁP</text>
          <text x="247" y="96" textAnchor="middle" fill="#ffffff" fontSize="20" fontWeight="900">50% PEN</text>
          <text x="247" y="120" textAnchor="middle" fill="#fda4af" fontSize="10" fontWeight="800">DEF HIỆU DỤNG</text>

          <line x1="310" y1="90" x2="340" y2="90" stroke="#ff2e74" strokeWidth="3" strokeDasharray="6 4">
            <animate attributeName="stroke-dashoffset" from="20" to="0" dur="0.7s" repeatCount="indefinite" />
          </line>

          {/* Step 3 */}
          <rect x="344" y="34" width="144" height="112" fill="#061c15" stroke="#10e58f" strokeWidth="2" />
          <rect x="344" y="34" width="144" height="20" fill="#10e58f" />
          <text x="416" y="48" textAnchor="middle" fill="#040710" fontSize="10" fontWeight="900">3. GIẢM DMG</text>
          <text x="416" y="84" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="900">1 / (1 + DEF/300)</text>
          <text x="416" y="114" textAnchor="middle" fill="#ffd166" fontSize="14" fontWeight="900">× 10,000 RAW</text>

          <line x1="492" y1="90" x2="520" y2="90" stroke="#ffd166" strokeWidth="3" strokeDasharray="6 4">
            <animate attributeName="stroke-dashoffset" from="20" to="0" dur="0.7s" repeatCount="indefinite" />
          </line>

          {/* Result */}
          <rect x="524" y="44" width="102" height="92" fill="#1a1306" stroke="#ffd166" strokeWidth="2" />
          <rect x="524" y="44" width="102" height="20" fill="#ffd166" />
          <text x="575" y="58" textAnchor="middle" fill="#040710" fontSize="10" fontWeight="900">DMG NHẬN</text>
          <text x="575" y="110" textAnchor="middle" fill="#ffd166" fontSize="32" fontWeight="900">?</text>
        </svg>
      );
    }

    // 9. Q600_26: 18,000 Raw -> T.Surin 51% Cap (10,000 HP) -> Lifesteal 20% + Sigurd 50% -> ? HP
    if (key.includes('q600_26') || key.includes('lifesteal_tsurin_cap')) {
      return (
        <svg viewBox="0 0 640 180" className="h-full w-full" aria-label="Tempest Surin damage cap and Lifesteal Sigurd heal">
          {/* Attacker */}
          <rect x="18" y="34" width="154" height="112" fill="#061c15" stroke="#10e58f" strokeWidth="2" />
          <rect x="18" y="34" width="154" height="22" fill="#10e58f" />
          <text x="95" y="49" textAnchor="middle" fill="#040710" fontSize="10" fontWeight="900">HÚT MÁU (40% HP)</text>
          <text x="95" y="82" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="900">LIFESTEAL 20%</text>
          <text x="95" y="104" textAnchor="middle" fill="#ffd166" fontSize="14" fontWeight="900">+ SIGURD 50%</text>
          <text x="95" y="128" textAnchor="middle" fill="#10e58f" fontSize="12" fontWeight="900">HỒI: ? HP</text>

          {/* Attack beam right */}
          <line x1="178" y1="68" x2="278" y2="68" stroke="#ff2e74" strokeWidth="4" strokeDasharray="10 5">
            <animate attributeName="stroke-dashoffset" from="30" to="0" dur="0.7s" repeatCount="indefinite" />
          </line>
          <text x="228" y="56" textAnchor="middle" fill="#ff2e74" fontSize="12" fontWeight="900">18,000 DMG</text>

          {/* Drain beam back left */}
          <line x1="278" y1="116" x2="178" y2="116" stroke="#10e58f" strokeWidth="4" strokeDasharray="10 5">
            <animate attributeName="stroke-dashoffset" from="30" to="0" dur="0.7s" repeatCount="indefinite" />
          </line>
          <text x="228" y="136" textAnchor="middle" fill="#10e58f" fontSize="11" fontWeight="900">◄ HÚT MÁU</text>

          {/* Target: T.Surin 51% Cap */}
          <rect x="284" y="28" width="206" height="124" fill="#240917" stroke="#ff2e74" strokeWidth="2" />
          <rect x="284" y="28" width="206" height="22" fill="#ff2e74" />
          <text x="387" y="43" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="900">TEMPEST SURIN (10,000 HP)</text>
          {/* HP Bar with 51% clamp marker */}
          <rect x="302" y="68" width="170" height="26" fill="#040710" stroke="#223863" strokeWidth="2" />
          <rect x="302" y="68" width="87" height="26" fill="#ff2e74">
            <animate attributeName="opacity" values="1;0.5;1" dur="1.1s" repeatCount="indefinite" />
          </rect>
          <line x1="389" y1="60" x2="389" y2="104" stroke="#ffd166" strokeWidth="2.5" />
          <text x="387" y="122" textAnchor="middle" fill="#ffd166" fontSize="13" fontWeight="900">CHẶN TỐI ĐA 51% HP</text>
          <text x="387" y="140" textAnchor="middle" fill="#fda4af" fontSize="10" fontWeight="800">DMG THỰC TẾ BỊ GIỚI HẠN</text>

          {/* Result box */}
          <rect x="510" y="42" width="112" height="96" fill="#1a1306" stroke="#ffd166" strokeWidth="2" />
          <rect x="510" y="42" width="112" height="22" fill="#ffd166" />
          <text x="566" y="57" textAnchor="middle" fill="#040710" fontSize="10" fontWeight="900">HỒI HP</text>
          <text x="566" y="108" textAnchor="middle" fill="#ffd166" fontSize="32" fontWeight="900">?</text>
        </svg>
      );
    }

    // 10. Q600_27: 116 Base + Speed Set + 55 Gear + (+30% SPD & -30% SPD cancel trap)
    if (key.includes('q600_27') || key.includes('speed_cancel_trap')) {
      return (
        <svg viewBox="0 0 640 180" className="h-full w-full" aria-label="Speed Up and Speed Down simultaneous interaction">
          <rect x="18" y="34" width="158" height="112" fill="#0a1224" stroke="#00e5ff" strokeWidth="2" />
          <rect x="18" y="34" width="158" height="22" fill="#00e5ff" />
          <text x="97" y="49" textAnchor="middle" fill="#040710" fontSize="10" fontWeight="900">SPEED BẢNG</text>
          <text x="97" y="82" textAnchor="middle" fill="#ffffff" fontSize="20" fontWeight="900">116 BASE</text>
          <text x="97" y="106" textAnchor="middle" fill="#10e58f" fontSize="12" fontWeight="800">+25% SPEED SET</text>
          <text x="97" y="128" textAnchor="middle" fill="#ffd166" fontSize="12" fontWeight="800">+55 GEAR</text>

          <line x1="182" y1="90" x2="226" y2="90" stroke="#00e5ff" strokeWidth="3" strokeDasharray="6 5">
            <animate attributeName="stroke-dashoffset" from="22" to="0" dur="0.8s" repeatCount="indefinite" />
          </line>

          {/* Clash box: +30% vs -30% */}
          <rect x="232" y="26" width="218" height="128" fill="#040710" stroke="#ffd166" strokeWidth="2" />
          <rect x="232" y="26" width="218" height="22" fill="#ffd166" />
          <text x="341" y="41" textAnchor="middle" fill="#040710" fontSize="10" fontWeight="900">ĐỒNG THỜI TRONG TRẬN</text>
          <rect x="248" y="60" width="84" height="44" fill="#061c15" stroke="#10e58f" strokeWidth="2">
            <animate attributeName="y" values="60;55;60" dur="1.1s" repeatCount="indefinite" />
          </rect>
          <text x="290" y="87" textAnchor="middle" fill="#10e58f" fontSize="16" fontWeight="900">+30%</text>
          <text x="341" y="87" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="900">VS</text>
          <rect x="350" y="60" width="84" height="44" fill="#240917" stroke="#ff2e74" strokeWidth="2">
            <animate attributeName="y" values="60;65;60" dur="1.1s" repeatCount="indefinite" />
          </rect>
          <text x="392" y="87" textAnchor="middle" fill="#ff2e74" fontSize="16" fontWeight="900">-30%</text>
          <text x="341" y="132" textAnchor="middle" fill="#00e5ff" fontSize="11" fontWeight="800">CỘNG TUYẾN TÍNH HAY NHÂN?</text>

          <line x1="456" y1="90" x2="496" y2="90" stroke="#ffd166" strokeWidth="3" strokeDasharray="6 5">
            <animate attributeName="stroke-dashoffset" from="22" to="0" dur="0.8s" repeatCount="indefinite" />
          </line>

          <rect x="502" y="40" width="120" height="100" fill="#1a1306" stroke="#ffd166" strokeWidth="2" />
          <rect x="502" y="40" width="120" height="22" fill="#ffd166" />
          <text x="562" y="55" textAnchor="middle" fill="#040710" fontSize="10" fontWeight="900">HIỆU DỤNG</text>
          <text x="562" y="110" textAnchor="middle" fill="#ffd166" fontSize="34" fontWeight="900">?</text>
        </svg>
      );
    }

    // 11. Q600_28: 8000 Raw × 250% Crit -> Stealth (-50%) vs PoV (-30%) -> Aurius (20% share)
    if (key.includes('q600_28') || key.includes('stealth_pov_aurius')) {
      return (
        <svg viewBox="0 0 640 180" className="h-full w-full" aria-label="Crit AoE vs Stealth, Proof of Valor, and Aurius">
          <rect x="14" y="38" width="132" height="104" fill="#240917" stroke="#ff2e74" strokeWidth="2" />
          <rect x="14" y="38" width="132" height="22" fill="#ff2e74" />
          <text x="80" y="53" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="900">ĐÒN AOE CRIT</text>
          <text x="80" y="92" textAnchor="middle" fill="#ffffff" fontSize="19" fontWeight="900">8,000 RAW</text>
          <text x="80" y="118" textAnchor="middle" fill="#ffd166" fontSize="13" fontWeight="900">× 250% CDMG</text>

          <line x1="150" y1="90" x2="180" y2="90" stroke="#ff2e74" strokeWidth="3.5" strokeDasharray="8 4">
            <animate attributeName="stroke-dashoffset" from="24" to="0" dur="0.7s" repeatCount="indefinite" />
          </line>

          {/* Mitigation zone */}
          <rect x="184" y="24" width="160" height="132" fill="#061c33" stroke="#00e5ff" strokeWidth="2" />
          <rect x="184" y="24" width="160" height="20" fill="#00e5ff" />
          <text x="264" y="38" textAnchor="middle" fill="#040710" fontSize="10" fontWeight="900">GIẢM SÁT THƯƠNG</text>
          <rect x="196" y="54" width="136" height="34" fill="#040710" stroke="#00e5ff" strokeWidth="1.5">
            <animate attributeName="stroke-opacity" values="1;0.4;1" dur="1.1s" repeatCount="indefinite" />
          </rect>
          <text x="264" y="75" textAnchor="middle" fill="#00e5ff" fontSize="12" fontWeight="900">STEALTH -50%</text>
          <rect x="196" y="96" width="136" height="34" fill="#040710" stroke="#64748b" strokeWidth="1.5" strokeDasharray="4 3" />
          <text x="264" y="117" textAnchor="middle" fill="#94a3b8" fontSize="11" fontWeight="800">PROOF -30%</text>
          <text x="264" y="148" textAnchor="middle" fill="#ffd166" fontSize="9" fontWeight="900">CHỈ LẤY MỨC CAO NHẤT!</text>

          {/* Split to Knight (Aurius 20%) and Target (? HP) */}
          <path d="M346 90 L398 52" stroke="#10e58f" strokeWidth="3" strokeDasharray="6 4">
            <animate attributeName="stroke-dashoffset" from="20" to="0" dur="0.8s" repeatCount="indefinite" />
          </path>
          <path d="M346 90 L398 126" stroke="#ffd166" strokeWidth="3.5" strokeDasharray="6 4">
            <animate attributeName="stroke-dashoffset" from="20" to="0" dur="0.8s" repeatCount="indefinite" />
          </path>

          {/* Knight Aurius */}
          <rect x="404" y="22" width="218" height="52" fill="#061c15" stroke="#10e58f" strokeWidth="2" />
          <text x="513" y="45" textAnchor="middle" fill="#10e58f" fontSize="12" fontWeight="900">🛡️ KNIGHT AURIUS +30</text>
          <text x="513" y="64" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="800">GÁNH HỘ 20% SÁT THƯƠNG</text>

          {/* Target */}
          <rect x="404" y="92" width="218" height="66" fill="#1a1306" stroke="#ffd166" strokeWidth="2" />
          <text x="513" y="115" textAnchor="middle" fill="#ffd166" fontSize="11" fontWeight="900">MỤC TIÊU TÀNG HÌNH MẤT</text>
          <text x="513" y="146" textAnchor="middle" fill="#ffd166" fontSize="28" fontWeight="900">? HP</text>
        </svg>
      );
    }

    // 12. Q600_29: 10,000 Crit (250% CDMG) -> Reverse to Base -> Miss (-25%) -> ?
    if (key.includes('q600_29') || key.includes('crit_to_miss')) {
      return (
        <svg viewBox="0 0 640 180" className="h-full w-full" aria-label="Crit Damage to Miss conversion diagram">
          <rect x="18" y="34" width="156" height="112" fill="#240917" stroke="#ff2e74" strokeWidth="2" />
          <rect x="18" y="34" width="156" height="22" fill="#ff2e74" />
          <text x="96" y="49" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="900">KHI NỔ CRIT</text>
          <text x="96" y="92" textAnchor="middle" fill="#ffffff" fontSize="22" fontWeight="900">10,000</text>
          <text x="96" y="122" textAnchor="middle" fill="#ffd166" fontSize="12" fontWeight="900">CDMG = 250%</text>

          <line x1="180" y1="90" x2="226" y2="90" stroke="#00e5ff" strokeWidth="3" strokeDasharray="6 4">
            <animate attributeName="stroke-dashoffset" from="20" to="0" dur="0.8s" repeatCount="indefinite" />
          </line>
          <polygon points="226,83 240,90 226,97" fill="#00e5ff" />

          {/* Middle step: strip crit + apply miss */}
          <rect x="246" y="30" width="204" height="120" fill="#0a1224" stroke="#00e5ff" strokeWidth="2" />
          <rect x="246" y="30" width="204" height="22" fill="#00e5ff" />
          <text x="348" y="45" textAnchor="middle" fill="#040710" fontSize="10" fontWeight="900">NẾU ĐÒN ĐÁNH BỊ MISS</text>
          <text x="348" y="80" textAnchor="middle" fill="#ff2e74" fontSize="13" fontWeight="900">✕ MẤT CHÍ MẠNG (÷ CDMG)</text>
          <rect x="272" y="94" width="152" height="40" fill="#040710" stroke="#ffd166" strokeWidth="1.5">
            <animate attributeName="stroke-opacity" values="1;0.4;1" dur="1.1s" repeatCount="indefinite" />
          </rect>
          <text x="348" y="119" textAnchor="middle" fill="#ffd166" fontSize="14" fontWeight="900">▼ GIẢM 25% GỐC</text>

          <line x1="456" y1="90" x2="496" y2="90" stroke="#ffd166" strokeWidth="3" strokeDasharray="6 4">
            <animate attributeName="stroke-dashoffset" from="20" to="0" dur="0.8s" repeatCount="indefinite" />
          </line>
          <polygon points="496,83 510,90 496,97" fill="#ffd166" />

          <rect x="516" y="40" width="106" height="100" fill="#1a1306" stroke="#ffd166" strokeWidth="2" />
          <rect x="516" y="40" width="106" height="22" fill="#ffd166" />
          <text x="569" y="55" textAnchor="middle" fill="#040710" fontSize="10" fontWeight="900">DMG MISS</text>
          <text x="569" y="110" textAnchor="middle" fill="#ffd166" fontSize="34" fontWeight="900">?</text>
        </svg>
      );
    }

    // 13. Q600_30: 4000 ATK + Greater ATK (+75%) + ATK Down (-50%) -> 1 Burn (60% ATK) -> ?
    if (key.includes('q600_30') || key.includes('greater_atk_burn')) {
      return (
        <svg viewBox="0 0 640 180" className="h-full w-full" aria-label="Greater Attack, Attack Down, and Burn stack math">
          <rect x="16" y="34" width="166" height="112" fill="#0a1224" stroke="#00e5ff" strokeWidth="2" />
          <rect x="16" y="34" width="166" height="22" fill="#00e5ff" />
          <text x="99" y="49" textAnchor="middle" fill="#040710" fontSize="10" fontWeight="900">CHỈ SỐ ATTACK</text>
          <text x="99" y="80" textAnchor="middle" fill="#ffffff" fontSize="20" fontWeight="900">4,000 ATK</text>
          <text x="99" y="106" textAnchor="middle" fill="#10e58f" fontSize="12" fontWeight="900">▲ GREATER (+75%)</text>
          <text x="99" y="128" textAnchor="middle" fill="#ff2e74" fontSize="12" fontWeight="900">▼ ATK DOWN (-50%)</text>

          <line x1="188" y1="90" x2="238" y2="90" stroke="#ffd166" strokeWidth="3.5" strokeDasharray="8 5">
            <animate attributeName="stroke-dashoffset" from="26" to="0" dur="0.75s" repeatCount="indefinite" />
          </line>
          <polygon points="238,83 252,90 238,97" fill="#ffd166" />

          {/* Burn flame box */}
          <rect x="258" y="30" width="186" height="120" fill="#2a0d08" stroke="#ff2e74" strokeWidth="2">
            <animate attributeName="stroke-opacity" values="1;0.5;1" dur="0.9s" repeatCount="indefinite" />
          </rect>
          <rect x="258" y="30" width="186" height="22" fill="#ff2e74" />
          <text x="351" y="45" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="900">🔥 1 STACK BURN</text>
          <text x="351" y="92" textAnchor="middle" fill="#ffd166" fontSize="24" fontWeight="900">60% ATK</text>
          <text x="351" y="122" textAnchor="middle" fill="#fda4af" fontSize="11" fontWeight="800">TÍNH TRÊN ATK HIỆN TẠI</text>

          <line x1="450" y1="90" x2="496" y2="90" stroke="#ff2e74" strokeWidth="3.5" strokeDasharray="8 5">
            <animate attributeName="stroke-dashoffset" from="26" to="0" dur="0.75s" repeatCount="indefinite" />
          </line>
          <polygon points="496,83 510,90 496,97" fill="#ffd166" />

          <rect x="516" y="40" width="106" height="100" fill="#1a1306" stroke="#ffd166" strokeWidth="2" />
          <rect x="516" y="40" width="106" height="22" fill="#ffd166" />
          <text x="569" y="55" textAnchor="middle" fill="#040710" fontSize="10" fontWeight="900">DMG BURN</text>
          <text x="569" y="110" textAnchor="middle" fill="#ffd166" fontSize="34" fontWeight="900">?</text>
        </svg>
      );
    }

    // Generic fallback animated tactical formula HUD
    return (
      <svg viewBox="0 0 640 180" className="h-full w-full" aria-label="Epic Seven combat math diagram">
        <path d="M0 45 H640 M0 90 H640 M0 135 H640" stroke="#162747" strokeWidth="1" strokeDasharray="4 4" />
        <rect x="190" y="36" width="260" height="108" fill="#0a1224" stroke="#00e5ff" strokeWidth="2" />
        <text x="320" y="84" textAnchor="middle" fill="#00e5ff" fontSize="22" fontWeight="900">TOÁN CHIẾN THUẬT E7</text>
        <text x="320" y="118" textAnchor="middle" fill="#ffd166" fontSize="28" fontWeight="900">
          f(x) = ?
          <animate attributeName="opacity" values="1;0.45;1" dur="1.1s" repeatCount="indefinite" />
        </text>
      </svg>
    );
  };

  return (
    <div className={`w-full overflow-hidden border border-[#223863] bg-[#02040a] px-2 py-1 ${hClass}`}>
      {renderScene()}
    </div>
  );
}
