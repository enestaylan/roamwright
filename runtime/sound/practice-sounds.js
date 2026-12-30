/**
 * Somebody who practises behind an open window: a piano, a violin or a clarinet that goes up and down a scale, breaks a chord, tries a phrase, slips in it and begins it again. What is played is made up
 * anew each time out of the steps of a scale; no recording and no known piece is played.
 *
 * The three instruments are voices of a soundscape made by `createSoundscape` (`this` is the soundscape); `practiceSounds` gives the rows by which they are heard out of the rooms of a music school or a flat.
 *
 * ```js
 * import { practiceSounds } from 'roamwright/runtime/sound/practice-sounds.js';
 * import { createSoundPlaces } from 'roamwright/runtime/sound/sound-places.js';
 * import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';
 *
 * const sound = createSoundscape({ host: {}, listenerAt: () => ({ x: 0, y: 2, z: 0 }) }),
 *   places = createSoundPlaces(practiceSounds({ rooms: [{ at: [12, 5, -8], plays: 'piano' }, { at: [18, 5, -8], plays: 'violin' }], hours: [9, 18] }));
 * places.play(sound, 15); // as `also` of `createWorldSound`
 * ```
 *
 * @level part
 * @need a music school one hears from the street, somebody practising the piano or the violin behind a window
 * @module
 */
import { noteOver } from './sound-town.js';

/** The steps of the scales they practise, half tones over the first note. */
export const SCALES = Object.freeze({
  major: Object.freeze([0, 2, 4, 5, 7, 9, 11]),
  minor: Object.freeze([0, 2, 3, 5, 7, 8, 11]),
});

const stepOf = (scale, degree) => scale[((degree % scale.length) + scale.length) % scale.length] + 12 * Math.floor(degree / scale.length),
  UP_AND_DOWN = [0, 1, 2, 3, 4, 5, 6, 7, 6, 5, 4, 3, 2, 1, 0],
  BROKEN = [0, 2, 4, 7, 4, 2, 0, 3, 5, 7, 5, 3, 1, 4, 6, 8, 6, 4, 0];

/**
 * What is played in one go: a scale, broken chords, or a phrase that breaks off at a slip and is begun again.
 *
 * @param {() => number} random 0 to 1. @param {object} [o] @param {readonly number[]} [o.scale] The steps of its scale; major or minor by chance unless given.
 * @param {number} [o.pace] Seconds a note; 0.22 to 0.42 by chance unless given.
 * @returns {{ notes: number[][], pace: number }} `[half tones over the root, notes long, rest before it in notes]` of each.
 */
export function practisedPhrase(random, { scale = random() < 0.6 ? SCALES.major : SCALES.minor, pace = 0.22 + 0.2 * random() } = {}) {
  const what = random(),
    plain = degrees => degrees.map((degree, i) => [stepOf(scale, degree), i === degrees.length - 1 ? 3 : 1, 0]);
  if (what < 0.34) return { notes: plain(UP_AND_DOWN), pace };
  if (what < 0.62) return { notes: plain(BROKEN), pace };
  // a phrase of its own: small steps, now and then a leap, home at the end
  let degree = [0, 2, 4][Math.floor(random() * 3)];
  const phrase = Array.from({ length: 7 + Math.floor(random() * 5) }, () => {
      const note = [stepOf(scale, degree), random() < 0.25 ? 2 : 1, 0];
      degree = Math.max(-2, Math.min(9, degree + (random() < 0.2 ? 3 : 1) * (random() < 0.5 ? -1 : 1)));
      return note;
    }),
    slips = 3 + Math.floor(random() * (phrase.length - 4)),
    [wrong] = phrase[slips],
    again = phrase.map(([note, long], i) => [note, long, i ? 0 : 3]);
  return { notes: [...phrase.slice(0, slips), [wrong + 1, 1, 0], ...again, [0, 4, 0]], pace };
}

// Each note of a phrase in turn: when, how high, and for how long.
function played(sound, { root, notes, pace }, each) {
  let from = 0;
  for (const [note, long = 1, rest = 0] of notes) {
    from += rest * pace;
    each(noteOver(root, note), from, long * pace, 0.8 + 0.2 * sound.random());
    from += long * pace * (0.97 + 0.06 * sound.random());
  }
}

