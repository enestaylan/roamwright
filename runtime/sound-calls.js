/**
 * Synthesised calls of a place: gulls, songbirds, crows, a smith's hammer, a creaking hinge or mooring, crickets at night, and a
 * ship's timbers working. Each is a few `tone`s or `chirp`s (`sound-voices.js`) of random pitch and count, so that no two are
 * alike; a world plays them round the listener (`around`) by its own rules of where and when.
 *
 * They are methods of a soundscape made by `createSoundscape` (`this` is the soundscape) and do nothing while it cannot sound.
 * Each takes `strength`, a factor of its loudness (1: as meant).
 * @module
 */

import { clamp } from '../math/scalar.js';

const SILENT = 0.0001; // the gain an envelope starts from and falls to: exponential ramps cannot reach 0

/**
 * The calls of a place, mixed into every soundscape.
 */
export const callVoices = {
  /**
   * A gull: two to four falling cries.
   * @param {number} strength
   */
  gull(strength) {
    const n = 2 + ((this.random() * 3) | 0),
      f = 1500 + this.random() * 500;
    for (let i = 0; i < n; i++) this.chirp(f * (1 + i * 0.04), f * 0.62, i * 0.22, 0.2, 0.03 * strength, 'triangle');
  },

  /**
   * A songbird: four to nine quick high notes, each sliding up or down.
   * @param {number} strength
   */
  song(strength) {
    const n = 4 + ((this.random() * 6) | 0),
      f = 2600 + this.random() * 2200;
    for (let i = 0; i < n; i++) {
      const a = f * (0.85 + this.random() * 0.35);
      this.chirp(a, a * (this.random() < 0.5 ? 1.35 : 0.75), i * 0.11, 0.08, 0.014 * strength);
    }
  },

  /**
   * A crow: one to three harsh caws.
   * @param {number} strength
   */
  caw(strength) {
    const n = 1 + ((this.random() * 3) | 0);
    for (let i = 0; i < n; i++) {
      this.chirp(640, 430, i * 0.38, 0.26, 0.04 * strength, 'sawtooth');
      this.chirp(1300, 880, i * 0.38, 0.22, 0.012 * strength, 'square');
    }
  },

  /**
   * A hammer on metal at work: two to four ringing strikes.
   * @param {number} strength
   */
  hammer(strength) {
    const n = 2 + ((this.random() * 3) | 0),
      f = 1100 + this.random() * 500;
    for (let i = 0; i < n; i++) {
      this.tone(f, i * 0.42, 0.25, 0.022 * strength, 'triangle');
      this.tone(f * 2.7, i * 0.42, 0.1, 0.008 * strength, 'square');
    }
  },

  /**
   * A creak of rope or a hinge: one low sliding groan.
   * @param {number} strength
   */
  creak(strength) {
    this.chirp(190 + this.random() * 60, 150, 0, 0.5 + this.random() * 0.4, 0.02 * strength, 'sawtooth');
  },

  /**
   * Crickets: one burst of four high chirps.
   * @param {number} strength
   */
  crickets(strength) {
    const f = 4200 + this.random() * 600;
    for (let i = 0; i < 4; i++) this.tone(f, i * 0.06, 0.04, 0.006 * strength);
  },

  /**
   * A ship's timbers and taut rigging working at sea: a warm sawtooth groan sliding down through a resonant low-pass, 0.65 to
   * 1.2 s long.
   * @param {number} [strength=1] 0.3 (a calm) to 1.3 (a gale).
   */
  timberCreak(strength = 1) {
    if (!this.ready()) return;
    const c = this.ctx,
      t = c.currentTime,
      dur = 0.65 + this.random() * 0.55,
      o = c.createOscillator(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      f0 = 105 + this.random() * 55;
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * (0.68 + this.random() * 0.14), t + dur);
    f.type = 'lowpass';
    f.frequency.value = 340 + this.random() * 140;
    f.Q.value = 2.4;
    g.gain.setValueAtTime(SILENT, t);
    g.gain.exponentialRampToValueAtTime(0.026 * clamp(strength, 0.3, 1.3), t + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(SILENT, t + dur);
    o.connect(f);
    f.connect(g);
    g.connect(this.out());
    o.start(t);
    o.stop(t + dur + 0.06);
  },
};
