export const LOADER_STORAGE_KEY = 'sni_loader_style_id';
export const DEFAULT_LOADER_ID = 'circle';

export const LOADER_CATEGORIES = [
  'All',
  'Classic',
  'Shapes & Lines',
  'Nature',
  'Fun & Faces',
  'Gaming',
  'Icons & More',
];

export const LOADER_STYLES = [
  { id: 'circle', num: 1, name: 'Classic Circle', cat: 'Classic', emoji: '⭕', anim: 'spin' },
  { id: 'dual-ring', num: 2, name: 'Dual Ring Spin', cat: 'Classic', emoji: '🔄', anim: 'dual' },
  { id: 'dashed-orbit', num: 3, name: 'Dashed Orbit', cat: 'Classic', emoji: '🌀', anim: 'orbit' },
  { id: 'pulse-ripple', num: 4, name: 'Pulse Ripple', cat: 'Classic', emoji: '💫', anim: 'ripple' },
  { id: 'boxes-fill', num: 5, name: 'Boxes Color Filling', cat: 'Shapes & Lines', emoji: '🟧', anim: 'boxes' },
  { id: 'domino-boxes', num: 6, name: 'Domino Boxes', cat: 'Shapes & Lines', emoji: '🧱', anim: 'domino' },
  { id: 'jumping-cube', num: 7, name: 'Jumping Cube', cat: 'Shapes & Lines', emoji: '🧊', anim: 'cube' },
  { id: 'flip-square', num: 8, name: 'Flipping Square', cat: 'Shapes & Lines', emoji: '🟦', anim: 'flip' },
  { id: 'lines-going', num: 9, name: 'Lines Going', cat: 'Shapes & Lines', emoji: '➖', anim: 'lines' },
  { id: 'equalizer', num: 10, name: 'Equalizer Bars', cat: 'Shapes & Lines', emoji: '📊', anim: 'bars' },
  { id: 'wave-line', num: 11, name: 'Wave Progress', cat: 'Shapes & Lines', emoji: '〰️', anim: 'wave' },
  { id: 'radar-line', num: 12, name: 'Scanning Radar', cat: 'Shapes & Lines', emoji: '📡', anim: 'radar' },
  { id: 'tom-jerry', num: 13, name: 'Tom & Jerry Chase', cat: 'Fun & Faces', emoji: '🐱🐭', anim: 'chase' },
  { id: 'smile-bounce', num: 14, name: 'Smiling Face', cat: 'Fun & Faces', emoji: '😊', anim: 'bounce' },
  { id: 'tree-sway', num: 15, name: 'Tree Swaying (Ugadam)', cat: 'Nature', emoji: '🌳', anim: 'sway' },
  { id: 'funny-face', num: 16, name: 'Funny Face Wobble', cat: 'Fun & Faces', emoji: '🤪', anim: 'wobble' },
  { id: 'jumping-ball', num: 17, name: 'Jumping Ball', cat: 'Fun & Faces', emoji: '⚽', anim: 'jumpball' },
  { id: 'pacman', num: 18, name: 'Pac-Man Gaming', cat: 'Gaming', emoji: 'ᗧ', anim: 'pacman' },
  { id: 'space-invader', num: 19, name: 'Space Invader', cat: 'Gaming', emoji: '👾', anim: 'bounce' },
  { id: 'game-pad', num: 20, name: 'Game Controller', cat: 'Gaming', emoji: '🎮', anim: 'wobble' },
  { id: 'heart-beat', num: 21, name: 'Heart Beat', cat: 'Icons & More', emoji: '❤️', anim: 'heartbeat' },
  { id: 'star-twinkle', num: 22, name: 'Twinkling Star', cat: 'Nature', emoji: '⭐', anim: 'twinkle' },
  { id: 'sun-spin', num: 23, name: 'Rotating Sun', cat: 'Nature', emoji: '☀️', anim: 'slowspin' },
  { id: 'rain-cloud', num: 24, name: 'Cloud & Rain', cat: 'Nature', emoji: '🌧️', anim: 'float' },
  { id: 'bloom-flower', num: 25, name: 'Blooming Flower', cat: 'Nature', emoji: '🌸', anim: 'slowspin' },
  { id: 'growing-sprout', num: 26, name: 'Growing Sprout', cat: 'Nature', emoji: '🌱', anim: 'sway' },
  { id: 'butterfly', num: 27, name: 'Butterfly Flutter', cat: 'Nature', emoji: '🦋', anim: 'flutter' },
  { id: 'swim-fish', num: 28, name: 'Swimming Fish', cat: 'Nature', emoji: '🐠', anim: 'slide' },
  { id: 'bounce-cat', num: 29, name: 'Happy Cat Jump', cat: 'Fun & Faces', emoji: '😺', anim: 'jump' },
  { id: 'rocket', num: 30, name: 'Rocket Launch', cat: 'Gaming', emoji: '🚀', anim: 'rocket' },
  { id: 'airplane', num: 31, name: 'Airplane Flight', cat: 'Icons & More', emoji: '✈️', anim: 'slide' },
  { id: 'compass', num: 32, name: 'Spinning Compass', cat: 'Icons & More', emoji: '🧭', anim: 'slowspin' },
  { id: 'hourglass', num: 33, name: 'Hourglass Flip', cat: 'Classic', emoji: '⏳', anim: 'flipicon' },
  { id: 'clock-tick', num: 34, name: 'Clock Ticking', cat: 'Classic', emoji: '⏰', anim: 'wobble' },
  { id: 'coffee-steam', num: 35, name: 'Warm Coffee', cat: 'Icons & More', emoji: '☕', anim: 'float' },
  { id: 'typing-dots', num: 36, name: 'Typing 3 Dots', cat: 'Classic', emoji: '•••', anim: 'dots' },
  { id: 'newtons-cradle', num: 37, name: "Newton's Balls", cat: 'Shapes & Lines', emoji: '⚫', anim: 'cradle' },
  { id: 'infinity', num: 38, name: 'Infinity Loop', cat: 'Classic', emoji: '∞', anim: 'twinkle' },
  { id: 'dna-wave', num: 39, name: 'DNA Helix Wave', cat: 'Shapes & Lines', emoji: '🧬', anim: 'float' },
  { id: 'diamond-spin', num: 40, name: 'Diamond Spin', cat: 'Shapes & Lines', emoji: '💎', anim: 'flip' },
  { id: 'gear-spin', num: 41, name: 'Gear Wheel', cat: 'Icons & More', emoji: '⚙️', anim: 'slowspin' },
  { id: 'wifi-pulse', num: 42, name: 'WiFi Signal', cat: 'Icons & More', emoji: '📶', anim: 'twinkle' },
  { id: 'battery-charge', num: 43, name: 'Battery Charge', cat: 'Gaming', emoji: '🔋', anim: 'heartbeat' },
  { id: 'book-flip', num: 44, name: 'Open Bible Flip', cat: 'Icons & More', emoji: '📖', anim: 'sway' },
  { id: 'candle-flame', num: 45, name: 'Candle Glow', cat: 'Nature', emoji: '🕯️', anim: 'twinkle' },
  { id: 'music-notes', num: 46, name: 'Musical Notes', cat: 'Fun & Faces', emoji: '🎵', anim: 'bounce' },
  { id: 'paper-plane', num: 47, name: 'Paper Plane', cat: 'Fun & Faces', emoji: '🛩️', anim: 'slide' },
  { id: 'trophy-jump', num: 48, name: 'Gaming Trophy', cat: 'Gaming', emoji: '🏆', anim: 'jump' },
  { id: 'morph-blob', num: 49, name: 'Morphing Blob', cat: 'Shapes & Lines', emoji: '🟣', anim: 'morph' },
  { id: 'rainbow-arc', num: 50, name: 'Rainbow Arc', cat: 'Nature', emoji: '🌈', anim: 'sway' },
];

export function getLoaderById(id) {
  return LOADER_STYLES.find((l) => l.id === id) || LOADER_STYLES[0];
}

export function getSavedLoaderId() {
  try {
    const saved = localStorage.getItem(LOADER_STORAGE_KEY);
    if (saved && LOADER_STYLES.some((l) => l.id === saved)) return saved;
  } catch {
    // ignore
  }
  return DEFAULT_LOADER_ID;
}

export function setSavedLoaderId(id) {
  const valid = getLoaderById(id).id;
  try {
    localStorage.setItem(LOADER_STORAGE_KEY, valid);
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('sni-loader-style-changed', { detail: valid }));
  }
  return valid;
}