/** The voices of those who practise, mixed into every soundscape. */
export const practiceVoices = {
  /**
   * A phrase on a piano: struck strings that ring on into the next note.
   * @param {number} strength @param {object} [o] @param {number} [o.root=262] Hertz of the first note. @param {number[][]} [o.notes] As `practisedPhrase` gives them.
   * @param {number} [o.pace=0.3] Seconds a note. @param {number} [o.through=1500] Hertz over which the window and the wall let little through.
   */
  piano(strength, { root = 262, notes = [[0], [4], [7], [12, 3]], pace = 0.3, through = 1500 } = {}) {
    if (!this.ready()) return;
    played(this, { root, notes, pace }, (frequency, from, long, touch) => {
      for (const [times, share, lasts] of [[1, 1, 1], [2.002, 0.4, 0.6], [3.008, 0.16, 0.35]]) // prettier-ignore
        this.swell({ frequency: frequency * times, from, long: 0.01, gain: 0.034 * share * touch * strength, type: 'triangle', cutoff: through, rise: 0.005, fall: (0.7 + long) * lasts }); // prettier-ignore
    });
  },

  /**
   * A phrase on a violin, bowed: two strings' worth of sound a hair apart, each note leaning into the next.
   * @param {number} strength @param {object} [o] @param {number} [o.root=392] Hertz. @param {number[][]} [o.notes] As `practisedPhrase` gives them. @param {number} [o.pace=0.36] Seconds a note.
   * @param {number} [o.through=1900] Hertz.
   */
  violin(strength, { root = 392, notes = [[0], [2], [4], [5], [7, 3]], pace = 0.36, through = 1900 } = {}) {
    if (!this.ready()) return;
    played(this, { root, notes, pace }, (frequency, from, long, touch) => {
      for (const [times, share] of [[1, 1], [1.0035, 0.7]]) // prettier-ignore
        this.swell({ frequency: frequency * times, from, long: Math.max(0.02, long - 0.07), gain: 0.012 * share * touch * strength, type: 'sawtooth', cutoff: through, rise: 0.07, fall: 0.13 }); // prettier-ignore
    });
  },

  /**
   * A phrase on a clarinet: hollow, for its reed gives every other partial alone.
   * @param {number} strength @param {object} [o] @param {number} [o.root=233] Hertz. @param {number[][]} [o.notes] As `practisedPhrase` gives them. @param {number} [o.pace=0.34] Seconds a note.
   * @param {number} [o.through=1300] Hertz.
   */
  clarinet(strength, { root = 233, notes = [[0], [2], [4], [7, 3]], pace = 0.34, through = 1300 } = {}) {
    if (!this.ready()) return;
    played(this, { root, notes, pace }, (frequency, from, long, touch) =>
      this.swell({ frequency, from, long: Math.max(0.02, long - 0.05), gain: 0.012 * touch * strength, type: 'square', cutoff: through, rise: 0.04, fall: 0.08 }),
    ); // prettier-ignore
  },
};

// The first notes each is practised from: the keys pupils begin with.
const ROOTS = { piano: [196, 220, 262, 294], violin: [294, 392, 440], clarinet: [175, 196, 233] };

/**
 * The rows by which they are heard.
 *
 * @param {object} o
 * @param {{ at: number[], plays: 'piano' | 'violin' | 'clarinet' }[]} o.rooms Where somebody practises: the middle of the window, `[x, y, z]`, metres, and what they play.
 * @param {number[]} [o.hours=[9, 18]] From when to when. @param {number} [o.heard=70] Metres.
 * @param {number[]} [o.every=[14, 46]] The least and the most seconds from one phrase to the next. @param {number} [o.strength=1]
 * @returns {import('./sound-places.js').SoundPlace[]} Rows for `createSoundPlaces`.
 */
export const practiceSounds = ({ rooms, hours = [9, 18], heard = 70, every = [14, 46], strength = 1 }) =>
  rooms.map(({ at, plays }) => {
    if (!ROOTS[plays]) throw new RangeError(`Nobody practises the "${plays}": there are ${Object.keys(ROOTS).join(', ')}`);
    return {
      ...{ voice: plays, at, every, hours, heard, strength },
      with: random => ({ root: ROOTS[plays][Math.floor(random() * ROOTS[plays].length)], ...practisedPhrase(random) }),
    };
  });
