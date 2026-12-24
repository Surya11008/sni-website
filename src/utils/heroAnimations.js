// 50 Curated, Butter-Smooth Hero Slideshow Animations for SNI Portal
// Grouped by visual style for easy selection in the Admin Hero Editor.

export const HERO_ANIMATION_GROUPS = [
  {
    group: 'Smooth & Dissolves',
    options: [
      { value: 'fade', label: '01. Silk Crossfade' },
      { value: 'soft-dissolve', label: '02. Dreamy Slow Dissolve' },
      { value: 'golden-glow', label: '03. Golden Sunbeam Glow' },
      { value: 'luma-bright', label: '04. Luminous Light Bloom' },
      { value: 'cinema-dim', label: '05. Cinema Velvet Fade' },
      { value: 'mist-reveal', label: '06. Morning Mist Reveal' },
      { value: 'ethereal-bloom', label: '07. Ethereal Soft Bloom' },
      { value: 'warm-sunset', label: '08. Warm Sunset Wash' },
    ],
  },
  {
    group: 'Cinematic Zoom & Ken Burns',
    options: [
      { value: 'ken-burns', label: '09. Ken Burns Slow Zoom In' },
      { value: 'ken-burns-out', label: '10. Ken Burns Slow Pull Back' },
      { value: 'ken-burns-pan-left', label: '11. Ken Burns Pan Left' },
      { value: 'ken-burns-pan-right', label: '12. Ken Burns Pan Right' },
      { value: 'zoom-in', label: '13. Smooth Zoom In' },
      { value: 'zoom-out', label: '14. Smooth Zoom Out' },
      { value: 'dolly-zoom', label: '15. Cinema Dolly Zoom' },
      { value: 'pulse-zoom', label: '16. Gentle Heartbeat Zoom' },
    ],
  },
  {
    group: 'Silky Slides & Glides',
    options: [
      { value: 'slide-left', label: '17. Glide From Right' },
      { value: 'slide-right', label: '18. Glide From Left' },
      { value: 'slide-up', label: '19. Glide From Bottom' },
      { value: 'slide-down', label: '20. Glide From Top' },
      { value: 'diagonal-tr', label: '21. Diagonal Top-Right Glide' },
      { value: 'diagonal-bl', label: '22. Diagonal Bottom-Left Glide' },
      { value: 'parallax-left', label: '23. Parallax Depth Left' },
      { value: 'parallax-right', label: '24. Parallax Depth Right' },
    ],
  },
  {
    group: 'Curtains, Splits & Wipes',
    options: [
      { value: 'wipe-left', label: '25. Silky Wipe Left' },
      { value: 'wipe-right', label: '26. Silky Wipe Right' },
      { value: 'wipe-up', label: '27. Silky Wipe Up' },
      { value: 'wipe-down', label: '28. Silky Wipe Down' },
      { value: 'curtain-open', label: '29. Theater Curtain Open' },
      { value: 'curtain-close', label: '30. Cinema Frame Expand' },
      { value: 'horizontal-split', label: '31. Horizon Split Reveal' },
      { value: 'diagonal-wipe', label: '32. Diagonal Ribbon Wipe' },
    ],
  },
  {
    group: 'Iris & Geometric Shapes',
    options: [
      { value: 'iris-circle', label: '33. Iris Circle Expand' },
      { value: 'iris-oval', label: '34. Cinema Oval Expand' },
      { value: 'diamond-bloom', label: '35. Diamond Crystal Bloom' },
      { value: 'hexagon-reveal', label: '36. Prism Polygon Reveal' },
      { value: 'corner-fan', label: '37. Corner Fan Sweep' },
      { value: 'spotlight-sweep', label: '38. Spotlight Sweep' },
    ],
  },
  {
    group: '3D Perspective & Flips',
    options: [
      { value: 'flip-x', label: '39. 3D Silk Flip Horizontal' },
      { value: 'flip-y', label: '40. 3D Silk Flip Vertical' },
      { value: 'cube-left', label: '41. 3D Cube Turn Left' },
      { value: 'cube-right', label: '42. 3D Cube Turn Right' },
      { value: 'page-turn', label: '43. Magazine Page Turn' },
      { value: 'door-swing', label: '44. Grand Door Swing' },
    ],
  },
  {
    group: 'Focus, Blur & Motion Art',
    options: [
      { value: 'blur-fade', label: '45. Cinematic Focus Pull' },
      { value: 'prism-blur', label: '46. Prism Soft Focus' },
      { value: 'rotate-in', label: '47. Gentle Swirl Zoom' },
      { value: 'float-rise', label: '48. Floating Cloud Rise' },
      { value: 'elastic-pop', label: '49. Soft Elastic Cushion' },
    ],
  },
  {
    group: 'Auto-Mix & Simple',
    options: [
      { value: 'random', label: '50. ✨ Auto-Mix (All 49 Animations)' },
      { value: 'none', label: 'Ultra-Smooth Simple Crossfade (No Motion)' },
    ],
  },
];

export const HERO_ANIMATION_OPTIONS = HERO_ANIMATION_GROUPS.flatMap((g) => g.options);

const MIXABLE_ANIMATIONS = HERO_ANIMATION_OPTIONS.map((o) => o.value).filter(
  (v) => v !== 'random' && v !== 'none'
);

/**
 * Resolve the actual CSS animation key to play for the active slide.
 * When 'random' is selected, cycles deterministically across all 49 animations
 * without ever repeating the same one back-to-back.
 */
export function resolveHeroAnimationKey(rawKey = 'fade', transitionTick = 0) {
  const key = (rawKey || 'fade').trim();
  if (key === 'random') {
    const idx = Math.abs(Number(transitionTick) || 0) % MIXABLE_ANIMATIONS.length;
    return MIXABLE_ANIMATIONS[idx] || 'fade';
  }
  return key;
}
