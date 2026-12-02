// Synthesised sound effects through WebAudio — no audio files, no network. Every sound
// is a short oscillator sweep built on the fly; the module stays silent until the first
// user gesture creates the audio context (browsers demand that), and shot scenes never
// create one at all.
let context = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

/** Call from a real user gesture (click / keypress) so the browser allows sound. */
export function unlockAudio() {
  if (context !== null || typeof window === 'undefined') return;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) context = new AudioContextClass();
  } catch {
    context = null;
  }
}

function tone({ from, to, seconds, type, volume, delay = 0 }) {
  if (context === null || muted) return;
  try {
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  } catch {
    // Sound is garnish: a failure here must never break the game.
  }
}

export function playShoot() {
  tone({ from: 880, to: 320, seconds: 0.07, type: 'square', volume: 0.05 });
}

export function playShatter(size) {
  // Big crystals boom low, small ones crack high.
  const base = size === 'big' ? 220 : size === 'medium' ? 340 : 520;
  tone({ from: base, to: 60, seconds: 0.22, type: 'sawtooth', volume: 0.12 });
  tone({ from: base * 2.4, to: base * 0.8, seconds: 0.12, type: 'triangle', volume: 0.07 });
}

export function playPickup() {
  tone({ from: 660, to: 1320, seconds: 0.12, type: 'sine', volume: 0.09 });
}

export function playHit() {
  tone({ from: 160, to: 40, seconds: 0.35, type: 'sawtooth', volume: 0.16 });
}

export function playWaveClear() {
  [523, 659, 784, 1047].forEach((frequency, index) => {
    tone({ from: frequency, to: frequency, seconds: 0.16, type: 'triangle', volume: 0.08, delay: index * 0.07 });
  });
}

export function playGameOver() {
  [392, 330, 262, 196].forEach((frequency, index) => {
    tone({ from: frequency, to: frequency * 0.9, seconds: 0.24, type: 'triangle', volume: 0.09, delay: index * 0.13 });
  });
}
