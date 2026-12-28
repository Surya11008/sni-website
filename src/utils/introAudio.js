/**
 * Cinematic Web Audio API sound logo for SNI's movie-title opening intro.
 * Zero external downloads, millisecond-synced to CinematicIntro visual cues:
 *   0.00s - 1.25s : Deep atmospheric sub-drone & shimmering rise
 *   0.42s         : Theatrical shockwave boom / impact hit
 *   0.85s - 2.60s : Anamorphic flare whoosh & grand Dmaj9 orchestral chord swell
 *   0.86 / 1.00 / 1.14s : Crystalline bell chimes synced to S - N - I
 *   1.32s         : Golden diamond sparkle overtone
 *   1.62s - 4.05s : Cathedral reverb dissolve tail
 */

let sharedCtx = null;
let sharedReverbBuffer = null;
let activeCleanup = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new AudioCtx();
    sharedReverbBuffer = null;
  }
  return sharedCtx;
}

function getReverbImpulse(ctx) {
  if (sharedReverbBuffer && sharedReverbBuffer.sampleRate === ctx.sampleRate) {
    return sharedReverbBuffer;
  }
  const duration = 2.6;
  const length = Math.floor(ctx.sampleRate * duration);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i += 1) {
      const decay = Math.pow(1 - i / length, 2.35);
      data[i] = (Math.random() * 2 - 1) * decay;
    }
  }
  sharedReverbBuffer = impulse;
  return impulse;
}

