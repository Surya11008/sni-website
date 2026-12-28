import { useEffect, useRef, useState, useCallback } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { playIntroSound, stopIntroSound } from '../utils/introAudio';

const INTRO_STYLES = `
@keyframes sniCineRaySpin {
  from { transform: translate(-50%, -50%) rotate(0deg); }
  to { transform: translate(-50%, -50%) rotate(360deg); }
}

@keyframes sniCineLogoEnter {
  0% {
    opacity: 0;
    transform: perspective(900px) scale(0.58) translateY(18px) rotateX(10deg);
    filter: blur(14px) brightness(1.6) drop-shadow(0 0 0 rgba(244, 185, 66, 0));
  }
  42% {
    opacity: 1;
    transform: perspective(900px) scale(1.03) translateY(-2px) rotateX(0deg);
    filter: blur(0px) brightness(1.18) drop-shadow(0 0 38px rgba(244, 185, 66, 0.52));
  }
  100% {
    opacity: 1;
    transform: perspective(900px) scale(1) translateY(0) rotateX(0deg);
    filter: blur(0px) brightness(1.04) drop-shadow(0 0 28px rgba(244, 185, 66, 0.36));
  }
}

@keyframes sniCineLogoSheen {
  0% { transform: translateX(-140%) skewX(-24deg); opacity: 0; }
  12% { opacity: 0.95; }
  68% { opacity: 0.95; }
  100% { transform: translateX(160%) skewX(-24deg); opacity: 0; }
}

@keyframes sniCineAuraPulse {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(0.55); }
  35% { opacity: 0.85; transform: translate(-50%, -50%) scale(1.02); }
  100% { opacity: 0.42; transform: translate(-50%, -50%) scale(1.28); }
}

@keyframes sniCineShockwave {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(0.42); border-width: 2.5px; }
  20% { opacity: 0.72; }
  100% { opacity: 0; transform: translate(-50%, -50%) scale(2.35); border-width: 1px; }
}

@keyframes sniCineFlareSweep {
  0% { opacity: 0; transform: translate(-50%, -50%) scaleX(0.05); }
  28% { opacity: 1; transform: translate(-50%, -50%) scaleX(1.1); }
  65% { opacity: 0.55; transform: translate(-50%, -50%) scaleX(1.4); }
  100% { opacity: 0; transform: translate(-50%, -50%) scaleX(1.85); }
}

@keyframes sniCineLetterIn {
  0% {
    opacity: 0;
    transform: translateY(105%) scale(0.9);
    filter: blur(8px) brightness(1.8);
  }
  55% {
    opacity: 1;
    transform: translateY(-4%) scale(1.02);
    filter: blur(0px) brightness(1.22);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
    filter: blur(0px) brightness(1);
  }
}

@keyframes sniCineTrackSettle {
  0% { gap: 0.5em; }
  100% { gap: 0.2em; }
}

@keyframes sniCineTitleShimmer {
  0% { background-position: 180% 50%; }
  100% { background-position: -80% 50%; }
}

@keyframes sniCineLineDraw {
  0% { opacity: 0; transform: scaleX(0); }
  30% { opacity: 1; }
  100% { opacity: 0.85; transform: scaleX(1); }
}

@keyframes sniCineDiamondPop {
  0% { opacity: 0; transform: rotate(45deg) scale(0); }
  55% { opacity: 1; transform: rotate(45deg) scale(1.3); }
  100% { opacity: 0.95; transform: rotate(45deg) scale(1); }
}

@keyframes sniCineTaglineIn {
  0% {
    opacity: 0;
    transform: translateY(14px);
    letter-spacing: 0.52em;
    filter: blur(4px);
  }
  100% {
    opacity: 0.9;
    transform: translateY(0);
    letter-spacing: 0.28em;
    filter: blur(0px);
  }
}

@keyframes sniCineProgress {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}

.sni-cine-gold-text {
  background: linear-gradient(
    110deg,
    #b6841c 0%,
    #f6d475 24%,
    #fff7d6 44%,
    #d4a234 56%,
    #fce397 74%,
    #a97614 100%
  );
  background-size: 260% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 6px 26px rgba(212, 162, 52, 0.34)) drop-shadow(0 2px 6px rgba(0, 0, 0, 0.75));
}

.sni-cine-grain {
  background-image: radial-gradient(rgba(255, 240, 200, 0.08) 1px, transparent 0);
  background-size: 3px 3px;
}

.sni-cine-letterbox-bar {
  height: clamp(28px, 6.8vh, 66px);
  transition: transform 760ms cubic-bezier(0.7, 0, 0.2, 1);
}

.sni-cine-logo-sheen-mask {
  -webkit-mask-image: url('/logo.png');
  mask-image: url('/logo.png');
  -webkit-mask-size: contain;
  mask-size: contain;
  -webkit-mask-position: center;
  mask-position: center;
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
}

@media (prefers-reduced-motion: reduce) {
  .sni-cine-motion {
    animation: none !important;
    transition-duration: 280ms !important;
  }
}
`;

