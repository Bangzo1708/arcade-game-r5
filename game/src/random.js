// A tiny deterministic random source (mulberry32). The whole game draws its randomness
// from here and never from Math.random, so the same seed always plays the same game —
// that is what makes the ?shot= screenshots reproducible frame for frame.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return {
    /** Next float in [0, 1). */
    next() {
      state |= 0;
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** Float in [min, max). */
    range(min, max) {
      return min + this.next() * (max - min);
    },
    /** Integer in [min, max] inclusive. */
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    /** An angle in radians, uniform over the circle. */
    angle() {
      return this.next() * Math.PI * 2;
    },
    /** True with probability `p`. */
    chance(p) {
      return this.next() < p;
    },
  };
}
