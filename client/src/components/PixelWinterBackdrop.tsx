import { useEffect, useRef } from 'react';

interface PixelWinterBackdropProps {
  snowEnabled?: boolean;
  showPines?: boolean;
}

interface TreeProps {
  className?: string;
  variant?: 'main-left' | 'main-right' | 'small';
}

function PixelChristmasTree({ className = '', variant = 'main-left' }: TreeProps) {
  const starColor = variant === 'main-right' ? '#ffd166' : '#fff3b0';
  const isSmall = variant === 'small';
  const ornamentSet =
    variant === 'main-right'
      ? [
          { x: 26, y: 31, c: '#00e5ff', delay: '0.2s' },
          { x: 35, y: 35, c: '#ff2e74', delay: '0.9s' },
          { x: 22, y: 46, c: '#ffd166', delay: '0.5s' },
          { x: 31, y: 50, c: '#ff2e74', delay: '1.3s' },
          { x: 39, y: 48, c: '#00e5ff', delay: '0.1s' },
          { x: 18, y: 63, c: '#ff2e74', delay: '0.7s' },
          { x: 27, y: 67, c: '#00e5ff', delay: '1.5s' },
          { x: 35, y: 63, c: '#ffd166', delay: '0.4s' },
          { x: 43, y: 67, c: '#ff2e74', delay: '1.1s' },
          { x: 14, y: 81, c: '#ffd166', delay: '0.3s' },
          { x: 23, y: 85, c: '#ff2e74', delay: '1.0s' },
          { x: 33, y: 81, c: '#00e5ff', delay: '0.6s' },
          { x: 42, y: 85, c: '#ffd166', delay: '1.4s' },
          { x: 48, y: 82, c: '#00e5ff', delay: '0.8s' },
        ]
      : [
          { x: 34, y: 31, c: '#ff2e74', delay: '0.1s' },
          { x: 26, y: 35, c: '#ffd166', delay: '0.8s' },
          { x: 39, y: 46, c: '#00e5ff', delay: '0.4s' },
          { x: 29, y: 50, c: '#ff2e74', delay: '1.2s' },
          { x: 21, y: 48, c: '#ffd166', delay: '0.6s' },
          { x: 42, y: 63, c: '#ffd166', delay: '0.2s' },
          { x: 33, y: 67, c: '#ff2e74', delay: '1.0s' },
          { x: 24, y: 63, c: '#00e5ff', delay: '0.5s' },
          { x: 17, y: 67, c: '#ffd166', delay: '1.3s' },
          { x: 46, y: 81, c: '#00e5ff', delay: '0.7s' },
          { x: 37, y: 85, c: '#ffd166', delay: '1.4s' },
          { x: 27, y: 81, c: '#ff2e74', delay: '0.3s' },
          { x: 18, y: 85, c: '#00e5ff', delay: '1.1s' },
          { x: 12, y: 82, c: '#ff2e74', delay: '0.9s' },
        ];

  return (
    <svg
      viewBox="0 0 64 116"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden="true"
    >
      {/* Star topper & soft pixel halo */}
      {!isSmall && (
        <>
          <rect x="28" y="4" width="8" height="8" fill="#ffd166" opacity="0.22" />
          <rect x="30" y="0" width="4" height="16" fill="#ffd166" opacity="0.28" />
          <rect x="24" y="6" width="16" height="4" fill="#ffd166" opacity="0.28" />
          <rect x="31" y="2" width="2" height="12" fill={starColor} />
          <rect x="26" y="7" width="12" height="2" fill={starColor} />
          <rect x="29" y="5" width="6" height="6" fill="#ffd166" />
          <rect x="30" y="6" width="4" height="4" fill="#fffbeb" />
        </>
      )}
      {isSmall && (
        <>
          <rect x="30" y="6" width="4" height="4" fill="#ffd166" opacity="0.7" />
          <rect x="31" y="4" width="2" height="8" fill="#fff3b0" opacity="0.7" />
        </>
      )}

      {/* Tier 1 (Top crown) */}
      <rect x="30" y="14" width="4" height="4" fill="#10b981" />
      <rect x="28" y="18" width="8" height="4" fill="#0d9468" />
      <rect x="26" y="22" width="12" height="4" fill="#0b7d57" />
      <rect x="24" y="26" width="16" height="4" fill="#096948" />
      {/* Snow dusting Tier 1 */}
      <rect x="30" y="14" width="4" height="2" fill="#e0f2fe" />
      <rect x="24" y="26" width="4" height="2" fill="#bae6fd" />
      <rect x="36" y="26" width="4" height="2" fill="#bae6fd" />
      <rect x="28" y="28" width="8" height="2" fill="#064e3b" />

      {/* Tier 2 */}
      <rect x="25" y="28" width="14" height="4" fill="#10b981" />
      <rect x="22" y="32" width="20" height="4" fill="#0d9468" />
      <rect x="19" y="36" width="26" height="4" fill="#0b7d57" />
      <rect x="17" y="40" width="30" height="4" fill="#065f46" />
      {/* Serrated edge tips Tier 2 */}
      <rect x="15" y="40" width="2" height="2" fill="#0b7d57" />
      <rect x="47" y="40" width="2" height="2" fill="#0b7d57" />
      {/* Inner highlight pixels */}
      <rect x="28" y="31" width="4" height="2" fill="#34d399" opacity="0.55" />
      <rect x="24" y="35" width="3" height="2" fill="#34d399" opacity="0.4" />
      {/* Snow dusting Tier 2 */}
      <rect x="17" y="40" width="6" height="2" fill="#e0f2fe" />
      <rect x="41" y="40" width="6" height="2" fill="#e0f2fe" />
      <rect x="25" y="42" width="4" height="2" fill="#bae6fd" opacity="0.85" />
      <rect x="35" y="42" width="4" height="2" fill="#bae6fd" opacity="0.85" />

      {/* Tier 3 */}
      <rect x="20" y="43" width="24" height="4" fill="#0d9468" />
      <rect x="17" y="47" width="30" height="4" fill="#0b7d57" />
      <rect x="14" y="51" width="36" height="4" fill="#096948" />
      <rect x="11" y="55" width="42" height="4" fill="#065f46" />
      <rect x="9" y="55" width="2" height="2" fill="#0b7d57" />
      <rect x="53" y="55" width="2" height="2" fill="#0b7d57" />
      <rect x="11" y="59" width="42" height="2" fill="#064e3b" />
      {/* Inner highlights Tier 3 */}
      <rect x="26" y="46" width="5" height="2" fill="#34d399" opacity="0.45" />
      <rect x="34" y="50" width="4" height="2" fill="#34d399" opacity="0.35" />
      {/* Snow dusting Tier 3 */}
      <rect x="11" y="55" width="7" height="2" fill="#e0f2fe" />
      <rect x="46" y="55" width="7" height="2" fill="#e0f2fe" />
      <rect x="21" y="57" width="6" height="2" fill="#bae6fd" opacity="0.85" />
      <rect x="37" y="57" width="6" height="2" fill="#bae6fd" opacity="0.85" />

      {/* Tier 4 */}
      <rect x="16" y="59" width="32" height="4" fill="#0d9468" />
      <rect x="13" y="63" width="38" height="4" fill="#0b7d57" />
      <rect x="9" y="67" width="46" height="4" fill="#096948" />
      <rect x="6" y="71" width="52" height="4" fill="#065f46" />
      <rect x="4" y="71" width="2" height="2" fill="#0b7d57" />
      <rect x="58" y="71" width="2" height="2" fill="#0b7d57" />
      <rect x="6" y="75" width="52" height="2" fill="#064e3b" />
      {/* Inner highlights Tier 4 */}
      <rect x="22" y="62" width="5" height="2" fill="#34d399" opacity="0.4" />
      <rect x="36" y="66" width="5" height="2" fill="#34d399" opacity="0.35" />
      {/* Snow dusting Tier 4 */}
      <rect x="6" y="71" width="8" height="2" fill="#e0f2fe" />
      <rect x="50" y="71" width="8" height="2" fill="#e0f2fe" />
      <rect x="18" y="73" width="7" height="2" fill="#bae6fd" opacity="0.85" />
      <rect x="39" y="73" width="7" height="2" fill="#bae6fd" opacity="0.85" />

      {/* Tier 5 (Full wide lower boughs) */}
      <rect x="12" y="75" width="40" height="4" fill="#0d9468" />
      <rect x="8" y="79" width="48" height="4" fill="#0b7d57" />
      <rect x="4" y="83" width="56" height="4" fill="#096948" />
      <rect x="2" y="87" width="60" height="4" fill="#065f46" />
      <rect x="0" y="87" width="2" height="2" fill="#0b7d57" />
      <rect x="62" y="87" width="2" height="2" fill="#0b7d57" />
      <rect x="2" y="91" width="60" height="2" fill="#043f2e" />
      {/* Snow dusting Tier 5 */}
      <rect x="2" y="87" width="9" height="2" fill="#e0f2fe" />
      <rect x="53" y="87" width="9" height="2" fill="#e0f2fe" />
      <rect x="16" y="89" width="8" height="2" fill="#bae6fd" opacity="0.85" />
      <rect x="29" y="89" width="6" height="2" fill="#e0f2fe" opacity="0.7" />
      <rect x="40" y="89" width="8" height="2" fill="#bae6fd" opacity="0.85" />

      {/* Delicate garland drape pixels */}
      {!isSmall && (
        <g opacity="0.75">
          <rect x="20" y="37" width="3" height="1" fill="#ffd166" />
          <rect x="25" y="38" width="4" height="1" fill="#ffd166" />
          <rect x="31" y="38" width="4" height="1" fill="#ffd166" />
          <rect x="37" y="37" width="4" height="1" fill="#ffd166" />
          <rect x="14" y="52" width="4" height="1" fill="#ffd166" />
          <rect x="20" y="53" width="5" height="1" fill="#ffd166" />
          <rect x="27" y="54" width="6" height="1" fill="#ffd166" />
          <rect x="35" y="53" width="6" height="1" fill="#ffd166" />
          <rect x="43" y="52" width="5" height="1" fill="#ffd166" />
          <rect x="9" y="68" width="5" height="1" fill="#ffd166" />
          <rect x="16" y="70" width="6" height="1" fill="#ffd166" />
          <rect x="24" y="71" width="7" height="1" fill="#ffd166" />
          <rect x="33" y="71" width="7" height="1" fill="#ffd166" />
          <rect x="42" y="70" width="6" height="1" fill="#ffd166" />
          <rect x="50" y="68" width="5" height="1" fill="#ffd166" />
        </g>
      )}

      {/* Twinkling ornaments */}
      {!isSmall &&
        ornamentSet.map((o, i) => (
          <g key={i}>
            <rect
              x={o.x - 1}
              y={o.y - 1}
              width="4"
              height="4"
              fill={o.c}
              opacity="0.25"
              className="animate-garland-blink"
              style={{ animationDelay: o.delay }}
            />
            <rect
              x={o.x}
              y={o.y}
              width="2"
              height="2"
              fill={o.c}
              className="animate-garland-blink"
              style={{ animationDelay: o.delay }}
            />
          </g>
        ))}

      {/* Wooden trunk */}
      <rect x="27" y="93" width="10" height="14" fill="#5c2d0c" />
      <rect x="29" y="93" width="4" height="14" fill="#7c3f14" />
      <rect x="27" y="93" width="10" height="2" fill="#3b1b06" />

      {/* Gift boxes nestled beneath main trees */}
      {!isSmall && (
        <>
          {/* Left red gift */}
          <rect x="12" y="98" width="10" height="9" fill="#be123c" />
          <rect x="13" y="98" width="8" height="2" fill="#ff2e74" />
          <rect x="16" y="98" width="2" height="9" fill="#ffd166" />
          <rect x="12" y="102" width="10" height="2" fill="#ffd166" />
          <rect x="15" y="96" width="4" height="2" fill="#ffd166" />

          {/* Right cyan gift */}
          <rect x="42" y="97" width="11" height="10" fill="#0369a1" />
          <rect x="42" y="97" width="11" height="2" fill="#00e5ff" />
          <rect x="46" y="97" width="3" height="10" fill="#e0f2fe" />
          <rect x="45" y="95" width="5" height="2" fill="#e0f2fe" />

          {/* Tiny front gold gift */}
          <rect x="22" y="101" width="7" height="6" fill="#d97706" />
          <rect x="22" y="101" width="7" height="1" fill="#ffd166" />
          <rect x="25" y="101" width="1" height="6" fill="#ff2e74" />
        </>
      )}

      {/* Snowbase mound */}
      <rect x="4" y="107" width="56" height="9" fill="#0f2544" />
      <rect x="6" y="106" width="52" height="3" fill="#bae6fd" opacity="0.55" />
      <rect x="10" y="105" width="44" height="2" fill="#e0f2fe" opacity="0.65" />
    </svg>
  );
}

