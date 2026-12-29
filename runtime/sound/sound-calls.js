/**
 * Synthesised calls of a place: gulls, songbirds, crows, a smith's hammer, a creaking hinge or mooring, crickets at night, a
 * farm's cattle, sheep, dog and cock, an owl, frogs, an eagle and its wings, and a ship's timbers working. Each is a few `tone`s or `chirp`s (`sound-voices.js`) of random pitch and count, so that no two are
 * alike; a world plays them round the listener (`around`) by its own rules of where and when.
 *
 * They are methods of a soundscape made by `createSoundscape` (`this` is the soundscape) and do nothing while it cannot sound.
 * Each takes `strength`, a factor of its loudness (1: as meant).
 *
 * @level part
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';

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
   * An eagle: two to four thin high yelps, each falling, the later ones lower.
   * @param {number} strength
   */
  yelp(strength) {
    const n = 2 + ((this.random() * 3) | 0),
      pitch = 2250 + this.random() * 350;
    for (let i = 0, at = 0; i < n; i++) {
      const high = pitch * (1 - 0.05 * i),
        long = 0.16 + this.random() * 0.1;
      this.chirp(high * 0.92, high, at, 0.05, 0.012 * strength);
      this.chirp(high, high * 0.74, at + 0.04, long, 0.026 * strength, 'triangle');
      at += long + 0.12 + this.random() * 0.1;
    }
  },

  /**
   * One stroke of a large bird's wings, heard from close by: a soft push of air that dies as the wing comes up.
   * @param {number} strength
   */
  wing(strength) {
    if (!this.ready()) return;
    const context = this.ctx,
      t = context.currentTime,
      long = 0.2 + this.random() * 0.05,
      src = context.createBufferSource(),
      filter = context.createBiquadFilter(),
      envelope = context.createGain();
    src.buffer = this.noise;
    filter.type = 'bandpass';
    filter.Q.value = 0.7;
    filter.frequency.setValueAtTime(230, t);
    filter.frequency.exponentialRampToValueAtTime(520 + this.random() * 120, t + long * 0.4);
    filter.frequency.exponentialRampToValueAtTime(190, t + long);
    envelope.gain.setValueAtTime(SILENT, t);
    envelope.gain.exponentialRampToValueAtTime(Math.max(SILENT * 2, 0.2 * strength), t + long * 0.4);
    envelope.gain.exponentialRampToValueAtTime(SILENT, t + long);
    src.connect(filter);
    filter.connect(envelope);
    envelope.connect(this.out());
    src.start(t, this.random() * (this.noiseSeconds - 1));
    src.stop(t + long + 0.05);
  },

  /**
   * A hammer on metal at work: two to four ringing strikes.
   * @param {number} strength
   */
  hammer(strength) {
    const n = 2 + ((this.random() * 3) | 0),
      filter = 1100 + this.random() * 500;
    for (let i = 0; i < n; i++) {
      this.tone(filter, i * 0.42, 0.25, 0.022 * strength, 'triangle');
      this.tone(filter * 2.7, i * 0.42, 0.1, 0.008 * strength, 'square');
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
   * A cow's low: one long note, swelling and rising a little.
   * @param {number} strength
   */
  low(strength) {
    const pitch = 96 + this.random() * 40;
    this.drone(
      1.3 + this.random() * 0.8,
      { type: 'sawtooth', frequency: pitch, glide: 1.12 + this.random() * 0.16, cutoff: 460, gain: 0.1 * strength, attack: 0.35 },
      { frequency: 420, q: 1.4, gain: 0.014 * strength, attack: 0.4 },
    );
  },

  /**
   * A sheep's or a goat's bleat: one note that shakes, dying away.
   * @param {number} strength
   */
  bleat(strength) {
    const beats = 6 + ((this.random() * 4) | 0),
      pitch = 330 + this.random() * 130;
    for (let i = 0; i < beats; i++)
      this.chirp(pitch * (1 - 0.012 * i), pitch * 0.9, i * 0.085, 0.1, 0.02 * strength * (1 - (0.6 * i) / beats), 'sawtooth');
  },

  /**
   * A dog: two to five barks, unevenly spaced.
   * @param {number} strength
   */
  bark(strength) {
    const barks = 2 + ((this.random() * 4) | 0),
      pitch = 380 + this.random() * 180;
    for (let i = 0, at = 0; i < barks; i++) {
      this.chirp(pitch * 1.25, pitch * 0.6, at, 0.13, 0.05 * strength, 'sawtooth');
      this.chirp(pitch * 2.3, pitch * 1.2, at, 0.08, 0.014 * strength, 'square');
      at += 0.28 + this.random() * 0.3;
    }
  },

  /**
   * A cock's crow: two short notes, a high one, and a long fall.
   * @param {number} strength
   */
  crow(strength) {
    const pitch = 620 + this.random() * 120;
    for (const [from, to, at, length] of [
      [1, 1.12, 0, 0.14],
      [1.15, 1.2, 0.2, 0.13],
      [1.25, 1.55, 0.38, 0.28],
      [1.5, 0.85, 0.7, 0.85],
    ]) {
      this.chirp(pitch * from, pitch * to, at, length, 0.035 * strength, 'triangle');
      this.chirp(pitch * from * 2, pitch * to * 2, at, length, 0.007 * strength, 'sawtooth');
    }
  },

  /**
   * An owl: a hoot, a pause, two short ones and a long one that wavers down.
   * @param {number} strength
   */
  hoot(strength) {
    const pitch = 330 + this.random() * 70;
    this.chirp(pitch, pitch * 0.96, 0, 0.55, 0.03 * strength);
    this.chirp(pitch * 0.98, pitch, 2.1, 0.16, 0.018 * strength);
    this.chirp(pitch * 0.98, pitch, 2.36, 0.16, 0.02 * strength);
    this.chirp(pitch * 1.02, pitch * 0.9, 2.62, 0.95, 0.03 * strength);
  },

  /**
   * A frog: one croak, a run of quick pulses.
   * @param {number} strength
   */
  croak(strength) {
    const pulses = 5 + ((this.random() * 7) | 0),
      pitch = 520 + this.random() * 620;
    for (let i = 0; i < pulses; i++) this.chirp(pitch, pitch * 1.18, i * 0.045, 0.04, 0.01 * strength, 'triangle');
  },

  /**
   * A ship's timbers and taut rigging working at sea: a warm sawtooth groan sliding down through a resonant low-pass, 0.65 to
   * 1.2 s long.
   * @param {number} [strength=1] 0.3 (a calm) to 1.3 (a gale).
   */
  timberCreak(strength = 1) {
    if (!this.ready()) return;
    const context = this.ctx,
      t = context.currentTime,
      dur = 0.65 + this.random() * 0.55,
      oscillator = context.createOscillator(),
      filter = context.createBiquadFilter(),
      envelope = context.createGain(),
      pitch = 105 + this.random() * 55;
    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(pitch, t);
    oscillator.frequency.exponentialRampToValueAtTime(pitch * (0.68 + this.random() * 0.14), t + dur);
    filter.type = 'lowpass';
    filter.frequency.value = 340 + this.random() * 140;
    filter.Q.value = 2.4;
    envelope.gain.setValueAtTime(SILENT, t);
    envelope.gain.exponentialRampToValueAtTime(0.026 * clamp(strength, 0.3, 1.3), t + dur * 0.25);
    envelope.gain.exponentialRampToValueAtTime(SILENT, t + dur);
    oscillator.connect(filter);
    filter.connect(envelope);
    envelope.connect(this.out());
    oscillator.start(t);
    oscillator.stop(t + dur + 0.06);
  },
};