function shouldAutoPlayIntro() {
  if (typeof window === 'undefined') return false;
  try {
    // Skip when embedded inside an iframe (e.g. ecosystem preview panes)
    if (window.self !== window.top) return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get('embed') === '1' || params.get('nointro') === '1') return false;
    const path = (window.location.pathname || '').toLowerCase();
    if (/^\/(signin|login|auth|join)(\.html)?\/?$/.test(path)) return false;
    return true;
  } catch {
    return false;
  }
}

const REOPEN_MIN_HIDDEN_MS = 2000;

export default function CinematicIntro() {
  const [visible, setVisible] = useState(() => shouldAutoPlayIntro());
  const [exiting, setExiting] = useState(false);
  const [playKey, setPlayKey] = useState(0);
  const [soundState, setSoundState] = useState('idle'); // 'idle' | 'playing' | 'blocked' | 'muted'
  const canvasRef = useRef(null);
  const timersRef = useRef([]);
  const exitingRef = useRef(false);
  const mutedRef = useRef(false);
  const soundStateRef = useRef('idle');
  const hiddenAtRef = useRef(0);
  const filePickerGraceRef = useRef(0);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => clearTimeout(id));
    timersRef.current = [];
  }, []);

  const triggerExit = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    stopIntroSound({ fadeMs: 420 });
    setExiting(true);
    const doneId = setTimeout(() => {
      exitingRef.current = false;
      setVisible(false);
      setExiting(false);
    }, 820);
    timersRef.current.push(doneId);
  }, []);

  const updateSoundState = useCallback((next) => {
    soundStateRef.current = next;
    setSoundState(next);
  }, []);

  const startSound = useCallback(async () => {
    if (mutedRef.current) {
      updateSoundState('muted');
      return;
    }
    const res = await playIntroSound();
    if (res?.state === 'playing') {
      updateSoundState('playing');
    } else if (res?.state === 'blocked') {
      updateSoundState('blocked');
    } else {
      updateSoundState('unsupported');
    }
  }, [updateSoundState]);

  const toggleSound = useCallback(async (e) => {
    e.stopPropagation();
    if (soundStateRef.current === 'playing') {
      mutedRef.current = true;
      stopIntroSound({ fadeMs: 140 });
      updateSoundState('muted');
      return;
    }
    mutedRef.current = false;
    await startSound();
  }, [startSound, updateSoundState]);

  const replayIntro = useCallback(() => {
    if (!shouldAutoPlayIntro()) return;
    clearTimers();
    stopIntroSound({ fadeMs: 60 });
    exitingRef.current = false;
    mutedRef.current = false;
    setExiting(false);
    updateSoundState('idle');
    setPlayKey((k) => k + 1);
    setVisible(true);
  }, [clearTimers, updateSoundState]);

  // Expose helper for preview/testing without cluttering navigation chrome
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    window.__SNI_PLAY_INTRO__ = replayIntro;
    return () => {
      if (window.__SNI_PLAY_INTRO__ === replayIntro) {
        delete window.__SNI_PLAY_INTRO__;
      }
    };
  }, [replayIntro]);

  // Replay intro EVERY time the user reopens/returns to the app (PWA resume, tab return, bfcache)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    // Avoid interrupting OS file upload pickers
    const onPointerClick = (e) => {
      const target = e.target;
      if (
        target instanceof HTMLInputElement &&
        target.type === 'file'
      ) {
        filePickerGraceRef.current = Date.now() + 20000;
      } else if (target && typeof target.closest === 'function') {
        const label = target.closest('label');
        if (label && label.querySelector && label.querySelector('input[type="file"]')) {
          filePickerGraceRef.current = Date.now() + 20000;
        }
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
        stopIntroSound({ fadeMs: 120 });
      } else if (document.visibilityState === 'visible') {
        const hiddenFor = hiddenAtRef.current ? Date.now() - hiddenAtRef.current : 0;
        hiddenAtRef.current = 0;
        if (Date.now() < filePickerGraceRef.current) return;
        if (window.__SNI_SKIP_NEXT_INTRO_REPLAY__) {
          window.__SNI_SKIP_NEXT_INTRO_REPLAY__ = false;
          return;
        }
        if (hiddenFor >= REOPEN_MIN_HIDDEN_MS) {
          replayIntro();
        }
      }
    };

    const onPageShow = (e) => {
      if (e.persisted) {
        replayIntro();
      }
    };

    document.addEventListener('click', onPointerClick, true);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pageshow', onPageShow);

    return () => {
      document.removeEventListener('click', onPointerClick, true);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [replayIntro]);

  // Main timeline: ~3.25s theatrical reveal with synchronized Web Audio soundtrack, then ~0.82s dissolve
  useEffect(() => {
    if (!visible) return undefined;
    clearTimers();
    exitingRef.current = false;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

    const exitAt = prefersReduced ? 650 : 3250;
    const exitId = setTimeout(triggerExit, exitAt);
    timersRef.current.push(exitId);

    let active = true;
    const kickOffSound = () => {
      if (mutedRef.current || exitingRef.current || !active) return;
      playIntroSound().then((res) => {
        if (!active || exitingRef.current || mutedRef.current) return;
        if (res?.state === 'playing') {
          updateSoundState('playing');
        } else if (res?.state === 'blocked') {
          updateSoundState('blocked');
        } else {
          updateSoundState('unsupported');
        }
      });
    };

    // Attempt autoplay immediately on every launch
    kickOffSound();

    // If the browser blocks autoplay until first gesture, unlock sound immediately on first touch/click/key
    const onUnlockGesture = (e) => {
      if (mutedRef.current || exitingRef.current || soundStateRef.current === 'playing') return;
      const target = e.target;
      if (
        target &&
        typeof target.closest === 'function' &&
        (target.closest('[data-sni-intro-sound-btn="true"]') ||
          target.closest('[data-sni-intro-skip-btn="true"]'))
      ) {
        return;
      }
      kickOffSound();
    };
    window.addEventListener('pointerdown', onUnlockGesture, { once: true, capture: true });
    window.addEventListener('touchstart', onUnlockGesture, { once: true, capture: true });

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        triggerExit();
      } else if (!mutedRef.current && !exitingRef.current && soundStateRef.current !== 'playing') {
        kickOffSound();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      active = false;
      clearTimers();
      stopIntroSound({ fadeMs: 120 });
      window.removeEventListener('pointerdown', onUnlockGesture, { capture: true });
      window.removeEventListener('touchstart', onUnlockGesture, { capture: true });
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [visible, playKey, clearTimers, triggerExit, updateSoundState]);

  // Golden embers & atmospheric cinema bokeh particles on GPU-friendly canvas
  useEffect(() => {
    if (!visible) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (prefersReduced) return undefined;

    let rafId = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const count = Math.min(72, Math.max(38, Math.floor(window.innerWidth / 22)));
    const particles = Array.from({ length: count }, (_, i) => {
      const isBokeh = i % 9 === 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: isBokeh ? 10 + Math.random() * 26 : 0.8 + Math.random() * 2.4,
        vy: isBokeh ? -(0.12 + Math.random() * 0.25) : -(0.28 + Math.random() * 0.65),
        vx: (Math.random() - 0.5) * 0.22,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.015 + Math.random() * 0.03,
        baseAlpha: isBokeh ? 0.035 + Math.random() * 0.055 : 0.25 + Math.random() * 0.62,
        isBokeh,
        hue: Math.random() > 0.28 ? '244, 198, 86' : '255, 244, 210',
      };
    });

    let frame = 0;
    const render = () => {
      frame += 1;
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.y += p.vy;
        p.x += p.vx + Math.sin(frame * 0.012 + p.phase) * 0.16;

        if (p.y < -40) {
          p.y = height + 30;
          p.x = Math.random() * width;
        }
        if (p.x < -40) p.x = width + 30;
        if (p.x > width + 40) p.x = -30;

        const twinkle = 0.55 + 0.45 * Math.sin(frame * p.twinkleSpeed + p.phase);
        const alpha = p.baseAlpha * twinkle;

        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * (p.isBokeh ? 1.4 : 2.8));
        grad.addColorStop(0, `rgba(${p.hue}, ${alpha.toFixed(3)})`);
        grad.addColorStop(0.45, `rgba(${p.hue}, ${(alpha * 0.35).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${p.hue}, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (p.isBokeh ? 1.4 : 2.8), 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [visible, playKey]);

  if (!visible) return null;

  return (
    <div
      key={playKey}
      role="presentation"
      aria-label="SNI cinematic opening intro"
      className={`fixed inset-0 z-[9990] flex flex-col items-center justify-center overflow-hidden select-none transition-opacity duration-[780ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
      }`}
      style={{
        background:
          'radial-gradient(circle at 50% 46%, #0f2c58 0%, #071936 38%, #030916 74%, #010308 100%)',
      }}
    >
      <style>{INTRO_STYLES}</style>

      {/* Volumetric Rotating Golden Light Rays */}
      <div
        aria-hidden="true"
        className="sni-cine-motion absolute left-1/2 top-1/2 w-[170vmax] h-[170vmax] pointer-events-none opacity-[0.16]"
        style={{
          background:
            'conic-gradient(from 0deg, transparent 0deg, rgba(244,198,86,0.45) 14deg, transparent 34deg, transparent 78deg, rgba(255,236,179,0.28) 92deg, transparent 114deg, transparent 168deg, rgba(244,198,86,0.42) 184deg, transparent 206deg, transparent 255deg, rgba(255,236,179,0.3) 272deg, transparent 294deg, transparent 360deg)',
          animation: 'sniCineRaySpin 28s linear infinite',
          maskImage: 'radial-gradient(circle at center, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.28) 38%, transparent 66%)',
          WebkitMaskImage: 'radial-gradient(circle at center, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.28) 38%, transparent 66%)',
        }}
      />

      {/* Ambient Film Grain & Deep Theatre Vignette */}
      <div aria-hidden="true" className="sni-cine-grain absolute inset-0 pointer-events-none opacity-40" />
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 32%, rgba(0,0,0,0.68) 100%)',
        }}
      />

      {/* Golden Embers & Bokeh Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      {/* Main Theatrical Title Stage (gentle push-in on exit like a cinema zoom reveal) */}
      <div
        className="relative z-10 flex flex-col items-center justify-center px-6 text-center transition-transform duration-[800ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          transform: exiting ? 'scale(1.12) translateY(-6px)' : 'scale(1) translateY(0)',
        }}
      >
        {/* Expanding Golden Shockwave Ring */}
        <div
          aria-hidden="true"
          className="sni-cine-motion absolute left-1/2 top-[34%] w-40 h-40 sm:w-52 sm:h-52 rounded-full border border-amber-300/60 pointer-events-none"
          style={{
            animation: 'sniCineShockwave 1.55s cubic-bezier(0.16, 1, 0.3, 1) 0.42s both',
          }}
        />

        {/* Golden Crest Aura Bloom */}
        <div
          aria-hidden="true"
          className="sni-cine-motion absolute left-1/2 top-[34%] w-56 h-56 sm:w-80 sm:h-80 rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(244,198,86,0.42) 0%, rgba(197,155,39,0.16) 42%, transparent 72%)',
            animation: 'sniCineAuraPulse 2.4s ease-out 0.12s both',
          }}
        />

        {/* Anamorphic Horizontal Golden Lens Flare */}
        <div
          aria-hidden="true"
          className="sni-cine-motion absolute left-1/2 top-[61%] w-[92vw] max-w-[920px] h-[2px] pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(244,198,86,0.3) 20%, rgba(255,248,214,0.98) 50%, rgba(244,198,86,0.3) 80%, transparent 100%)',
            boxShadow: '0 0 18px 3px rgba(244,198,86,0.52), 0 0 54px 8px rgba(197,155,39,0.28)',
            animation: 'sniCineFlareSweep 1.65s cubic-bezier(0.22, 1, 0.36, 1) 0.85s both',
          }}
        />

        {/* SNI Golden Crown & Laurel Wreath Emblem */}
        <div
          className="sni-cine-motion relative w-28 h-28 sm:w-36 sm:h-36 md:w-44 md:h-44 mb-4 sm:mb-5"
          style={{
            animation: 'sniCineLogoEnter 1.25s cubic-bezier(0.16, 1, 0.3, 1) 0.08s both',
          }}
        >
          <img
            src="/logo.png"
            alt="SNI"
            className="w-full h-full object-contain select-none"
            draggable={false}
          />
          {/* Specular gold glint sweep clipped strictly to the logo silhouette */}
          <div
            aria-hidden="true"
            className="sni-cine-logo-sheen-mask absolute inset-0 overflow-hidden pointer-events-none"
          >
            <div
              className="sni-cine-motion absolute -top-6 bottom-0 w-1/2"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(255,250,224,0.95) 50%, transparent 100%)',
                animation: 'sniCineLogoSheen 1.15s ease-in-out 0.92s both',
              }}
            />
          </div>
        </div>

        {/* Monumental Theatrical Title: S N I */}
        <div className="overflow-hidden py-2">
          <h1
            aria-label="SNI"
            className="font-black text-5xl sm:text-7xl md:text-8xl leading-none flex items-center justify-center"
            style={{
              fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
            }}
          >
            <span
              className="sni-cine-motion flex items-center justify-center"
              style={{ animation: 'sniCineTrackSettle 1.35s cubic-bezier(0.16, 1, 0.3, 1) 0.88s both' }}
            >
              {['S', 'N', 'I'].map((char, idx) => (
                <span
                  key={char}
                  className="sni-cine-motion sni-cine-gold-text inline-block"
                  style={{
                    animation: `sniCineLetterIn 0.82s cubic-bezier(0.16, 1, 0.3, 1) ${0.86 + idx * 0.14}s both, sniCineTitleShimmer 2.4s ease-in-out ${1.08 + idx * 0.12}s both`,
                  }}
                >
                  {char}
                </span>
              ))}
            </span>
          </h1>
        </div>

        {/* Ornamental Golden Horizon Divider */}
        <div className="flex items-center justify-center gap-3 mt-3 sm:mt-4 w-56 sm:w-80">
          <span
            aria-hidden="true"
            className="sni-cine-motion flex-1 h-[1px] origin-right"
            style={{
              background: 'linear-gradient(90deg, transparent, rgba(244,198,86,0.9))',
              animation: 'sniCineLineDraw 0.9s cubic-bezier(0.22, 1, 0.36, 1) 1.36s both',
            }}
          />
          <span
            aria-hidden="true"
            className="sni-cine-motion w-2 h-2 bg-amber-300 shadow-[0_0_12px_rgba(244,198,86,0.95)] shrink-0"
            style={{
              animation: 'sniCineDiamondPop 0.6s cubic-bezier(0.16, 1, 0.3, 1) 1.32s both',
            }}
          />
          <span
            aria-hidden="true"
            className="sni-cine-motion flex-1 h-[1px] origin-left"
            style={{
              background: 'linear-gradient(270deg, transparent, rgba(244,198,86,0.9))',
              animation: 'sniCineLineDraw 0.9s cubic-bezier(0.22, 1, 0.36, 1) 1.36s both',
            }}
          />
        </div>

        {/* Theatrical Tagline */}
        <p
          className="sni-cine-motion mt-3 sm:mt-4 text-[10px] sm:text-xs font-semibold uppercase text-amber-100/90 pl-[0.28em]"
          style={{
            textShadow: '0 2px 12px rgba(0, 0, 0, 0.85)',
            animation: 'sniCineTaglineIn 0.95s cubic-bezier(0.22, 1, 0.36, 1) 1.62s both',
          }}
        >
          Worship • Truth • Sermons • Fellowship
        </p>
      </div>

      {/* Top Widescreen Cinema Letterbox Bar */}
      <div
        aria-hidden="true"
        className="sni-cine-letterbox-bar fixed top-0 left-0 right-0 z-20 bg-black pointer-events-none"
        style={{ transform: exiting ? 'translateY(-100%)' : 'translateY(0)' }}
      />

      {/* Bottom Widescreen Cinema Letterbox Bar + Subtle Golden Progress Line + Sound & Skip Controls */}
      <div
        className="sni-cine-letterbox-bar fixed bottom-0 left-0 right-0 z-20 bg-black flex items-center justify-between px-4 sm:px-8"
        style={{ transform: exiting ? 'translateY(100%)' : 'translateY(0)' }}
      >
        {/* Ultra-thin golden film timeline */}
        <div
          aria-hidden="true"
          className="absolute top-0 left-0 right-0 h-[1.5px] bg-white/10 overflow-hidden"
        >
          <div
            className="sni-cine-motion h-full origin-left bg-gradient-to-r from-amber-600 via-amber-300 to-yellow-100"
            style={{
              animation: 'sniCineProgress 3.25s linear both',
            }}
          />
        </div>

        {/* Sound Toggle / Autoplay Unlock Button */}
        {soundState !== 'unsupported' ? (
          <button
            type="button"
            data-sni-intro-sound-btn="true"
            onClick={toggleSound}
            aria-label={soundState === 'playing' ? 'Mute intro sound' : 'Play intro sound'}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-semibold tracking-wider uppercase transition cursor-pointer backdrop-blur-xs ${
              soundState === 'blocked'
                ? 'bg-amber-400/20 hover:bg-amber-400/30 border-amber-300/60 text-amber-200 animate-pulse'
                : 'bg-white/10 hover:bg-white/20 border-white/15 text-amber-100/85 hover:text-white'
            }`}
          >
            {soundState === 'playing' ? (
              <Volume2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              {soundState === 'blocked'
                ? 'Tap for Sound'
                : soundState === 'playing'
                ? 'Sound On'
                : 'Sound Off'}
            </span>
          </button>
        ) : (
          <span />
        )}

        <button
          type="button"
          data-sni-intro-skip-btn="true"
          onClick={triggerExit}
          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-semibold tracking-wider uppercase text-amber-100/85 hover:text-white transition cursor-pointer backdrop-blur-xs"
        >
          <span>Skip</span>
          <span aria-hidden="true" className="text-sm leading-none">›</span>
        </button>
      </div>
    </div>
  );
}