const STARS = [
  { left: '6%', top: '8%', size: 2, color: '#e0f2fe', delay: '0.2s', cross: false },
  { left: '14%', top: '16%', size: 4, color: '#ffd166', delay: '0.9s', cross: true },
  { left: '22%', top: '6%', size: 2, color: '#bae6fd', delay: '1.4s', cross: false },
  { left: '31%', top: '19%', size: 2, color: '#00e5ff', delay: '0.5s', cross: false },
  { left: '39%', top: '9%', size: 4, color: '#e0f2fe', delay: '1.1s', cross: true },
  { left: '48%', top: '14%', size: 2, color: '#ffd166', delay: '0.3s', cross: false },
  { left: '57%', top: '7%', size: 2, color: '#bae6fd', delay: '1.7s', cross: false },
  { left: '66%', top: '18%', size: 4, color: '#00e5ff', delay: '0.7s', cross: true },
  { left: '74%', top: '11%', size: 2, color: '#ffd166', delay: '1.3s', cross: false },
  { left: '84%', top: '24%', size: 2, color: '#e0f2fe', delay: '0.4s', cross: false },
  { left: '92%', top: '14%', size: 4, color: '#ffd166', delay: '1.6s', cross: true },
  { left: '11%', top: '31%', size: 2, color: '#00e5ff', delay: '1.0s', cross: false },
  { left: '27%', top: '28%', size: 2, color: '#e0f2fe', delay: '0.6s', cross: false },
  { left: '71%', top: '29%', size: 2, color: '#bae6fd', delay: '1.2s', cross: false },
  { left: '88%', top: '34%', size: 2, color: '#ff2e74', delay: '0.8s', cross: false },
];

