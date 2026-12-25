/**
 * Synthesised voices of what no smith made: the hum of a beam of fire, ice or darkness, the clap of one that bursts, and the two chords a
 * film opens and closes with.
 *
 * They are methods of a soundscape made by `createSoundscape` (`this` is the soundscape) and do nothing while it cannot sound.
 *
 * ```js
 * soundscape.placed(x, y, z, () => soundscape.beamHum('ice', 1.2), 220);
 * soundscape.placed(x, y, z, () => soundscape.powerBurst('fire', 2), 240);
 * soundscape.sting(); // a film begins
 * ```
 * @level part
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';

const isDark = kind => kind === 'dark' || kind === 'shadow';

/** The voices of beams and bursts of power, mixed into every soundscape. */
export const powerVoices = {
  /**
   * A beam's hum: a low sine for darkness, a rising triangle for ice, a sawtooth for fire and the rest, a band of noise under all but ice,
   * and a snap as it leaves.
   * @param {string} [kind='fire'] `fire`, `ice`, `dark`, `shadow`, or any other.
   * @param {number} [seconds=1.2] How long it lasts, held to 0.35 to 2.4.
   */
  beamHum(kind = 'fire', seconds = 1.2) {
    if (!this.ready()) return;
    const span = clamp(seconds, 0.35, 2.4),
      dark = isDark(kind),
      ice = kind === 'ice',
      fire = kind === 'fire',
      tone = {
        type: dark ? 'sine' : ice ? 'triangle' : 'sawtooth',
        frequency: dark ? 68 : ice ? 640 : fire ? 118 : 185,
        glide: ice ? 1.18 : 0.86,
        cutoff: ice ? 2200 : dark ? 240 : 620,
        gain: dark ? 0.075 : 0.048,
        attack: Math.min(0.25, span * 0.3),
      },
      breath = {
        frequency: fire ? 650 : dark ? 280 : 1200,
        q: fire ? 0.8 : 1.5,
        gain: fire ? 0.075 : 0.04,
        attack: Math.min(0.2, span * 0.25),
      };
    this.drone(span, tone, ice ? null : breath);
    this.crack(ice ? 0.055 : 0.04);
  },
  /**
   * A burst of power, by its element and its size.
   * @param {string} [kind='fire'] `fire`, `earth`, `ice`, `dark`, `shadow`, or any other.
   * @param {number} [size=1] Metres across.
   */
  powerBurst(kind = 'fire', size = 1) {
    if (!this.ready()) return;
    const scale = clamp(0.45 + size * 0.22, 0.4, 1.35);
    if (kind === 'fire' || kind === 'earth') {
      this.boom(0.32 * scale);
      this.crack(0.08 * scale);
    } else if (kind === 'ice') {
      this.tone(1850 + this.random() * 600, 0, 0.22, 0.03 * scale, 'triangle');
      this.tone(2700 + this.random() * 800, 0.03, 0.18, 0.02 * scale, 'sine');
      this.crack(0.075 * scale);
    } else if (isDark(kind)) {
      this.thud(0.42 * scale);
      this.beamHum(kind, 0.65);
    } else {
      this.tone(420 + this.random() * 140, 0, 0.3, 0.035 * scale, 'triangle');
      this.crack(0.065 * scale);
    }
  },
  /** A film's opening: a low fifth swelling under a high note. */
  sting() {
    if (!this.ready()) return;
    this.tone(98, 0, 5, 0.16);
    this.tone(146.8, 0.1, 5, 0.1);
    this.tone(196, 0.5, 4, 0.05, 'triangle');
    this.tone(784, 0.8, 2.4, 0.025);
  },
  /** A film's close: a rising major arpeggio. */
  chime() {
    if (!this.ready()) return;
    [523.3, 659.3, 784, 1046.5].forEach((pitch, i) => this.tone(pitch, i * 0.16, 1.8, 0.07));
  },
};
