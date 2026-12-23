import { useState, useEffect } from 'react';
import { getLoaderById, getSavedLoaderId } from '../utils/loaderStyles';

const KEYFRAMES_CSS = `
@keyframes sniLdrSpin { to { transform: rotate(360deg); } }
@keyframes sniLdrSpinRev { to { transform: rotate(-360deg); } }
@keyframes sniLdrPulse { 0%, 100% { transform: scale(0.75); opacity: 0.45; } 50% { transform: scale(1.1); opacity: 1; } }
@keyframes sniLdrBounce { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
@keyframes sniLdrJump { 0%, 100% { transform: translateY(0) scaleY(0.92); } 45% { transform: translateY(-13px) scaleY(1.06); } }
@keyframes sniLdrSway { 0%, 100% { transform: rotate(-12deg); transform-origin: bottom center; } 50% { transform: rotate(12deg); transform-origin: bottom center; } }
@keyframes sniLdrWobble { 0%, 100% { transform: rotate(-10deg) scale(1); } 50% { transform: rotate(10deg) scale(1.08); } }
@keyframes sniLdrFloat { 0%, 100% { transform: translateY(2px); } 50% { transform: translateY(-6px); } }
@keyframes sniLdrSlide { 0% { transform: translateX(-18px); opacity: 0.4; } 50% { transform: translateX(18px); opacity: 1; } 100% { transform: translateX(-18px); opacity: 0.4; } }
@keyframes sniLdrChase { 0% { transform: translateX(-22px); } 100% { transform: translateX(22px); } }
@keyframes sniLdrHeart { 0%, 100% { transform: scale(1); } 25% { transform: scale(1.22); } 40% { transform: scale(0.96); } 60% { transform: scale(1.18); } }
@keyframes sniLdrTwinkle { 0%, 100% { opacity: 0.35; transform: scale(0.85); } 50% { opacity: 1; transform: scale(1.15); } }
@keyframes sniLdrFlutter { 0%, 100% { transform: scaleX(1) translateY(0); } 50% { transform: scaleX(0.55) translateY(-6px); } }
@keyframes sniLdrRocket { 0%, 100% { transform: translateY(6px) rotate(-45deg); } 50% { transform: translateY(-8px) rotate(-45deg); } }
@keyframes sniLdrFlipIcon { 0% { transform: rotate(0deg); } 50% { transform: rotate(180deg); } 100% { transform: rotate(360deg); } }
@keyframes sniLdrFlipSq { 0% { transform: perspective(120px) rotateX(0) rotateY(0); } 50% { transform: perspective(120px) rotateX(-180deg) rotateY(0); } 100% { transform: perspective(120px) rotateX(-180deg) rotateY(-180deg); } }
@keyframes sniLdrBoxFill { 0%, 100% { background: #e2e8f0; transform: scale(0.85); } 50% { background: #C59B27; transform: scale(1); } }
@keyframes sniLdrLineGo { 0% { transform: translateX(-100%); } 100% { transform: translateX(200%); } }
@keyframes sniLdrBar { 0%, 100% { transform: scaleY(0.35); } 50% { transform: scaleY(1); } }
@keyframes sniLdrDot { 0%, 80%, 100% { transform: scale(0.55); opacity: 0.4; } 40% { transform: scale(1); opacity: 1; } }
@keyframes sniLdrMorph { 0%, 100% { border-radius: 60% 40% 30% 70% / 60% 30% 70% 40%; transform: rotate(0deg); } 50% { border-radius: 30% 60% 70% 40% / 50% 60% 30% 60%; transform: rotate(180deg); } }
@keyframes sniLdrRipple { 0% { transform: scale(0.3); opacity: 1; } 100% { transform: scale(1.25); opacity: 0; } }

/* Full-screen real SVG cartoon motion */
@keyframes sniSvgCrossLR { 0% { transform: translateX(-18vw); } 100% { transform: translateX(108vw); } }
@keyframes sniSvgCrossRL { 0% { transform: translateX(108vw) scaleX(-1); } 100% { transform: translateX(-18vw) scaleX(-1); } }
@keyframes sniSvgCrossCardLR { 0% { transform: translateX(-95%); } 100% { transform: translateX(95%); } }
@keyframes sniSvgCrossCardRL { 0% { transform: translateX(95%) scaleX(-1); } 100% { transform: translateX(-95%) scaleX(-1); } }
@keyframes sniSvgHopTrack { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-16px); } }
@keyframes sniSvgWaveTrack { 0%, 100% { transform: translateY(6px) rotate(-3deg); } 50% { transform: translateY(-10px) rotate(3deg); } }
@keyframes sniSvgMidSprint { 0%, 100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-10px) scale(1.06); } }
@keyframes sniLegA { 0%, 100% { transform: rotate(-32deg); } 50% { transform: rotate(34deg); } }
@keyframes sniLegB { 0%, 100% { transform: rotate(34deg); } 50% { transform: rotate(-32deg); } }
@keyframes sniTailWag { 0%, 100% { transform: rotate(-18deg); } 50% { transform: rotate(22deg); } }
@keyframes sniWingFlap { 0%, 100% { transform: scaleY(1) rotate(0deg); } 50% { transform: scaleY(0.28) rotate(-8deg); } }
@keyframes sniWheelSpin { to { transform: rotate(360deg); } }
@keyframes sniDustPuff { 0% { transform: translateX(0) scale(0.5); opacity: 0.75; } 100% { transform: translateX(-28px) scale(1.6); opacity: 0; } }
@keyframes sniFlame { 0%, 100% { transform: scaleX(0.85); opacity: 0.9; } 50% { transform: scaleX(1.3); opacity: 1; } }
@keyframes sniRoadScroll { 0% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: -48; } }
`;