const GARLAND_BULBS = [
  { x: '4%', y: 12, c: '#ff2e74', d: '0.0s' },
  { x: '9%', y: 19, c: '#ffd166', d: '0.4s' },
  { x: '14%', y: 21, c: '#00e5ff', d: '0.8s' },
  { x: '19%', y: 16, c: '#10e58f', d: '1.2s' },
  { x: '24%', y: 10, c: '#ff2e74', d: '0.3s' },
  { x: '76%', y: 10, c: '#ffd166', d: '0.5s' },
  { x: '81%', y: 16, c: '#00e5ff', d: '0.9s' },
  { x: '86%', y: 21, c: '#ff2e74', d: '1.3s' },
  { x: '91%', y: 19, c: '#10e58f', d: '0.2s' },
  { x: '96%', y: 12, c: '#ffd166', d: '0.7s' },
];

export function PixelWinterBackdrop({
  snowEnabled = true,
  showPines = true,
}: PixelWinterBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!snowEnabled) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const flakes = Array.from({ length: 58 }, () => {
      const r = Math.random();
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        size: r > 0.85 ? 4 : r > 0.5 ? 3 : 2,
        cross: r > 0.9,
        speed: 0.35 + Math.random() * 0.85,
        drift: (Math.random() - 0.5) * 0.35,
        wobble: Math.random() * Math.PI * 2,
        color:
          r > 0.93
            ? '#ffd166'
            : r > 0.8
              ? '#00e5ff'
              : r > 0.72
                ? '#bae6fd'
                : '#f0f6ff',
        alpha: 0.28 + Math.random() * 0.55,
      };
    });

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.wobble += 0.015;
        f.y += f.speed;
        f.x += f.drift + Math.sin(f.wobble) * 0.16;
        if (f.y > height + 10) {
          f.y = -10;
          f.x = Math.random() * width;
        }
        if (f.x < -10) f.x = width + 10;
        if (f.x > width + 10) f.x = -10;

        ctx.globalAlpha = f.alpha;
        ctx.fillStyle = f.color;
        const px = Math.round(f.x);
        const py = Math.round(f.y);
        if (f.cross) {
          ctx.fillRect(px, py - 2, 2, 6);
          ctx.fillRect(px - 2, py, 6, 2);
        } else {
          ctx.fillRect(px, py, f.size, f.size);
        }
      }
      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [snowEnabled]);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#050a14]">
      {/* Rich winter night sky with subtle aurora ribbons & warm festive horizon */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 85% 42% at 50% 0%, rgba(16, 229, 143, 0.14), transparent 62%), radial-gradient(ellipse 65% 36% at 22% 16%, rgba(0, 229, 255, 0.14), transparent 62%), radial-gradient(ellipse 55% 34% at 82% 12%, rgba(255, 209, 102, 0.10), transparent 60%), radial-gradient(ellipse 75% 40% at 50% 100%, rgba(255, 46, 116, 0.14), transparent 64%), linear-gradient(180deg, #06132b 0%, #071226 44%, #09152c 74%, #040914 100%)',
        }}
      />

      {/* Subtle retro arcade grid */}
      <div
        className="absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #38bdf8 1px, transparent 1px), linear-gradient(to bottom, #38bdf8 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />

      {/* Twinkling pixel stars */}
      <div className="absolute inset-0">
        {STARS.map((s, idx) =>
          s.cross ? (
            <div
              key={idx}
              className="animate-garland-blink absolute"
              style={{ left: s.left, top: s.top, animationDelay: s.delay }}
            >
              <div
                className="relative"
                style={{ width: 6, height: 6 }}
              >
                <span
                  className="absolute left-[2px] top-0 h-[6px] w-[2px]"
                  style={{ backgroundColor: s.color }}
                />
                <span
                  className="absolute left-0 top-[2px] h-[2px] w-[6px]"
                  style={{ backgroundColor: s.color }}
                />
              </div>
            </div>
          ) : (
            <span
              key={idx}
              className="animate-garland-blink absolute"
              style={{
                left: s.left,
                top: s.top,
                width: s.size,
                height: s.size,
                backgroundColor: s.color,
                animationDelay: s.delay,
              }}
            />
          )
        )}
      </div>

      {/* Pixel Moon in upper-right winter sky */}
      <div className="absolute right-[8%] top-[7%] hidden sm:block">
        <div
          className="absolute -inset-8 opacity-45"
          style={{
            background:
              'radial-gradient(circle, rgba(255, 243, 176, 0.34) 0%, rgba(0, 229, 255, 0.12) 45%, transparent 72%)',
          }}
        />
        <svg
          width="54"
          height="54"
          viewBox="0 0 18 18"
          shapeRendering="crispEdges"
          className="relative opacity-90"
          aria-hidden="true"
        >
          <rect x="6" y="1" width="6" height="1" fill="#fffbeb" />
          <rect x="4" y="2" width="10" height="2" fill="#fff3b0" />
          <rect x="2" y="4" width="14" height="2" fill="#fff3b0" />
          <rect x="1" y="6" width="16" height="6" fill="#fef08a" />
          <rect x="2" y="12" width="14" height="2" fill="#fde68a" />
          <rect x="4" y="14" width="10" height="2" fill="#fcd34d" />
          <rect x="6" y="16" width="6" height="1" fill="#fcd34d" />
          {/* Subtle pixel craters */}
          <rect x="5" y="6" width="2" height="2" fill="#f59e0b" opacity="0.25" />
          <rect x="11" y="9" width="2" height="2" fill="#f59e0b" opacity="0.2" />
          <rect x="8" y="12" width="2" height="1" fill="#f59e0b" opacity="0.22" />
        </svg>
      </div>

      {/* Delicate corner fairy light garlands along top edge */}
      <div className="absolute inset-x-0 top-0 h-10 opacity-75">
        <svg
          viewBox="0 0 1000 40"
          preserveAspectRatio="none"
          className="h-full w-full"
          shapeRendering="crispEdges"
          aria-hidden="true"
        >
          <polyline
            points="0,4 40,12 90,19 140,21 190,16 240,10 275,2"
            fill="none"
            stroke="#1e3a5f"
            strokeWidth="2"
          />
          <polyline
            points="725,2 760,10 810,16 860,21 910,19 960,12 1000,4"
            fill="none"
            stroke="#1e3a5f"
            strokeWidth="2"
          />
        </svg>
        {GARLAND_BULBS.map((b, i) => (
          <div
            key={i}
            className="animate-garland-blink absolute"
            style={{ left: b.x, top: b.y, animationDelay: b.d }}
          >
            <span
              className="block h-1.5 w-1.5 -translate-x-1/2"
              style={{
                backgroundColor: b.c,
                boxShadow: `0 0 8px 2px ${b.c}`,
              }}
            />
          </div>
        ))}
      </div>

      {/* Distant snow-capped pixel mountains & cozy glowing village horizon */}
      <div className="absolute inset-x-0 bottom-0 h-[34vh] opacity-90">
        <svg
          viewBox="0 0 1440 260"
          preserveAspectRatio="xMidYMax slice"
          shapeRendering="crispEdges"
          className="h-full w-full"
          aria-hidden="true"
        >
          {/* Far mountain range */}
          <polygon points="0,260 0,160 140,85 280,150 420,96 580,168 720,104 880,158 1040,88 1190,148 1330,92 1440,142 1440,260" fill="#081a33" />
          {/* Snow caps on far peaks */}
          <polygon points="140,85 112,100 168,100" fill="#38bdf8" opacity="0.22" />
          <polygon points="420,96 394,110 446,110" fill="#e0f2fe" opacity="0.22" />
          <polygon points="720,104 692,120 748,120" fill="#e0f2fe" opacity="0.2" />
          <polygon points="1040,88 1012,104 1068,104" fill="#38bdf8" opacity="0.22" />
          <polygon points="1330,92 1304,108 1356,108" fill="#e0f2fe" opacity="0.24" />

          {/* Mid snowy rolling hill */}
          <polygon points="0,260 0,192 220,168 460,188 720,164 980,190 1220,166 1440,188 1440,260" fill="#0b2240" />
          <rect x="0" y="190" width="1440" height="4" fill="#bae6fd" opacity="0.16" />

          {/* Cozy tiny pixel Christmas village silhouettes (left-mid & right-mid) */}
          <g>
            {/* Cabin 1 */}
            <rect x="296" y="168" width="24" height="18" fill="#061224" />
            <polygon points="292,169 308,155 324,169" fill="#0f2544" />
            <polygon points="295,167 308,156 321,167" fill="#e0f2fe" opacity="0.5" />
            <rect x="301" y="173" width="5" height="5" fill="#ffd166" />
            <rect x="311" y="173" width="5" height="5" fill="#ffb000" />
            <rect x="305" y="179" width="6" height="7" fill="#3b1b06" />

            {/* Cabin 2 */}
            <rect x="328" y="174" width="18" height="12" fill="#061224" />
            <polygon points="325,175 337,164 349,175" fill="#0f2544" />
            <polygon points="327,173 337,165 347,173" fill="#e0f2fe" opacity="0.45" />
            <rect x="334" y="177" width="6" height="4" fill="#ffd166" />

            {/* Right Cabin 3 */}
            <rect x="1088" y="166" width="26" height="20" fill="#061224" />
            <polygon points="1084,167 1101,152 1118,167" fill="#0f2544" />
            <polygon points="1087,165 1101,153 1115,165" fill="#e0f2fe" opacity="0.5" />
            <rect x="1093" y="171" width="5" height="5" fill="#ffd166" />
            <rect x="1104" y="171" width="5" height="5" fill="#ffb000" />
            <rect x="1110" y="154" width="4" height="8" fill="#1e293b" />

            {/* Right Cabin 4 */}
            <rect x="1122" y="173" width="20" height="13" fill="#061224" />
            <polygon points="1119,174 1132,163 1145,174" fill="#0f2544" />
            <polygon points="1121,172 1132,164 1143,172" fill="#e0f2fe" opacity="0.45" />
            <rect x="1129" y="176" width="5" height="5" fill="#ffd166" />

            {/* Soft warm window glow halos */}
            <rect x="299" y="171" width="19" height="9" fill="#ffd166" opacity="0.12" />
            <rect x="1091" y="169" width="20" height="9" fill="#ffd166" opacity="0.12" />
          </g>

          {/* Foreground pixel snowbank */}
          <rect x="0" y="218" width="1440" height="42" fill="#07162b" />
          <rect x="0" y="216" width="1440" height="4" fill="#e0f2fe" opacity="0.22" />
          <rect x="80" y="213" width="240" height="4" fill="#e0f2fe" opacity="0.25" />
          <rect x="1100" y="213" width="260" height="4" fill="#e0f2fe" opacity="0.25" />
        </svg>
      </div>

      {/* Lush pixel Christmas tree groves framing left & right edges */}
      {showPines && (
        <>
          {/* Left grove */}
          <div className="absolute bottom-0 left-[-18px] hidden items-end lg:flex">
            <PixelChristmasTree
              variant="main-left"
              className="h-[46vh] max-h-[420px] min-h-[260px] w-auto drop-shadow-[0_0_24px_rgba(16,185,129,0.22)]"
            />
            <PixelChristmasTree
              variant="small"
              className="-ml-10 h-[28vh] max-h-[250px] min-h-[150px] w-auto opacity-75"
            />
          </div>

          {/* Right grove */}
          <div className="absolute bottom-0 right-[-18px] hidden items-end lg:flex">
            <PixelChristmasTree
              variant="small"
              className="-mr-10 h-[30vh] max-h-[260px] min-h-[160px] w-auto opacity-75"
            />
            <PixelChristmasTree
              variant="main-right"
              className="h-[48vh] max-h-[440px] min-h-[270px] w-auto drop-shadow-[0_0_24px_rgba(16,185,129,0.22)]"
            />
          </div>
        </>
      )}

      {snowEnabled && <canvas ref={canvasRef} className="absolute inset-0" />}
      <div className="crt-scanlines absolute inset-0 opacity-24" />
    </div>
  );
}
