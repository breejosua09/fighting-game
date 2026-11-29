// All sound is synthesized with WebAudio — short oscillator and noise bursts, no
// audio files and no network. The context is created on the first user gesture
// (browsers block audio before that); screenshot mode never creates one.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioCtx();
  } catch {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || muted) return;
  try {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {
    // Audio is decoration: a failure here must never break the game.
  }
}

function noise(dur, gain, filterFreq) {
  if (!ctx || muted) return;
  try {
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    src.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);
    src.start();
  } catch {
    // See above.
  }
}

/** Play one named effect: punch, kick, fireball, block, ko, bell, jump. */
export function playSound(name) {
  if (!ctx || muted) return;
  if (name === 'punch') {
    noise(0.09, 0.5, 900);
    tone(160, 0.09, 'sine', 0.5, 70);
  } else if (name === 'kick') {
    noise(0.14, 0.55, 600);
    tone(110, 0.14, 'sine', 0.55, 55);
  } else if (name === 'fireball') {
    noise(0.35, 0.3, 2400);
    tone(520, 0.35, 'sawtooth', 0.12, 180);
  } else if (name === 'block') {
    tone(320, 0.06, 'square', 0.18, 240);
  } else if (name === 'ko') {
    noise(0.5, 0.7, 400);
    tone(90, 0.5, 'sine', 0.7, 40);
  } else if (name === 'bell') {
    tone(880, 0.5, 'sine', 0.3);
    tone(1320, 0.4, 'sine', 0.15);
  } else if (name === 'jump') {
    tone(300, 0.12, 'sine', 0.12, 520);
  }
}