let stylesInjected = false;
function ensureLoaderKeyframes() {
  if (stylesInjected || typeof document === 'undefined') return;
  stylesInjected = true;
  if (document.getElementById('sni-loader-keyframes')) return;
  const el = document.createElement('style');
  el.id = 'sni-loader-keyframes';
  el.textContent = KEYFRAMES_CSS;
  document.head.appendChild(el);
}

// Crisp animated SVG Cartoon Scenes (running legs, spinning wheels, flapping wings, dust clouds!)
function CartoonSceneSvg({ id, name, anim }) {
  const key = `${id} ${name}`.toLowerCase();

  // 1. Real Tom & Jerry Running Chase SVG
  if (key.includes('tom') || key.includes('jerry') || key.includes('cat') || key.includes('dog') || key.includes('dino') || key.includes('lion') || key.includes('bear') || key.includes('cheetah')) {
    const isChasePair = key.includes('tom') || key.includes('jerry') || key.includes('dino') || key.includes('dog');
    return (
      <svg viewBox="0 0 180 68" className="w-36 sm:w-44 h-16 overflow-visible" aria-hidden="true">
        {/* Dust puffs trailing behind Tom */}
        <circle cx="14" cy="54" r="5" fill="#cbd5e1" style={{ animation: 'sniDustPuff 0.6s linear infinite' }} />
        <circle cx="24" cy="51" r="6" fill="#e2e8f0" style={{ animation: 'sniDustPuff 0.6s linear 0.25s infinite' }} />
        {/* Ground shadow */}
        <ellipse cx="48" cy="60" rx="22" ry="4" fill="rgba(15,41,74,0.22)" />
        {isChasePair && <ellipse cx="136" cy="60" rx="14" ry="3" fill="rgba(15,41,74,0.18)" />}

        {/* TOM / Chaser Cartoon Body */}
        <g style={{ animation: 'sniSvgMidSprint 0.34s ease-in-out infinite' }}>
          {/* Wagging tail */}
          <path d="M22 38 Q6 24 14 14" fill="none" stroke="#475569" strokeWidth="5" strokeLinecap="round" style={{ transformOrigin: '22px 38px', animation: 'sniTailWag 0.28s ease-in-out infinite' }} />
          {/* Back legs */}
          <line x1="36" y1="44" x2="26" y2="59" stroke="#334155" strokeWidth="5" strokeLinecap="round" style={{ transformOrigin: '36px 44px', animation: 'sniLegA 0.24s linear infinite' }} />
          <line x1="56" y1="44" x2="66" y2="59" stroke="#334155" strokeWidth="5" strokeLinecap="round" style={{ transformOrigin: '56px 44px', animation: 'sniLegB 0.24s linear infinite' }} />
          {/* Torso */}
          <ellipse cx="48" cy="39" rx="20" ry="11" fill="#64748b" />
          <ellipse cx="52" cy="41" rx="13" ry="6" fill="#e2e8f0" />
          {/* Head & Ears */}
          <circle cx="70" cy="28" r="12" fill="#64748b" />
          <polygon points="62,19 65,7 72,17" fill="#64748b" />
          <polygon points="71,18 77,8 80,20" fill="#64748b" />
          <circle cx="74" cy="26" r="3" fill="#fde047" />
          <circle cx="75" cy="26" r="1.4" fill="#0f172a" />
          <circle cx="81" cy="29" r="2.2" fill="#0f172a" />
          {/* Speed lines */}
          <line x1="4" y1="26" x2="18" y2="26" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" />
          <line x1="0" y1="34" x2="16" y2="34" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" />
        </g>

        {/* JERRY / Target Running Ahead */}
        {isChasePair && (
          <g style={{ animation: 'sniSvgMidSprint 0.26s ease-in-out 0.1s infinite' }}>
            <path d="M122 46 Q112 38 118 32" fill="none" stroke="#92400e" strokeWidth="2.5" strokeLinecap="round" style={{ transformOrigin: '122px 46px', animation: 'sniTailWag 0.2s ease-in-out infinite' }} />
            <line x1="130" y1="50" x2="124" y2="59" stroke="#78350f" strokeWidth="3" strokeLinecap="round" style={{ transformOrigin: '130px 50px', animation: 'sniLegB 0.18s linear infinite' }} />
            <line x1="140" y1="50" x2="147" y2="59" stroke="#78350f" strokeWidth="3" strokeLinecap="round" style={{ transformOrigin: '140px 50px', animation: 'sniLegA 0.18s linear infinite' }} />
            <ellipse cx="136" cy="46" rx="11" ry="7" fill="#b45309" />
            <circle cx="148" cy="41" r="6.5" fill="#b45309" />
            <circle cx="145" cy="34" r="4.5" fill="#d97706" />
            <circle cx="145" cy="34" r="2.2" fill="#fbcfe8" />
            <circle cx="151" cy="40" r="1.3" fill="#0f172a" />
            <circle cx="154.5" cy="42" r="1.6" fill="#0f172a" />
          </g>
        )}
      </svg>
    );
  }

  // 2. Real Animated Racing Car / Vehicle / Train / Bike
  if (key.includes('car') || key.includes('train') || key.includes('truck') || key.includes('bike') || key.includes('skate') || key.includes('bicycle')) {
    const bodyColor = key.includes('truck') ? '#dc2626' : key.includes('train') ? '#0F294A' : '#f59e0b';
    return (
      <svg viewBox="0 0 140 60" className="w-32 sm:w-40 h-14 overflow-visible" aria-hidden="true">
        <circle cx="12" cy="44" r="5" fill="#cbd5e1" style={{ animation: 'sniDustPuff 0.55s linear infinite' }} />
        <ellipse cx="70" cy="52" rx="44" ry="4" fill="rgba(15,41,74,0.22)" />
        {/* Headlight glow */}
        <polygon points="116,32 138,24 138,44" fill="rgba(253,224,71,0.35)" />
        <g style={{ animation: 'sniSvgMidSprint 0.22s ease-in-out infinite' }}>
          <path d="M24 38 L28 24 Q34 18 52 18 L84 18 Q98 18 106 28 L116 32 Q120 36 116 42 L26 42 Q20 42 24 38 Z" fill={bodyColor} />
          <path d="M46 21 L78 21 Q88 21 94 28 L42 28 Z" fill="#e0f2fe" />
          <rect x="26" y="34" width="88" height="3" rx="1.5" fill="rgba(255,255,255,0.65)" />
        </g>
        {/* Spinning wheels */}
        <g style={{ transformOrigin: '42px 44px', animation: 'sniWheelSpin 0.45s linear infinite' }}>
          <circle cx="42" cy="44" r="9" fill="#0f172a" />
          <circle cx="42" cy="44" r="4" fill="#cbd5e1" />
          <line x1="36" y1="44" x2="48" y2="44" stroke="#475569" strokeWidth="1.5" />
          <line x1="42" y1="38" x2="42" y2="50" stroke="#475569" strokeWidth="1.5" />
        </g>
        <g style={{ transformOrigin: '96px 44px', animation: 'sniWheelSpin 0.45s linear infinite' }}>
          <circle cx="96" cy="44" r="9" fill="#0f172a" />
          <circle cx="96" cy="44" r="4" fill="#cbd5e1" />
          <line x1="90" y1="44" x2="102" y2="44" stroke="#475569" strokeWidth="1.5" />
          <line x1="96" y1="38" x2="96" y2="50" stroke="#475569" strokeWidth="1.5" />
        </g>
      </svg>
    );
  }

  // 3. Real Flying Rocket / Jet / Airplane / UFO / Helicopter / Comet
  if (key.includes('rocket') || key.includes('jet') || key.includes('plane') || key.includes('ufo') || key.includes('heli') || key.includes('comet') || key.includes('superhero') || key.includes('witch')) {
    return (
      <svg viewBox="0 0 130 56" className="w-28 sm:w-36 h-14 overflow-visible" aria-hidden="true">
        {/* Animated thruster flame */}
        <polygon points="34,24 6,28 34,34" fill="#f97316" style={{ transformOrigin: '34px 29px', animation: 'sniFlame 0.16s ease-in-out infinite' }} />
        <polygon points="34,26 16,28 34,32" fill="#fde047" style={{ transformOrigin: '34px 29px', animation: 'sniFlame 0.14s ease-in-out infinite' }} />
        {/* Craft body */}
        <path d="M34 20 L84 20 Q114 20 120 28 Q114 36 84 36 L34 36 Z" fill="#0F294A" />
        <polygon points="48,20 34,8 62,20" fill="#C59B27" />
        <polygon points="48,36 34,48 62,36" fill="#C59B27" />
        <circle cx="88" cy="28" r="5" fill="#7dd3fc" stroke="#ffffff" strokeWidth="2" />
        {/* Contrail lines */}
        <line x1="0" y1="16" x2="22" y2="16" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" />
        <line x1="4" y1="42" x2="26" y2="42" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  // 4. Real Flapping Bird / Dove / Eagle / Butterfly / Bee / Dragon / Unicorn
  if (key.includes('bird') || key.includes('dove') || key.includes('eagle') || key.includes('butterfly') || key.includes('bee') || key.includes('dragon') || key.includes('unicorn') || key.includes('duck')) {
    const primary = key.includes('dove') ? '#f8fafc' : key.includes('bee') ? '#facc15' : key.includes('butterfly') ? '#8b5cf6' : '#0284c7';
    return (
      <svg viewBox="0 0 110 56" className="w-24 sm:w-32 h-14 overflow-visible" aria-hidden="true">
        <g style={{ transformOrigin: '54px 28px', animation: 'sniWingFlap 0.35s ease-in-out infinite' }}>
          <path d="M48 28 Q30 2 14 14 Q28 24 44 30 Z" fill={primary} stroke="#0F294A" strokeWidth="1.5" />
          <path d="M58 26 Q66 2 90 10 Q74 22 60 28 Z" fill={primary} stroke="#0F294A" strokeWidth="1.5" />
        </g>
        <ellipse cx="56" cy="32" rx="20" ry="9" fill={primary} stroke="#0F294A" strokeWidth="1.5" />
        <circle cx="78" cy="28" r="7" fill={primary} stroke="#0F294A" strokeWidth="1.5" />
        <polygon points="84,27 94,29 84,32" fill="#f59e0b" />
        <circle cx="80" cy="26.5" r="1.4" fill="#0f172a" />
      </svg>
    );
  }

  // 5. Real Swimming Fish / Shark / Dolphin / Boat
  if (key.includes('fish') || key.includes('shark') || key.includes('dolphin') || key.includes('boat') || key.includes('swim') || key.includes('penguin')) {
    return (
      <svg viewBox="0 0 120 56" className="w-28 sm:w-36 h-14 overflow-visible" aria-hidden="true">
        <path d="M22 28 L6 16 L12 28 L6 40 Z" fill="#0284c7" style={{ transformOrigin: '22px 28px', animation: 'sniTailWag 0.3s ease-in-out infinite' }} />
        <ellipse cx="58" cy="28" rx="34" ry="15" fill="#0ea5e9" />
        <path d="M54 13 Q64 2 72 15 Z" fill="#0284c7" />
        <ellipse cx="64" cy="34" rx="20" ry="6" fill="#e0f2fe" />
        <circle cx="80" cy="24" r="2.2" fill="#0f172a" />
        <circle cx="102" cy="18" r="3" fill="#7dd3fc" style={{ animation: 'sniDustPuff 0.7s ease-out infinite' }} />
        <circle cx="108" cy="28" r="2.5" fill="#bae6fd" style={{ animation: 'sniDustPuff 0.7s ease-out 0.25s infinite' }} />
      </svg>
    );
  }

  // 6. Default Real Articulated Cartoon Runner (Rabbit, Ninja, Robot, Runner, Kangaroo, Horse, etc.)
  return (
    <svg viewBox="0 0 90 64" className="w-24 sm:w-28 h-14 overflow-visible" aria-hidden="true">
      <circle cx="18" cy="54" r="4.5" fill="#cbd5e1" style={{ animation: 'sniDustPuff 0.5s linear infinite' }} />
      <ellipse cx="44" cy="58" rx="18" ry="3.5" fill="rgba(15,41,74,0.22)" />
      <g style={{ animation: 'sniSvgMidSprint 0.3s ease-in-out infinite' }}>
        {/* Back leg & arm */}
        <line x1="42" y1="36" x2="28" y2="55" stroke="#0F294A" strokeWidth="5.5" strokeLinecap="round" style={{ transformOrigin: '42px 36px', animation: 'sniLegA 0.26s linear infinite' }} />
        <line x1="44" y1="26" x2="58" y2="34" stroke="#C59B27" strokeWidth="4.5" strokeLinecap="round" style={{ transformOrigin: '44px 26px', animation: 'sniLegB 0.26s linear infinite' }} />
        {/* Torso */}
        <line x1="40" y1="36" x2="46" y2="20" stroke="#0F294A" strokeWidth="7.5" strokeLinecap="round" />
        {/* Front leg & arm */}
        <line x1="42" y1="36" x2="56" y2="55" stroke="#1e3a8a" strokeWidth="5.5" strokeLinecap="round" style={{ transformOrigin: '42px 36px', animation: 'sniLegB 0.26s linear infinite' }} />
        <line x1="46" y1="24" x2="32" y2="34" stroke="#f59e0b" strokeWidth="4.5" strokeLinecap="round" style={{ transformOrigin: '46px 24px', animation: 'sniLegA 0.26s linear infinite' }} />
        {/* Head */}
        <circle cx="50" cy="12" r="8" fill="#f59e0b" />
        <circle cx="53" cy="10.5" r="1.3" fill="#0f172a" />
        {/* Flowing cape */}
        <path d="M44 21 Q22 18 10 28 Q26 28 40 27 Z" fill="#dc2626" style={{ transformOrigin: '44px 22px', animation: 'sniTailWag 0.26s ease-in-out infinite' }} />
      </g>
    </svg>
  );
}

export default function SniLoader({ styleId: propStyleId = null, label = '', size = 'md' }) {
  ensureLoaderKeyframes();
  const [savedId, setSavedId] = useState(() => getSavedLoaderId());

  useEffect(() => {
    if (propStyleId) return undefined;
    const onChange = (ev) => {
      if (ev?.detail) setSavedId(ev.detail);
    };
    window.addEventListener('sni-loader-style-changed', onChange);
    return () => window.removeEventListener('sni-loader-style-changed', onChange);
  }, [propStyleId]);

  const loader = getLoaderById(propStyleId || savedId);
  const scale = size === 'sm' ? 0.72 : size === 'lg' ? 1.25 : 1;
  const is5d = loader.anim?.startsWith('5d-');

  const renderGraphic = () => {
    if (is5d) {
      const isFullScreen = size === 'lg';
      const isReverse = loader.anim === '5d-rl' || loader.anim === '5d-wave-rl';
      const isMiddle = loader.anim === '5d-mid';
      const isHop = loader.anim === '5d-hop-lr';
      const isWave = loader.anim === '5d-wave-lr' || loader.anim === '5d-wave-rl';

      const travelAnim = isMiddle
        ? 'sniSvgMidSprint 0.9s ease-in-out infinite'
        : isFullScreen
        ? isReverse
          ? 'sniSvgCrossRL 3.4s linear infinite'
          : 'sniSvgCrossLR 3.4s linear infinite'
        : isReverse
        ? 'sniSvgCrossCardRL 2.8s linear infinite'
        : 'sniSvgCrossCardLR 2.8s linear infinite';

      const innerAnim = isHop
        ? 'sniSvgHopTrack 0.7s ease-in-out infinite'
        : isWave
        ? 'sniSvgWaveTrack 1.1s ease-in-out infinite'
        : 'none';

      return (
        <div
          className={`relative w-full overflow-hidden flex items-center ${
            isFullScreen ? 'h-28 w-screen max-w-none' : 'h-16'
          }`}
          style={{ perspective: '700px' }}
        >
          {/* Moving road / sky horizon line */}
          <svg
            className="absolute inset-x-0 bottom-2 w-full h-2 pointer-events-none"
            preserveAspectRatio="none"
          >
            <line
              x1="0"
              y1="4"
              x2="100%"
              y2="4"
              stroke="#C59B27"
              strokeWidth="2"
              strokeDasharray="16 16"
              strokeOpacity="0.55"
              style={{ animation: 'sniRoadScroll 0.8s linear infinite' }}
            />
          </svg>
          <div
            className={isMiddle ? 'w-full flex justify-center' : 'absolute left-0 top-1/2 -translate-y-1/2'}
            style={{ animation: travelAnim }}
          >
            <div style={{ animation: innerAnim }}>
              <CartoonSceneSvg id={loader.id} name={loader.name} anim={loader.anim} />
            </div>
          </div>
        </div>
      );
    }

    switch (loader.anim) {
      case 'spin':
        return <div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-[#C59B27]" style={{ animation: 'sniLdrSpin 0.8s linear infinite' }} />;
      case 'dual':
        return (
          <div className="relative w-10 h-10">
            <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-[#0F294A] border-b-[#0F294A]" style={{ animation: 'sniLdrSpin 0.9s linear infinite' }} />
            <div className="absolute inset-2 rounded-full border-3 border-transparent border-l-[#C59B27] border-r-[#C59B27]" style={{ animation: 'sniLdrSpinRev 0.65s linear infinite' }} />
          </div>
        );
      case 'orbit':
        return <div className="w-10 h-10 rounded-full border-4 border-dashed border-[#0F294A]" style={{ animation: 'sniLdrSpin 1.6s linear infinite' }} />;
      case 'ripple':
        return (
          <div className="relative w-10 h-10 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full border-3 border-[#C59B27]" style={{ animation: 'sniLdrRipple 1.2s ease-out infinite' }} />
            <div className="w-3.5 h-3.5 rounded-full bg-[#0F294A]" />
          </div>
        );
      case 'boxes':
        return (
          <div className="grid grid-cols-3 gap-1 w-10 h-10">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="rounded-sm" style={{ animation: `sniLdrBoxFill 1.1s ease-in-out ${i * 0.1}s infinite` }} />
            ))}
          </div>
        );
      case 'domino':
        return (
          <div className="flex items-end gap-1 h-8">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="w-2 h-6 rounded-sm bg-[#0F294A]" style={{ animation: `sniLdrBoxFill 0.9s ease-in-out ${i * 0.15}s infinite` }} />
            ))}
          </div>
        );
      case 'cube':
        return <div className="w-8 h-8 rounded-lg bg-[#C59B27]" style={{ animation: 'sniLdrJump 0.8s ease-in-out infinite' }} />;
      case 'flip':
        return <div className="w-8 h-8 rounded-md bg-[#0F294A]" style={{ animation: 'sniLdrFlipSq 1.2s infinite ease-in-out' }} />;
      case 'lines':
        return (
          <div className="w-16 h-2 rounded-full bg-slate-200 overflow-hidden relative">
            <div className="absolute inset-y-0 left-0 w-1/2 rounded-full bg-[#C59B27]" style={{ animation: 'sniLdrLineGo 1.05s ease-in-out infinite' }} />
          </div>
        );
      case 'bars':
        return (
          <div className="flex items-end gap-1 h-9">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="w-1.5 h-8 rounded-full bg-[#0F294A]" style={{ animation: `sniLdrBar 0.8s ease-in-out ${i * 0.1}s infinite`, transformOrigin: 'bottom' }} />
            ))}
          </div>
        );
      case 'wave':
        return (
          <div className="w-16 space-y-1.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-1.5 rounded-full bg-slate-200 overflow-hidden relative">
                <div className="absolute inset-y-0 left-0 w-2/5 rounded-full bg-[#0F294A]" style={{ animation: `sniLdrLineGo 1.1s ease-in-out ${i * 0.2}s infinite` }} />
              </div>
            ))}
          </div>
        );
      case 'radar':
        return (
          <div className="relative w-10 h-10 rounded-full border-2 border-[#0F294A]/30 flex items-center justify-center overflow-hidden">
            <div className="w-full h-0.5 bg-[#C59B27]" style={{ animation: 'sniLdrSpin 1.1s linear infinite' }} />
          </div>
        );
      case 'chase':
        return (
          <div className="w-36 overflow-hidden">
            <div style={{ animation: 'sniSvgCrossCardLR 2.2s linear infinite' }}>
              <CartoonSceneSvg id="tom-jerry" name="tom and jerry" anim="chase" />
            </div>
          </div>
        );
      case 'pacman':
        return (
          <div className="flex items-center gap-1.5">
            <span className="text-2xl text-amber-500 font-black" style={{ animation: 'sniLdrWobble 0.45s ease-in-out infinite' }}>ᗧ</span>
            {[0, 1, 2].map((i) => (
              <span key={i} className="w-2 h-2 rounded-full bg-[#0F294A]" style={{ animation: `sniLdrDot 0.9s ease-in-out ${i * 0.15}s infinite` }} />
            ))}
          </div>
        );
      case 'dots':
        return (
          <div className="flex items-center gap-1.5">
            {[0, 1, 2].map((i) => (
              <span key={i} className="w-3 h-3 rounded-full bg-[#0F294A]" style={{ animation: `sniLdrDot 1s ease-in-out ${i * 0.18}s infinite` }} />
            ))}
          </div>
        );
      case 'cradle':
        return (
          <div className="flex items-center gap-1">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="w-2.5 h-2.5 rounded-full bg-[#C59B27]" style={{ animation: `sniLdrBounce 0.7s ease-in-out ${i * 0.14}s infinite` }} />
            ))}
          </div>
        );
      case 'morph':
        return <div className="w-10 h-10 bg-gradient-to-br from-[#0F294A] to-[#C59B27]" style={{ animation: 'sniLdrMorph 1.8s ease-in-out infinite' }} />;
      case 'jumpball':
        return <span className="text-3xl inline-block" style={{ animation: 'sniLdrJump 0.65s ease-in-out infinite' }}>{loader.emoji}</span>;
      case 'sway':
        return <span className="text-3xl inline-block" style={{ animation: 'sniLdrSway 1.1s ease-in-out infinite' }}>{loader.emoji}</span>;
      case 'wobble':
        return <span className="text-3xl inline-block" style={{ animation: 'sniLdrWobble 0.8s ease-in-out infinite' }}>{loader.emoji}</span>;
      case 'bounce':
      case 'jump':
        return <span className="text-3xl inline-block" style={{ animation: 'sniLdrBounce 0.7s ease-in-out infinite' }}>{loader.emoji}</span>;
      case 'heartbeat':
        return <span className="text-3xl inline-block" style={{ animation: 'sniLdrHeart 1s ease-in-out infinite' }}>{loader.emoji}</span>;
      case 'twinkle':
        return <span className="text-3xl inline-block" style={{ animation: 'sniLdrTwinkle 1s ease-in-out infinite' }}>{loader.emoji}</span>;
      case 'slowspin':
        return <span className="text-3xl inline-block" style={{ animation: 'sniLdrSpin 2s linear infinite' }}>{loader.emoji}</span>;
      case 'flipicon':
        return <span className="text-3xl inline-block" style={{ animation: 'sniLdrFlipIcon 1.5s ease-in-out infinite' }}>{loader.emoji}</span>;
      case 'flutter':
        return <span className="text-3xl inline-block" style={{ animation: 'sniLdrFlutter 0.75s ease-in-out infinite' }}>{loader.emoji}</span>;
      case 'rocket':
        return <span className="text-3xl inline-block" style={{ animation: 'sniLdrRocket 0.85s ease-in-out infinite' }}>{loader.emoji}</span>;
      case 'slide':
        return (
          <div className="w-16 flex justify-center overflow-hidden">
            <span className="text-3xl inline-block" style={{ animation: 'sniLdrSlide 1.4s ease-in-out infinite' }}>{loader.emoji}</span>
          </div>
        );
      case 'float':
      default:
        return <span className="text-3xl inline-block" style={{ animation: 'sniLdrFloat 1.2s ease-in-out infinite' }}>{loader.emoji}</span>;
    }
  };

  return (
    <div className={`flex flex-col items-center justify-center gap-2.5 ${is5d ? 'w-full' : ''}`}>
      <div
        className={`flex items-center justify-center min-h-[44px] ${is5d ? 'w-full' : ''}`}
        style={!is5d && scale !== 1 ? { transform: `scale(${scale})` } : undefined}
      >
        {renderGraphic()}
      </div>
      {label && (
        <p className="text-xs uppercase tracking-wider font-semibold text-slate-500">
          {label}
        </p>
      )}
    </div>
  );
}
