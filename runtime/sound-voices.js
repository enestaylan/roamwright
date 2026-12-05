/**
 * The building blocks of a soundscape's synthesised voices: a held tone, a sliding call, a snap of noise, a low thud and boom,
 * and a drone with a band of noise under it. Every one is built from Web Audio nodes when it is played (nothing is loaded) and
 * sent where the soundscape says (`out()`: through the panner of a placed sound, or straight to the master).
 *
 * They are methods of a soundscape made by `createSoundscape` (`this` is the soundscape) and do nothing while it cannot sound
 * (`ready()`), so a muted page or a browser that never lets sound start makes no node at all. A world composes its own motifs
 * from them (two tones a fifth apart, a ring of chimes) and passes them to `createSoundscape` as `voices`.
 * @module
 */

const SILENT = 0.0001, // the gain an envelope starts from and falls to: exponential ramps cannot reach 0
  LEAST_PEAK = 0.0002, // the smallest peak an envelope rises to, so a ramp from SILENT always rises
  TAIL = 0.05, // seconds an oscillator runs past its envelope's end, so it is never cut while still heard
  CRACK_REACH = 2.5, // seconds into the noise a snap's start is taken from at random
  CRACK_LENGTH = 0.12; // seconds of noise a snap plays at most

/**
 * The building-block voices, mixed into every soundscape.
 */
