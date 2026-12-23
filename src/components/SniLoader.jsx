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

// 3D Pixar/Disney CGI Sprite Mapping (ultra-realistic fur, glossy eyes, 11–29KB optimized JPEGs)
const SPRITE_BASE = '/loaders';
function getCartoonSprite(id = '', name = '') {
  const key = `${id} ${name}`.toLowerCase();
  if (key.includes('tom') || key.includes('jerry') || key.includes('cat')) return `${SPRITE_BASE}/tom-jerry.jpg`;
  if (key.includes('cheetah') || key.includes('lion') || key.includes('dog') || key.includes('puppy') || key.includes('bear') || key.includes('camel') || key.includes('horse') || key.includes('monkey') || key.includes('panda') || key.includes('elephant') || key.includes('turtle')) return `${SPRITE_BASE}/puppy.jpg`;
  if (key.includes('rabbit') || key.includes('bunny') || key.includes('kangaroo') || key.includes('penguin')) return `${SPRITE_BASE}/bunny.jpg`;
  if (key.includes('dino') || key.includes('ghost') || key.includes('witch')) return `${SPRITE_BASE}/dino.jpg`;
  if (key.includes('unicorn') || key.includes('dragon') || key.includes('sleigh') || key.includes('santa')) return `${SPRITE_BASE}/unicorn.jpg`;
  if (key.includes('car') || key.includes('train') || key.includes('truck') || key.includes('bike') || key.includes('skate') || key.includes('bicycle')) return `${SPRITE_BASE}/car.jpg`;
  if (key.includes('rocket') || key.includes('jet') || key.includes('plane') || key.includes('ufo') || key.includes('heli') || key.includes('comet') || key.includes('alien')) return `${SPRITE_BASE}/rocket.jpg`;
  if (key.includes('dove') || key.includes('eagle') || key.includes('bird') || key.includes('duck')) return `${SPRITE_BASE}/dove.jpg`;
  if (key.includes('butterfly') || key.includes('bee') || key.includes('bloom') || key.includes('flower')) return `${SPRITE_BASE}/butterfly.jpg`;
  if (key.includes('dolphin') || key.includes('shark') || key.includes('fish') || key.includes('boat') || key.includes('swim')) return `${SPRITE_BASE}/dolphin.jpg`;
  if (key.includes('superhero') || key.includes('ninja') || key.includes('runner') || key.includes('football') || key.includes('robot') || key.includes('joy') || key.includes('party') || key.includes('trophy')) return `${SPRITE_BASE}/superhero.jpg`;
  return `${SPRITE_BASE}/tom-jerry.jpg`;
}

// Real 3D Pixar-style CGI animated character scene (seamless multiply blend, bounce, tilt, shadow & dust!)
function CartoonSceneSvg({ id, name, size = 'md' }) {
  const src = getCartoonSprite(id, name);
  const isLarge = size === 'lg';
  const imgClass = isLarge
    ? 'h-24 sm:h-32 w-auto max-w-[340px] object-contain select-none pointer-events-none'
    : 'h-14 sm:h-16 w-auto max-w-[180px] object-contain select-none pointer-events-none';
  const isFlying = /rocket|jet|plane|ufo|heli|dove|eagle|bird|butterfly|bee|superhero|unicorn|dragon|comet|witch|santa/i.test(`${id} ${name}`);

  return (
    <div className="relative flex flex-col items-center justify-center">
      {/* Dust / speed sparkles behind running characters */}
      {!isFlying && (
        <div className="absolute -left-5 bottom-2 flex items-center gap-1 pointer-events-none" aria-hidden="true">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-300/70" style={{ animation: 'sniDustPuff 0.55s linear infinite' }} />
          <span className="w-2 h-2 rounded-full bg-amber-200/80" style={{ animation: 'sniDustPuff 0.55s linear 0.22s infinite' }} />
        </div>
      )}
      <div
        style={{
          animation: isFlying
            ? 'sniSvgWaveTrack 0.95s ease-in-out infinite'
            : 'sniSvgMidSprint 0.34s ease-in-out infinite',
          filter: 'drop-shadow(0 6px 10px rgba(15,41,74,0.16))',
        }}
      >
        <img
          src={src}
          alt={name || 'Loading'}
          className={imgClass}
          style={{ mixBlendMode: 'multiply' }}
          draggable={false}
          decoding="async"
          loading="eager"
        />
      </div>
      {/* Soft grounded shadow */}
      <div
        className={`rounded-full bg-slate-900/15 blur-[2px] -mt-1 ${isLarge ? 'w-32 h-2' : 'w-20 h-1.5'}`}
        aria-hidden="true"
      />
    </div>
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
              <CartoonSceneSvg id={loader.id} name={loader.name} size={size} />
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
          <div className="w-40 overflow-hidden">
            <div style={{ animation: 'sniSvgCrossCardLR 2.2s linear infinite' }}>
              <CartoonSceneSvg id="tom-jerry" name="tom and jerry" size={size} />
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
        return <img src={`${SPRITE_BASE}/butterfly.jpg`} alt={loader.name} className="w-12 h-12 object-contain" style={{ mixBlendMode: 'multiply', animation: 'sniLdrFlutter 0.75s ease-in-out infinite' }} />;
      case 'rocket':
        return <img src={`${SPRITE_BASE}/rocket.jpg`} alt={loader.name} className="w-12 h-12 object-contain" style={{ mixBlendMode: 'multiply', animation: 'sniLdrRocket 0.85s ease-in-out infinite' }} />;
      case 'slide':
        return (
          <div className="w-24 flex justify-center overflow-hidden">
            <img src={getCartoonSprite(loader.id, loader.name)} alt={loader.name} className="h-12 w-auto object-contain" style={{ mixBlendMode: 'multiply', animation: 'sniLdrSlide 1.4s ease-in-out infinite' }} />
          </div>
        );
      case 'jump':
        return <img src={getCartoonSprite(loader.id, loader.name)} alt={loader.name} className="h-12 w-auto object-contain" style={{ mixBlendMode: 'multiply', animation: 'sniLdrBounce 0.7s ease-in-out infinite' }} />;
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
