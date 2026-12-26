/**
 * The sounds of a fall through the air, methods of a soundscape as those of sound-voices.js are: the air that rushes past a
 * body, and the cry of somebody who falls awake. Both grow with the speed of the fall and stop short as it ends.
 *
 * ```js
 * const gain = rushOfAir(22); // at twenty-two metres a second
 * ```
 *
 * @level matter
 * @need the air rushing past somebody who falls
 * @module
 */

const GRAVITY = 9.81, // metres a second squared
  STEPS = 6, // points the growing sound is drawn through
  SILENT = 0.0001, // the gain an envelope starts from and falls to
  STOPS = 0.07, // seconds in which it is cut off as the ground is met
  RUSH = { gain: 0.0021, power: 1.7, most: 0.3, low: 180, rises: 34, wide: 0.8 }, // the air's loudness by a power of metres a second, and its pitch, hertz
  CRY = { from: 5, full: 16, gain: 0.11, low: 190, high: 330, breath: 2.6, shake: 6.5 }; // metres a second it begins and is at its height at; hertz; seconds one breath lasts
const THROAT = [
  [780, 6, 1],
  [1180, 8, 0.6],
  [2700, 9, 0.22],
]; // an open mouth's resonances: hertz, width, share

/** How loud the air rushes past something that goes through it at `pace` metres a second: a gain. */
export const rushOfAir = pace => Math.min(RUSH.most, RUSH.gain * Math.max(0, pace) ** RUSH.power);

/** The voices of a fall, mixed into every soundscape. */
export const fallVoices = {
  /**
   * The rush of the air past something that falls, louder and higher as it gathers speed.
   * @param {number} seconds Until it is stopped.
   * @param {number} [speed=0] Metres a second it falls at already.
   */
  fallingAir(seconds, speed = 0) {
    if (!this.ready()) return;
    const context = this.ctx,
      t = context.currentTime,
      src = context.createBufferSource(),
      band = context.createBiquadFilter(),
      gain = context.createGain();
    src.buffer = this.noise;
    src.loop = true;
    band.type = 'bandpass';
    band.Q.value = RUSH.wide;
    gain.gain.setValueAtTime(SILENT, t);
    band.frequency.setValueAtTime(RUSH.low, t);
    for (let i = 1; i <= STEPS; i++) {
      const at = (seconds * i) / STEPS,
        pace = speed + GRAVITY * at;
      gain.gain.exponentialRampToValueAtTime(Math.max(2 * SILENT, rushOfAir(pace)), t + at);
      band.frequency.exponentialRampToValueAtTime(RUSH.low + RUSH.rises * pace, t + at);
    }
    gain.gain.exponentialRampToValueAtTime(SILENT, t + seconds + STOPS);
    src.connect(band);
    band.connect(gain);
    gain.connect(this.out());
    src.start(t, this.random() * (this.noiseSeconds - 1));
    src.stop(t + seconds + STOPS);
  },

  /**
   * The cry of one who falls awake: it breaks out once the fall is past a stumble, rises with the speed, and lasts a breath at most.
   * @param {number} seconds Until the ground.
   * @param {number} [speed=0] Metres a second they fall at already.
   * @param {number} [pitch=1] How high the voice is: 1 a man's, about 1.6 a woman's.
   */
  fallingCry(seconds, speed = 0, pitch = 1) {
    const waits = Math.max(0, (CRY.from - speed) / GRAVITY),
      lasts = Math.min(CRY.breath, seconds - waits);
    if (!this.ready() || lasts < 0.15) return;
    const audio = this.ctx,
      t = audio.currentTime + waits,
      height = Math.min(1, (speed + GRAVITY * (waits + lasts)) / CRY.full),
      voice = audio.createOscillator(),
      gain = audio.createGain(),
      note = pitch * (0.92 + 0.16 * this.random());
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(CRY.low * note, t);
    const beats = Math.max(2, Math.round(lasts * CRY.shake * 2));
    for (let i = 1; i <= beats; i++) {
      const on = i / beats,
        climbs = CRY.low + (CRY.high - CRY.low) * height * Math.sqrt(on);
      voice.frequency.exponentialRampToValueAtTime(climbs * note * (1 + (i % 2 ? 0.025 : -0.025)), t + lasts * on);
    }
    gain.gain.setValueAtTime(SILENT, t);
    gain.gain.exponentialRampToValueAtTime(CRY.gain * (0.35 + 0.3 * height), t + Math.min(0.12, lasts / 3));
    gain.gain.exponentialRampToValueAtTime(CRY.gain * (0.4 + 0.6 * height), t + lasts);
    gain.gain.exponentialRampToValueAtTime(SILENT, t + lasts + STOPS);
    for (const [frequency, wide, share] of THROAT) {
      const mouth = audio.createBiquadFilter(),
        part = audio.createGain();
      mouth.type = 'bandpass';
      mouth.frequency.value = frequency * Math.sqrt(pitch);
      mouth.Q.value = wide;
      part.gain.value = share;
      voice.connect(mouth);
      mouth.connect(part);
      part.connect(gain);
    }
    gain.connect(this.out());
    voice.start(t);
    voice.stop(t + lasts + STOPS);
  },
};