function createNoiseBuffer(ctx, duration = 2.0) {
  const length = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export function stopIntroSound({ fadeMs = 180 } = {}) {
  const cleanup = activeCleanup;
  activeCleanup = null;
  if (typeof cleanup === 'function') {
    cleanup(fadeMs);
  }
}

/**
 * Starts the cinematic intro soundtrack.
 * Returns { state: 'playing' | 'blocked' | 'unsupported' }.
 */
export async function playIntroSound() {
  stopIntroSound({ fadeMs: 60 });

  let ctx;
  try {
    ctx = getAudioContext();
  } catch {
    return { state: 'unsupported' };
  }
  if (!ctx) return { state: 'unsupported' };

  if (ctx.state === 'suspended') {
    try {
      await Promise.race([
        ctx.resume(),
        new Promise((resolve) => setTimeout(resolve, 250)),
      ]);
    } catch {
      return { state: 'blocked' };
    }
  }
  if (ctx.state !== 'running') {
    return { state: 'blocked' };
  }

  const now = ctx.currentTime + 0.02;
  const nodesToStop = [];
  const registerNode = (node) => {
    nodesToStop.push(node);
    return node;
  };

  // Master chain: soft limiter/compressor -> master gain -> destination
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, now);
  master.gain.exponentialRampToValueAtTime(0.82, now + 0.14);

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-14, now);
  compressor.knee.setValueAtTime(24, now);
  compressor.ratio.setValueAtTime(4, now);
  compressor.attack.setValueAtTime(0.015, now);
  compressor.release.setValueAtTime(0.28, now);

  master.connect(compressor);
  compressor.connect(ctx.destination);

  // Stereo cathedral reverb bus
  const convolver = ctx.createConvolver();
  convolver.buffer = getReverbImpulse(ctx);
  const reverbGain = ctx.createGain();
  reverbGain.gain.setValueAtTime(0.42, now);
  convolver.connect(reverbGain);
  reverbGain.connect(master);

  const dryBus = ctx.createGain();
  dryBus.gain.setValueAtTime(0.88, now);
  dryBus.connect(master);

  const connectWet = (node, wetAmount = 0.55) => {
    node.connect(dryBus);
    if (wetAmount > 0) {
      const send = ctx.createGain();
      send.gain.setValueAtTime(wetAmount, now);
      node.connect(send);
      send.connect(convolver);
    }
  };

  // ------------------------------------------------------------------
  // 1. Deep Atmospheric Sub-Drone & Warm Rise (0.00s -> 3.60s)
  // ------------------------------------------------------------------
  const droneFilter = ctx.createBiquadFilter();
  droneFilter.type = 'lowpass';
  droneFilter.frequency.setValueAtTime(90, now);
  droneFilter.frequency.exponentialRampToValueAtTime(240, now + 1.0);
  droneFilter.frequency.exponentialRampToValueAtTime(120, now + 3.4);

  const droneGain = ctx.createGain();
  droneGain.gain.setValueAtTime(0.0001, now);
  droneGain.gain.exponentialRampToValueAtTime(0.24, now + 0.55);
  droneGain.gain.setValueAtTime(0.22, now + 1.85);
  droneGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.65);

  droneFilter.connect(droneGain);
  connectWet(droneGain, 0.3);

  [36.71, 73.42].forEach((freq, idx) => {
    const osc = registerNode(ctx.createOscillator());
    osc.type = idx === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(idx === 0 ? 0.72 : 0.28, now);
    osc.connect(g);
    g.connect(droneFilter);
    osc.start(now);
    osc.stop(now + 3.75);
  });

  // ------------------------------------------------------------------
  // 2. Cinema Riser / Reverse Air Whoosh into Logo Lock (0.00s -> 1.15s)
  // ------------------------------------------------------------------
  const riserSrc = registerNode(ctx.createBufferSource());
  riserSrc.buffer = createNoiseBuffer(ctx, 1.8);
  const riserFilter = ctx.createBiquadFilter();
  riserFilter.type = 'bandpass';
  riserFilter.Q.setValueAtTime(2.6, now);
  riserFilter.frequency.setValueAtTime(220, now);
  riserFilter.frequency.exponentialRampToValueAtTime(2600, now + 0.88);
  riserFilter.frequency.exponentialRampToValueAtTime(520, now + 1.45);

  const riserGain = ctx.createGain();
  riserGain.gain.setValueAtTime(0.0001, now);
  riserGain.gain.exponentialRampToValueAtTime(0.22, now + 0.78);
  riserGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);

  riserSrc.connect(riserFilter);
  riserFilter.connect(riserGain);
  connectWet(riserGain, 0.65);
  riserSrc.start(now);
  riserSrc.stop(now + 1.55);

  // ------------------------------------------------------------------
  // 3. Shockwave Sub-Bass Impact Boom (0.42s)
  // ------------------------------------------------------------------
  const boomTime = now + 0.42;
  const boomOsc = registerNode(ctx.createOscillator());
  boomOsc.type = 'sine';
  boomOsc.frequency.setValueAtTime(92, boomTime);
  boomOsc.frequency.exponentialRampToValueAtTime(34, boomTime + 0.42);
  boomOsc.frequency.exponentialRampToValueAtTime(28, boomTime + 1.35);

  const boomGain = ctx.createGain();
  boomGain.gain.setValueAtTime(0.0001, boomTime);
  boomGain.gain.linearRampToValueAtTime(0.58, boomTime + 0.025);
  boomGain.gain.exponentialRampToValueAtTime(0.0001, boomTime + 1.5);

  boomOsc.connect(boomGain);
  connectWet(boomGain, 0.25);
  boomOsc.start(boomTime);
  boomOsc.stop(boomTime + 1.55);

  // Punch transient click for warm theatre thud
  const hitNoise = registerNode(ctx.createBufferSource());
  hitNoise.buffer = createNoiseBuffer(ctx, 0.4);
  const hitFilter = ctx.createBiquadFilter();
  hitFilter.type = 'lowpass';
  hitFilter.frequency.setValueAtTime(520, boomTime);
  hitFilter.frequency.exponentialRampToValueAtTime(90, boomTime + 0.3);
  const hitGain = ctx.createGain();
  hitGain.gain.setValueAtTime(0.0001, boomTime);
  hitGain.gain.linearRampToValueAtTime(0.24, boomTime + 0.012);
  hitGain.gain.exponentialRampToValueAtTime(0.0001, boomTime + 0.34);

  hitNoise.connect(hitFilter);
  hitFilter.connect(hitGain);
  connectWet(hitGain, 0.4);
  hitNoise.start(boomTime);
  hitNoise.stop(boomTime + 0.38);

  // ------------------------------------------------------------------
  // 4. Grand Orchestral Dmaj9 Brass/Pad Swell (0.78s -> 3.85s)
  // ------------------------------------------------------------------
  const chordStart = now + 0.78;
  const chordFilter = ctx.createBiquadFilter();
  chordFilter.type = 'lowpass';
  chordFilter.Q.setValueAtTime(0.9, chordStart);
  chordFilter.frequency.setValueAtTime(240, chordStart);
  chordFilter.frequency.exponentialRampToValueAtTime(2450, chordStart + 0.72);
  chordFilter.frequency.exponentialRampToValueAtTime(920, chordStart + 2.85);

  const chordGain = ctx.createGain();
  chordGain.gain.setValueAtTime(0.0001, chordStart);
  chordGain.gain.exponentialRampToValueAtTime(0.32, chordStart + 0.48);
  chordGain.gain.setValueAtTime(0.3, chordStart + 1.45);
  chordGain.gain.exponentialRampToValueAtTime(0.0001, chordStart + 3.15);

  chordFilter.connect(chordGain);
  connectWet(chordGain, 0.85);

  // Warm stereo Dmaj9 voicing: D3, A3, D4, F#4, A4, C#5, E5
  const chordNotes = [
    { f: 146.83, g: 0.24, detune: -5 },
    { f: 220.0, g: 0.18, detune: 4 },
    { f: 293.66, g: 0.22, detune: -3 },
    { f: 369.99, g: 0.17, detune: 6 },
    { f: 440.0, g: 0.14, detune: -4 },
    { f: 554.37, g: 0.11, detune: 5 },
    { f: 659.25, g: 0.1, detune: -2 },
  ];

  chordNotes.forEach(({ f, g, detune }) => {
    const oscA = registerNode(ctx.createOscillator());
    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(f, chordStart);
    oscA.detune.setValueAtTime(detune, chordStart);

    const oscB = registerNode(ctx.createOscillator());
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(f, chordStart);
    oscB.detune.setValueAtTime(-detune, chordStart);

    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(g * 0.52, chordStart);

    oscA.connect(voiceGain);
    oscB.connect(voiceGain);
    voiceGain.connect(chordFilter);

    oscA.start(chordStart);
    oscB.start(chordStart);
    oscA.stop(chordStart + 3.25);
    oscB.stop(chordStart + 3.25);
  });

  // ------------------------------------------------------------------
  // 5. Anamorphic Flare Shimmer Sweep (0.85s -> 2.10s)
  // ------------------------------------------------------------------
  const flareTime = now + 0.85;
  const flareSrc = registerNode(ctx.createBufferSource());
  flareSrc.buffer = createNoiseBuffer(ctx, 1.6);
  const flareFilter = ctx.createBiquadFilter();
  flareFilter.type = 'bandpass';
  flareFilter.Q.setValueAtTime(5.5, flareTime);
  flareFilter.frequency.setValueAtTime(1400, flareTime);
  flareFilter.frequency.exponentialRampToValueAtTime(5200, flareTime + 0.65);
  flareFilter.frequency.exponentialRampToValueAtTime(2200, flareTime + 1.35);
  const flareGain = ctx.createGain();
  flareGain.gain.setValueAtTime(0.0001, flareTime);
  flareGain.gain.exponentialRampToValueAtTime(0.09, flareTime + 0.25);
  flareGain.gain.exponentialRampToValueAtTime(0.0001, flareTime + 1.35);

  flareSrc.connect(flareFilter);
  flareFilter.connect(flareGain);
  connectWet(flareGain, 0.9);
  flareSrc.start(flareTime);
  flareSrc.stop(flareTime + 1.45);

  // ------------------------------------------------------------------
  // 6. Crystalline Bell Chimes synced to S - N - I (0.86 / 1.00 / 1.14s)
  // ------------------------------------------------------------------
  const playChime = (delaySec, freq, amp = 0.14, decaySec = 1.6) => {
    const t = now + delaySec;
    const carrier = registerNode(ctx.createOscillator());
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(freq, t);

    const overtone = registerNode(ctx.createOscillator());
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, t);

    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.0001, t);
    cGain.gain.linearRampToValueAtTime(amp, t + 0.014);
    cGain.gain.exponentialRampToValueAtTime(0.0001, t + decaySec);

    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.0001, t);
    oGain.gain.linearRampToValueAtTime(amp * 0.28, t + 0.01);
    oGain.gain.exponentialRampToValueAtTime(0.0001, t + decaySec * 0.65);

    carrier.connect(cGain);
    overtone.connect(oGain);
    connectWet(cGain, 0.95);
    connectWet(oGain, 0.8);

    carrier.start(t);
    overtone.start(t);
    carrier.stop(t + decaySec + 0.08);
    overtone.stop(t + decaySec + 0.08);
  };

  playChime(0.86, 739.99, 0.12, 1.55); // S -> F#5
  playChime(1.0, 880.0, 0.13, 1.75); // N -> A5
  playChime(1.14, 1174.66, 0.15, 2.2); // I -> D6

  // ------------------------------------------------------------------
  // 7. Diamond Divider Sparkle (1.32s)
  // ------------------------------------------------------------------
  playChime(1.32, 1760.0, 0.065, 1.9); // A6 shimmer
  playChime(1.42, 1318.51, 0.055, 1.8); // E6 halo

  let stopped = false;
  const cleanup = (fadeMs = 180) => {
    if (stopped) return;
    stopped = true;
    try {
      const stopAt = ctx.currentTime + fadeMs / 1000;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.0001, stopAt);
      setTimeout(() => {
        nodesToStop.forEach((n) => {
          try {
            n.stop();
          } catch {
            // already stopped
          }
          try {
            n.disconnect();
          } catch {
            // ignore
          }
        });
        try {
          master.disconnect();
          compressor.disconnect();
          convolver.disconnect();
        } catch {
          // ignore
        }
      }, fadeMs + 40);
    } catch {
      // ignore
    }
  };

  activeCleanup = cleanup;
  return { state: 'playing' };
}
