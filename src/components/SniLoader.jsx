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

  const renderGraphic = () => {
    switch (loader.anim) {
      case 'spin':
        return (
          <div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-[#C59B27]" style={{ animation: 'sniLdrSpin 0.8s linear infinite' }} />
        );
      case 'dual':
        return (
          <div className="relative w-10 h-10">
            <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-[#0F294A] border-b-[#0F294A]" style={{ animation: 'sniLdrSpin 0.9s linear infinite' }} />
            <div className="absolute inset-2 rounded-full border-3 border-transparent border-l-[#C59B27] border-r-[#C59B27]" style={{ animation: 'sniLdrSpinRev 0.65s linear infinite' }} />
          </div>
        );
      case 'orbit':
        return (
          <div className="w-10 h-10 rounded-full border-4 border-dashed border-[#0F294A]" style={{ animation: 'sniLdrSpin 1.6s linear infinite' }} />
        );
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
              <div
                key={i}
                className="rounded-sm"
                style={{ animation: `sniLdrBoxFill 1.1s ease-in-out ${i * 0.1}s infinite` }}
              />
            ))}
          </div>
        );
      case 'domino':
        return (
          <div className="flex items-end gap-1 h-8">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="w-2 h-6 rounded-sm bg-[#0F294A]"
                style={{ animation: `sniLdrBoxFill 0.9s ease-in-out ${i * 0.15}s infinite` }}
              />
            ))}
          </div>
        );
      case 'cube':
        return (
          <div className="w-8 h-8 rounded-lg bg-[#C59B27]" style={{ animation: 'sniLdrJump 0.8s ease-in-out infinite' }} />
        );
      case 'flip':
        return (
          <div className="w-8 h-8 rounded-md bg-[#0F294A]" style={{ animation: 'sniLdrFlipSq 1.2s infinite ease-in-out' }} />
        );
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
              <div
                key={i}
                className="w-1.5 h-8 rounded-full bg-[#0F294A]"
                style={{ animation: `sniLdrBar 0.8s ease-in-out ${i * 0.1}s infinite`, transformOrigin: 'bottom' }}
              />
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
          <div className="w-20 flex items-center justify-center overflow-hidden">
            <span className="text-2xl whitespace-nowrap" style={{ animation: 'sniLdrChase 1.2s linear infinite' }}>
              🐭💨🐱
            </span>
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
        return (
          <div className="w-10 h-10 bg-gradient-to-br from-[#0F294A] to-[#C59B27]" style={{ animation: 'sniLdrMorph 1.8s ease-in-out infinite' }} />
        );
      case 'jumpball':
        return (
          <span className="text-3xl inline-block" style={{ animation: 'sniLdrJump 0.65s ease-in-out infinite' }}>
            {loader.emoji}
          </span>
        );
      case 'sway':
        return (
          <span className="text-3xl inline-block" style={{ animation: 'sniLdrSway 1.1s ease-in-out infinite' }}>
            {loader.emoji}
          </span>
        );
      case 'wobble':
        return (
          <span className="text-3xl inline-block" style={{ animation: 'sniLdrWobble 0.8s ease-in-out infinite' }}>
            {loader.emoji}
          </span>
        );
      case 'bounce':
      case 'jump':
        return (
          <span className="text-3xl inline-block" style={{ animation: 'sniLdrBounce 0.7s ease-in-out infinite' }}>
            {loader.emoji}
          </span>
        );
      case 'heartbeat':
        return (
          <span className="text-3xl inline-block" style={{ animation: 'sniLdrHeart 1s ease-in-out infinite' }}>
            {loader.emoji}
          </span>
        );
      case 'twinkle':
        return (
          <span className="text-3xl inline-block" style={{ animation: 'sniLdrTwinkle 1s ease-in-out infinite' }}>
            {loader.emoji}
          </span>
        );
      case 'slowspin':
        return (
          <span className="text-3xl inline-block" style={{ animation: 'sniLdrSpin 2s linear infinite' }}>
            {loader.emoji}
          </span>
        );
      case 'flipicon':
        return (
          <span className="text-3xl inline-block" style={{ animation: 'sniLdrFlipIcon 1.5s ease-in-out infinite' }}>
            {loader.emoji}
          </span>
        );
      case 'flutter':
        return (
          <span className="text-3xl inline-block" style={{ animation: 'sniLdrFlutter 0.75s ease-in-out infinite' }}>
            {loader.emoji}
          </span>
        );
      case 'rocket':
        return (
          <span className="text-3xl inline-block" style={{ animation: 'sniLdrRocket 0.85s ease-in-out infinite' }}>
            {loader.emoji}
          </span>
        );
      case 'slide':
        return (
          <div className="w-16 flex justify-center overflow-hidden">
            <span className="text-3xl inline-block" style={{ animation: 'sniLdrSlide 1.4s ease-in-out infinite' }}>
              {loader.emoji}
            </span>
          </div>
        );
      case 'float':
      default:
        return (
          <span className="text-3xl inline-block" style={{ animation: 'sniLdrFloat 1.2s ease-in-out infinite' }}>
            {loader.emoji}
          </span>
        );
    }
  };

  return (
    <div className="flex flex-col items-center justify-center gap-2.5">
      <div
        className="flex items-center justify-center min-h-[44px]"
        style={scale !== 1 ? { transform: `scale(${scale})` } : undefined}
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
