/**
 * The building blocks of a soundscape's synthesised voices: a held tone, a sliding call, a snap of noise, a low thud and boom,
 * and a drone with a band of noise under it. Every one is built from Web Audio nodes when it is played (nothing is loaded) and
 * sent where the soundscape says (`out()`: through the panner of a placed sound, or straight to the master).
 *
 * They are methods of a soundscape made by `createSoundscape` (`this` is the soundscape) and do nothing while it cannot sound
 * (`ready()`), so a muted page or a browser that never lets sound start makes no node at all. A world composes its own motifs
 * from them (two tones a fifth apart, a ring of chimes) and passes them to `createSoundscape` as `voices`.
 *
 * @level matter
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
    const context = this.ctx,
      oscillator = context.createOscillator(),
      envelope = context.createGain(),
      t = context.currentTime + delay;
    oscillator.type = type || 'sine';
    oscillator.frequency.value = frequency;
    envelope.gain.setValueAtTime(SILENT, t);
    envelope.gain.exponentialRampToValueAtTime(Math.max(LEAST_PEAK, gain), t + Math.min(0.4, duration * 0.25));
    envelope.gain.exponentialRampToValueAtTime(SILENT, t + duration);
    oscillator.connect(envelope);
    envelope.connect(this.out());
    oscillator.start(t);
    oscillator.stop(t + duration + TAIL);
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
    const context = this.ctx,
      oscillator = context.createOscillator(),
      envelope = context.createGain(),
      t = context.currentTime + delay;
    oscillator.type = type || 'sine';
    oscillator.frequency.setValueAtTime(from, t);
    oscillator.frequency.exponentialRampToValueAtTime(to, t + duration);
    envelope.gain.setValueAtTime(SILENT, t);
    envelope.gain.exponentialRampToValueAtTime(Math.max(LEAST_PEAK, gain), t + duration * 0.2);
    envelope.gain.exponentialRampToValueAtTime(SILENT, t + duration);
    oscillator.connect(envelope);
    envelope.connect(this.out());
    oscillator.start(t);
    oscillator.stop(t + duration + TAIL);
  },

  /**
   * A snap: a few hundredths of a second of bright noise (high-passed at 1.4 to 4 kHz), as a log in a fire splits or a blow
   * lands. It starts within 30 ms, so that snaps played together do not fall on one instant.
   * @param {number} gain Its peak, at once.
   */
  crack(gain) {
    if (!this.ready()) return;
    const context = this.ctx,
      src = context.createBufferSource(),
      filter = context.createBiquadFilter(),
      envelope = context.createGain(),
      t = context.currentTime + this.random() * 0.03;
    src.buffer = this.noise;
    filter.type = 'highpass';
    filter.frequency.value = 1400 + this.random() * 2600;
    envelope.gain.setValueAtTime(Math.max(LEAST_PEAK, gain), t);
    envelope.gain.exponentialRampToValueAtTime(SILENT, t + 0.03 + this.random() * 0.05);
    src.connect(filter);
    filter.connect(envelope);
    envelope.connect(this.out());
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
    const context = this.ctx,
      t = context.currentTime,
      oscillator = context.createOscillator(),
      envelope = context.createGain();
    oscillator.frequency.setValueAtTime(150, t);
    oscillator.frequency.exponentialRampToValueAtTime(48, t + 0.16);
    envelope.gain.setValueAtTime(Math.max(LEAST_PEAK, 0.5 * strength), t);
    envelope.gain.exponentialRampToValueAtTime(SILENT, t + 0.3);
    oscillator.connect(envelope);
    envelope.connect(this.out());
    oscillator.start(t);
    oscillator.stop(t + 0.32);
  },

  /**
   * A boom: a sine dropping from 110 to 34 Hz in 0.7 s and rolling away over 1.3 s; thunder far off, a blast, a falling wall.
   * @param {number} strength Its peak is half of this.
   */
  boom(strength) {
    if (!this.ready()) return;
    const context = this.ctx,
      t = context.currentTime,
      oscillator = context.createOscillator(),
      envelope = context.createGain();
    oscillator.frequency.setValueAtTime(110, t);
    oscillator.frequency.exponentialRampToValueAtTime(34, t + 0.7);
    envelope.gain.setValueAtTime(Math.max(LEAST_PEAK, 0.5 * strength), t);
    envelope.gain.exponentialRampToValueAtTime(SILENT, t + 1.3);
    oscillator.connect(envelope);
    envelope.connect(this.out());
    oscillator.start(t);
    oscillator.stop(t + 1.4);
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
    const context = this.ctx,
      t = context.currentTime;
    const oscillator = context.createOscillator(),
      envelope = context.createGain();
    oscillator.type = tone.type;
    oscillator.frequency.setValueAtTime(tone.frequency, t);
    oscillator.frequency.exponentialRampToValueAtTime(tone.frequency * tone.glide, t + duration);
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = tone.cutoff;
    envelope.gain.setValueAtTime(SILENT, t);
    envelope.gain.exponentialRampToValueAtTime(tone.gain, t + tone.attack);
    envelope.gain.exponentialRampToValueAtTime(SILENT, t + duration);
    oscillator.connect(filter);
    filter.connect(envelope);
    envelope.connect(this.out());
    oscillator.start(t);
    oscillator.stop(t + duration + TAIL);
    if (hiss) {
      const src = context.createBufferSource(),
        hissFilter = context.createBiquadFilter(),
        hissEnvelope = context.createGain();
      src.buffer = this.noise;
      hissFilter.type = 'bandpass';
      hissFilter.frequency.value = hiss.frequency;
      hissFilter.Q.value = hiss.q;
      hissEnvelope.gain.setValueAtTime(SILENT, t);
      hissEnvelope.gain.exponentialRampToValueAtTime(hiss.gain, t + hiss.attack);
      hissEnvelope.gain.exponentialRampToValueAtTime(SILENT, t + duration);
      src.connect(hissFilter);
      hissFilter.connect(hissEnvelope);
      hissEnvelope.connect(this.out());
      src.start(t, this.random() * (this.noiseSeconds - 1));
      src.stop(t + duration + 0.06);
    }
  },
};
