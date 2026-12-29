/**
 * The sounds of a town and its harbour: a ship's horn, a tram's or a church's bell, a car's horn and a siren, a glass set down, a coffee machine's steam, a plucked string with whole phrases for
 * it, and a voice that sings without words, heard from far. Each is made of oscillators and noise as it is asked for; no recording is played.
 *
 * They are methods of a soundscape made by `createSoundscape` (`this` is the soundscape) and do nothing while it cannot sound.
 *
 * ```js
 * const sound = createSoundscape({ host: {}, listenerAt: () => camera.position });
 * sound.placed(120, 9, 400, () => sound.shipHorn(1, { pitch: 118, blasts: [1.6, 0.5] }), 900);
 * sound.bell(1, { pitch: 1050, strokes: 2, every: 0.16 }); // a tram that asks for the way
 * sound.bell(1, { pitch: 262, strokes: 6, every: 1.9, rings: 5 }); // a church's
 * sound.bell(0.7, { pitch: noteOver(262, 7), strokes: 5, every: 2.3, rings: 5 }); // and one a fifth higher
 * sound.steam(1, { long: 4 }); // milk at a coffee machine
 * sound.lute(1, { root: 147, notes: [0, 1.5, 3, 5, 3, 1.5, 0], pace: 0.21 });
 * sound.farSong(1, { root: 196, line: [[0, 1.2], [5, 2.4], [7, 3], [5, 1]] });
 * ```
 *
 * @level part
 * @need a harbour's horns, a tram's bell, a lute, and singing from far off
 * @module
 */

const SILENT = 0.0001,
  TAIL = 0.05;
// What a struck bell sounds of: times its pitch, how loud, and how long against the lowest.
const PARTIALS = [[0.5, 0.35, 1], [1, 1, 0.8], [1.19, 0.5, 0.6], [1.5, 0.3, 0.5], [2, 0.55, 0.42], [2.74, 0.22, 0.26], [3.76, 0.13, 0.16]]; // prettier-ignore
// The colours of an open mouth: hertz, how narrow, how loud.
const MOUTH = [[640, 5, 1], [1080, 7, 0.55], [2500, 9, 0.16]]; // prettier-ignore

/**
 * A note so many semitones over another.
 * @param {number} root Hertz. @param {number} steps Halves and quarters between them count too; under it if less than 0.
 * @returns {number} Hertz.
 */
export const noteOver = (root, steps) => root * 2 ** (steps / 12);