export const soundVoices = {
  /**
   * A held tone: an oscillator that swells in over a quarter of its length (0.4 s at most) and dies away.
   * @param {number} frequency Hertz.
   * @param {number} delay Seconds from now it starts.
   * @param {number} duration Seconds it lasts.
   * @param {number} gain Its peak.
   * @param {OscillatorType} [type='sine']
   */
  tone(frequency, delay, duration, gain, type) {
    if (!this.ready()) return;
    const c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain(),
      t = c.currentTime + delay;
    o.type = type || 'sine';
    o.frequency.value = frequency;
    g.gain.setValueAtTime(SILENT, t);
    g.gain.exponentialRampToValueAtTime(Math.max(LEAST_PEAK, gain), t + Math.min(0.4, duration * 0.25));
    g.gain.exponentialRampToValueAtTime(SILENT, t + duration);
    o.connect(g);
    g.connect(this.out());
    o.start(t);
    o.stop(t + duration + TAIL);
  },

  /**
   * One call whose pitch slides from `from` to `to`: a bird, a gull, a creaking hinge.
   * @param {number} from Hertz at its start.
   * @param {number} to Hertz at its end.
   * @param {number} delay Seconds from now it starts.
   * @param {number} duration Seconds.
   * @param {number} gain Its peak, reached at a fifth of its length.
   * @param {OscillatorType} [type='sine']
   */
  chirp(from, to, delay, duration, gain, type) {
    if (!this.ready()) return;
    const c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain(),
      t = c.currentTime + delay;
    o.type = type || 'sine';
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + duration);
    g.gain.setValueAtTime(SILENT, t);
    g.gain.exponentialRampToValueAtTime(Math.max(LEAST_PEAK, gain), t + duration * 0.2);
    g.gain.exponentialRampToValueAtTime(SILENT, t + duration);
    o.connect(g);
    g.connect(this.out());
    o.start(t);
    o.stop(t + duration + TAIL);
  },

  /**
   * A snap: a few hundredths of a second of bright noise (high-passed at 1.4 to 4 kHz), as a log in a fire splits or a blow
   * lands. It starts within 30 ms, so that snaps played together do not fall on one instant.
   * @param {number} gain Its peak, at once.
   */
  crack(gain) {
    if (!this.ready()) return;
    const c = this.ctx,
      src = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain(),
      t = c.currentTime + this.random() * 0.03;
    src.buffer = this.noise;
    f.type = 'highpass';
    f.frequency.value = 1400 + this.random() * 2600;
    g.gain.setValueAtTime(Math.max(LEAST_PEAK, gain), t);
    g.gain.exponentialRampToValueAtTime(SILENT, t + 0.03 + this.random() * 0.05);
    src.connect(f);
    f.connect(g);
    g.connect(this.out());
    src.start(t, this.random() * CRACK_REACH, CRACK_LENGTH);
  },

  /** A quick swish through the air: a faint snap. */
  swish() {
    this.crack(0.035);
  },

  /**
   * A dull thud: a sine dropping from 150 to 48 Hz in 0.16 s, dying in 0.3 s; a body or a load meeting the ground.
   * @param {number} strength Its peak is half of this.
   */
  thud(strength) {
    if (!this.ready()) return;
    const c = this.ctx,
      t = c.currentTime,
      o = c.createOscillator(),
      g = c.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.16);
    g.gain.setValueAtTime(Math.max(LEAST_PEAK, 0.5 * strength), t);
    g.gain.exponentialRampToValueAtTime(SILENT, t + 0.3);
    o.connect(g);
    g.connect(this.out());
    o.start(t);
    o.stop(t + 0.32);
  },

  /**
   * A boom: a sine dropping from 110 to 34 Hz in 0.7 s and rolling away over 1.3 s; thunder far off, a blast, a falling wall.
   * @param {number} strength Its peak is half of this.
   */
  boom(strength) {
    if (!this.ready()) return;
    const c = this.ctx,
      t = c.currentTime,
      o = c.createOscillator(),
      g = c.createGain();
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(34, t + 0.7);
    g.gain.setValueAtTime(Math.max(LEAST_PEAK, 0.5 * strength), t);
    g.gain.exponentialRampToValueAtTime(SILENT, t + 1.3);
    o.connect(g);
    g.connect(this.out());
    o.start(t);
    o.stop(t + 1.4);
  },

  /**
   * A drone: an oscillator gliding from one pitch towards another through a low-pass, with, if asked, a band of noise under it
   * that swells and dies with it; a beam of power, a hum of engines, a moan of wind in a gap.
   * @param {number} duration Seconds it lasts.
   * @param {object} tone
   * @param {OscillatorType} tone.type The oscillator's wave.
   * @param {number} tone.frequency Hertz at its start.
   * @param {number} tone.glide The share of `frequency` it has reached at its end.
   * @param {number} tone.cutoff Hertz of the low-pass it is heard through.
   * @param {number} tone.gain Its peak.
   * @param {number} tone.attack Seconds to its peak.
   * @param {{ frequency: number, q: number, gain: number, attack: number } | null} [hiss] A band-passed noise under it: its
   *   centre in hertz, its width, its peak, and seconds to its peak. It runs 10 ms past the tone.
   */
  drone(duration, tone, hiss = null) {
    if (!this.ready()) return;
    const c = this.ctx,
      t = c.currentTime;
    const o = c.createOscillator(),
      g = c.createGain();
    o.type = tone.type;
    o.frequency.setValueAtTime(tone.frequency, t);
    o.frequency.exponentialRampToValueAtTime(tone.frequency * tone.glide, t + duration);
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = tone.cutoff;
    g.gain.setValueAtTime(SILENT, t);
    g.gain.exponentialRampToValueAtTime(tone.gain, t + tone.attack);
    g.gain.exponentialRampToValueAtTime(SILENT, t + duration);
    o.connect(f);
    f.connect(g);
    g.connect(this.out());
    o.start(t);
    o.stop(t + duration + TAIL);
    if (hiss) {
      const src = c.createBufferSource(),
        nf = c.createBiquadFilter(),
        ng = c.createGain();
      src.buffer = this.noise;
      nf.type = 'bandpass';
      nf.frequency.value = hiss.frequency;
      nf.Q.value = hiss.q;
      ng.gain.setValueAtTime(SILENT, t);
      ng.gain.exponentialRampToValueAtTime(hiss.gain, t + hiss.attack);
      ng.gain.exponentialRampToValueAtTime(SILENT, t + duration);
      src.connect(nf);
      nf.connect(ng);
      ng.connect(this.out());
      src.start(t, this.random() * (this.noiseSeconds - 1));
      src.stop(t + duration + 0.06);
    }
  },
};