/** The voices of a town, mixed into every soundscape. */
export const townVoices = {
  /**
   * A ship's horn: two reeds a little apart, felt as much as heard.
   * @param {number} strength @param {object} [o] @param {number} [o.pitch=118] Hertz; a small boat's is 200 and more. @param {number[]} [o.blasts=[1.8]] How long each lasts, seconds.
   */
  shipHorn(strength, { pitch = 118, blasts = [1.8] } = {}) {
    let from = 0;
    for (const long of blasts) {
      for (const [times, share] of [
        [1, 1],
        [1.335, 0.7],
        [2.01, 0.25],
      ])
        // prettier-ignore
        this.swell({ frequency: pitch * times, from, long, gain: 0.075 * share * strength, type: 'sawtooth', cutoff: pitch * 5.5, rise: 0.09, fall: 0.35 });
      from += long + 0.45;
    }
  },

  /**
   * A bell struck once or more.
   * @param {number} strength @param {object} [o] @param {number} [o.pitch=1050] Hertz. @param {number} [o.strokes=2] @param {number} [o.every=0.18] Seconds. @param {number} [o.rings=0.9]
   *   Seconds each stroke is heard.
   */
  bell(strength, { pitch = 1050, strokes = 2, every = 0.18, rings = 0.9 } = {}) {
    if (!this.ready()) return;
    for (let i = 0; i < strokes; i++)
      for (const [times, share, lasts] of PARTIALS)
        this.swell({
          frequency: pitch * times,
          from: i * every,
          long: 0.004,
          gain: 0.04 * share * strength,
          rise: 0.003,
          fall: rings * lasts,
        });
  },

  /**
   * A car's horn, a tap or longer.
   * @param {number} strength @param {object} [o] @param {number} [o.pitch=410] Hertz. @param {number[]} [o.taps=[0.14]] Seconds each.
   */
  carHorn(strength, { pitch = 410, taps = [0.14] } = {}) {
    let from = 0;
    for (const long of taps) {
      for (const times of [1, 1.26])
        this.swell({
          frequency: pitch * times,
          from,
          long,
          gain: 0.022 * strength,
          type: 'sawtooth',
          cutoff: 2100,
          rise: 0.012,
          fall: 0.05,
        });
      from += long + 0.12;
    }
  },

  /**
   * The siren of a car in a hurry, wailing up and down or yelping, as it is heard some streets away.
   * @param {number} strength @param {object} [o] @param {number[]} [o.between=[620, 1280]] Hertz, its lowest and its highest. @param {number} [o.every=3.4] Seconds from one wail to the
   *   next; under a second it yelps. @param {number} [o.long=10] Seconds in all.
   */
  siren(strength, { between: [low, high] = [620, 1280], every = 3.4, long = 10 } = {}) {
    if (!this.ready() || strength <= SILENT) return;
    const context = this.ctx,
      reed = context.createOscillator(),
      muffle = context.createBiquadFilter(),
      envelope = context.createGain(),
      start = context.currentTime,
      gain = 0.02 * strength;
    reed.type = 'triangle';
    muffle.type = 'lowpass';
    muffle.frequency.value = high * 1.7;
    reed.frequency.setValueAtTime(low, start);
    for (let from = 0; from < long; from += every) {
      reed.frequency.exponentialRampToValueAtTime(high, start + from + every * 0.4);
      reed.frequency.exponentialRampToValueAtTime(low, start + from + every);
    }
    // it comes near and is gone again
    envelope.gain.setValueAtTime(SILENT, start);
    envelope.gain.exponentialRampToValueAtTime(gain, start + long * 0.4);
    envelope.gain.exponentialRampToValueAtTime(SILENT, start + long);
    reed.connect(muffle);
    muffle.connect(envelope);
    envelope.connect(this.out());
    reed.start(start);
    reed.stop(start + long + TAIL);
  },

  /** A glass set on its saucer, a spoon in it. @param {number} strength */
  glass(strength) {
    const pitch = 2700 + this.random() * 1500,
      taps = 1 + Math.floor(this.random() * 4);
    for (let i = 0; i < taps; i++)
      for (const [times, share] of [[1, 1], [2.32, 0.45]]) // prettier-ignore
        this.swell({ frequency: pitch * times * (1 + 0.02 * this.random()), from: i * 0.13 + this.random() * 0.03, long: 0.002, gain: 0.011 * share * strength, rise: 0.002, fall: 0.16 }); // prettier-ignore
  },

  /**
   * Steam let into a jug of milk: a hiss that sinks as the milk warms.
   * @param {number} strength @param {object} [o] @param {number} [o.long=5] Seconds.
   */
  steam(strength, { long = 5 } = {}) {
    if (!this.ready() || strength <= SILENT) return;
    const context = this.ctx,
      source = context.createBufferSource(),
      filter = context.createBiquadFilter(),
      envelope = context.createGain(),
      start = context.currentTime;
    source.buffer = this.noise;
    source.loop = true;
    filter.type = 'bandpass';
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(5200, start);
    filter.frequency.exponentialRampToValueAtTime(1500, start + long);
    envelope.gain.setValueAtTime(SILENT, start);
    envelope.gain.exponentialRampToValueAtTime(0.045 * strength, start + 0.12);
    envelope.gain.setValueAtTime(0.045 * strength, start + long * 0.9);
    envelope.gain.exponentialRampToValueAtTime(SILENT, start + long);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(this.out());
    source.start(start);
    source.stop(start + long + TAIL);
  },

  /**
   * A plucked string: bright as it is struck, dull as it dies.
   * @param {number} frequency Hertz. @param {number} from Seconds from now. @param {number} gain Its peak. @param {number} [rings=1.1] Seconds it is heard.
   */
  pluck(frequency, from, gain, rings = 1.1) {
    for (const [times, share, lasts, type] of [
      [1, 1, 1, 'triangle'],
      [2.003, 0.45, 0.6, 'triangle'],
      [3.01, 0.26, 0.35, 'sine'],
      [1.004, 0.4, 0.8, 'sawtooth'],
    ])
      // prettier-ignore
      this.swell({ frequency: frequency * times, from, long: 0.002, gain: gain * share, type, cutoff: Math.min(5200, frequency * 7), rise: 0.004, fall: rings * lasts });
  },

  /**
   * A phrase on a long-necked lute, each note struck with its drone.
   * @param {number} strength @param {object} [o] @param {number} [o.root=147] Hertz of the open string. @param {number[]} [o.notes] Half tones over it, a quarter tone by halves of them.
   * @param {number} [o.pace=0.22] Seconds a note.
   */
  lute(strength, { root = 147, notes = [0, 1.5, 3, 5, 3, 1.5, 0], pace = 0.22 } = {}) {
    if (!this.ready()) return;
    let from = 0;
    notes.forEach((note, i) => {
      const long = i === notes.length - 1 ? 2 : this.random() < 0.18 ? 2 : 1;
      this.pluck(noteOver(root * 2, note), from, 0.03 * strength * (0.75 + 0.25 * this.random()));
      if (i % 4 === 0) this.pluck(root, from, 0.018 * strength, 1.6);
      from += pace * long * (0.97 + 0.06 * this.random());
    });
  },

  /**
   * One who sings without words, far off, from note to note without a break.
   * @param {number} strength @param {object} [o] @param {number} [o.root=196] Hertz. @param {number[][]} [o.line] `[half tones over it, seconds]` of each note. @param {number}
   *   [o.quiver=0.012] How far its pitch trembles, a share. @param {number} [o.from=0] Seconds from now.
   */
  farSong(
    strength,
    {
      root = 196,
      line = [
        [0, 1.2],
        [5, 2.4],
        [7, 3],
        [5, 1.4],
      ],
      quiver = 0.012,
      from = 0,
    } = {},
  ) {
    // prettier-ignore
    if (!this.ready()) return;
    const context = this.ctx,
      start = context.currentTime + from,
      long = line.reduce((sum, [, seconds]) => sum + seconds, 0),
      reed = context.createOscillator(),
      breath = context.createGain();
    reed.type = 'sawtooth';
    let at = start;
    reed.frequency.setValueAtTime(noteOver(root, line[0][0]), start);
    breath.gain.setValueAtTime(SILENT, start);
    line.forEach(([note, seconds], i) => {
      const pitch = noteOver(root, note);
      reed.frequency.exponentialRampToValueAtTime(pitch, at + Math.min(0.16, seconds * 0.3));
      // a voice settles on its note, then trembles about it
      for (let t = 0.3; t < seconds; t += 0.09)
        reed.frequency.exponentialRampToValueAtTime(pitch * (1 + quiver * (Math.round(t / 0.09) % 2 ? 1 : -1) * Math.min(1, t)), at + t);
      breath.gain.exponentialRampToValueAtTime(
        0.05 * strength * (i === line.length - 1 ? 0.6 : 0.8 + 0.2 * this.random()),
        at + seconds * 0.35,
      );
      at += seconds;
    });
    breath.gain.exponentialRampToValueAtTime(SILENT, start + long);
    for (const [frequency, q, share] of MOUTH) {
      const mouth = context.createBiquadFilter(),
        part = context.createGain();
      mouth.type = 'bandpass';
      mouth.frequency.value = frequency;
      mouth.Q.value = q;
      part.gain.value = share;
      reed.connect(mouth);
      mouth.connect(part);
      part.connect(breath);
    }
    breath.connect(this.out());
    reed.start(start);
    reed.stop(start + long + TAIL);
  },

  /**
   * One oscillator that rises, holds and dies away: what the others are made of.
   * @param {{ frequency: number, from?: number, long: number, gain: number, type?: OscillatorType, cutoff?: number, rise?: number, fall?: number }} o Hertz, seconds from now, seconds it
   *   holds, its peak, its make, hertz of the low-pass it is heard through, seconds to its peak and from there to silence.
   */
  swell({ frequency, from = 0, long, gain, type = 'sine', cutoff = 0, rise = 0.01, fall = 0.1 }) {
    if (!this.ready() || gain <= SILENT) return;
    const context = this.ctx,
      reed = context.createOscillator(),
      envelope = context.createGain(),
      t = context.currentTime + from,
      end = t + rise + long + fall;
    reed.type = type;
    reed.frequency.value = frequency;
    envelope.gain.setValueAtTime(SILENT, t);
    envelope.gain.exponentialRampToValueAtTime(gain, t + rise);
    envelope.gain.setValueAtTime(gain, t + rise + long);
    envelope.gain.exponentialRampToValueAtTime(SILENT, end);
    if (cutoff) {
      const muffle = context.createBiquadFilter();
      muffle.type = 'lowpass';
      muffle.frequency.value = cutoff;
      reed.connect(muffle);
      muffle.connect(envelope);
    } else reed.connect(envelope);
    envelope.connect(this.out());
    reed.start(t);
    reed.stop(end + TAIL);
  },
};
