/**
 * The bursts of a film that go on for a while: smoke off a row of fires, spirits that circle somebody, the spray and the silt along a wave that runs
 * over the land. Told once with its beat, its places and what changes on the way, in place of a loop over seconds. Each gives rows of a scene's script
 * (`scene-script.js`), to be put among the others.
 *
 * ```js
 * import { burstSteps, frontSteps } from 'roamwright/runtime/films/burst-steps.js';
 *
 * burstSteps({ kind: 'smoke', from: 4, to: 9, every: 1.5, at: [[0, 2, 0], [6, 2, 1]], count: 10, size: 2 }); // by turns off two fires
 * // a wall of water, 12 m high at first and 3 m at last, comes 200 m nearer in ten seconds
 * frontSteps({ kind: 'spray', from: 20, to: 30, every: 0.8, marks: [[20, -200], [30, 0]], along: [-40, 0, 40], over: [12, 3], count: 50, size: [6, 3], speed: [12, 7] });
 * ```
 *
 * @level part
 * @need smoke, sparks or spray that goes on through a film, at many places or along a front that moves, without a loop
 * @module
 */
import { betweenMarks } from '../../math/numbers/between.js';
import { lerp } from '../../math/numbers/scalar.js';

const GOLDEN = [0.61803399, 0.7548777], // steps of a share of 1 that never fall into a pattern the eye finds
  hundredths = value => Math.round(value * 100) / 100,
  strayed = (value, reach, i, step) => (reach ? hundredths(value + reach * (2 * ((i * step + 0.5) % 1) - 1)) : value);

// The seconds of a beat, each with its place in the row.
const beatsOf = (from, to, every) =>
  Array.from({ length: Math.max(1, Math.ceil((to - from) / every - 1e-6)) }, (_, i) => [hundredths(from + i * every), i]);

/**
 * Bursts on a beat, at one place or at several by turns.
 *
 * @param {object} told
 * @param {string} told.kind Which burst.
 * @param {number} told.from The second of the first, and `to`, by which the last has come.
 * @param {number} told.to
 * @param {number} told.every Seconds from one to the next.
 * @param {Array<string | Array>} told.at Where, by turns: somebody's id (`'ann'`, `'ann:eyes'`), or `[x, height, z]`, where the height may be `['ground', metres]`.
 * @param {number} told.count How many of them, and `size`, how large, and `speed`, how fast they leave; what a burst's own row takes.
 * @param {number} told.size
 * @param {number} [told.speed]
 * @param {[number, number]} [told.strays=[0, 0]] Metres in x and in z each may come beside its place, no two alike.
 * @param {number} [told.nth=1] Only at every so many beats of `every`.
 * @param {[number, number][]} [told.but=[]] Spans of seconds, `[from, to]`, in which there are none; the places go on by turns through them.
 * @returns {Array[]} The steps: `[second, 'burst', kind, where, count, size, speed]`.
 */
export const burstSteps = ({ kind, from, to, every, at, count, size, speed, strays: [sx, sz] = [0, 0], nth = 1, but = [] }) =>
  beatsOf(from, to, every)
    .filter(([t, i]) => i % nth === 0 && !but.some(([a, b]) => t >= a && t < b))
    .map(([t, i]) => {
      const place = at[i % at.length],
        where = typeof place === 'string' ? place : [strayed(place[0], sx, i, GOLDEN[0]), place[1], strayed(place[2], sz, i, GOLDEN[1])];
      return [t, 'burst', kind, where, count, size, ...(speed === undefined ? [] : [speed])];
    });

/**
 * Bursts all along a front that comes on: a wave, a wall of fire, the dust before a charge.
 *
 * What is told as a pair `[first, last]` goes from the one to the other as the front goes from its first place to its last.
 *
 * @param {object} told
 * @param {string} told.kind Which burst.
 * @param {number} told.from The second of the first row, and `to`, by which the last has come.
 * @param {number} told.to
 * @param {number} told.every Seconds from one row to the next.
 * @param {number[][]} told.marks Where the front is and when: `[second, metres]`, two or more.
 * @param {boolean} [told.eases=false] It leaves each mark gently and comes to the next so.
 * @param {'x' | 'z'} [told.goes='z'] Along which it goes; its row lies along the other.
 * @param {number[]} told.along Where along the front they are, metres.
 * @param {number | [number, number]} [told.over] Their height over the ground there; or `height`, over the film's own.
 * @param {number | [number, number]} [told.height=0]
 * @param {number} [told.ahead=0] Metres before the front, the way its measure grows; below 0 behind it.
 * @param {number} [told.sways=0] Metres each comes to either side of its place from row to row.
 * @param {number} [told.apart=0] Seconds from one place's to the next one's, and `inTurn`, after how many the seconds begin again.
 * @param {number} [told.inTurn=Infinity]
 * @param {number} [told.nth=1] Only at every so many beats of `every`.
 * @param {number | [number, number]} told.count How many of them, and `size`, how large, and `speed`, how fast they leave.
 * @param {number | [number, number]} told.size
 * @param {number | [number, number]} [told.speed]
 * @returns {Array[]} The steps: `[second, 'burst', kind, [x, height, z], count, size, speed]`.
 */
export function frontSteps({
  kind,
  from,
  to,
  every,
  marks,
  eases = false,
  goes = 'z',
  along,
  over,
  height = 0,
  ahead = 0,
  sways = 0,
  ...told
}) {
  const { apart = 0, inTurn = Infinity, nth = 1, count, size, speed } = told,
    front = betweenMarks(marks, { eases }),
    [first, last] = [marks[0][1], marks.at(-1)[1]];
  return beatsOf(from, to, every)
    .filter(([, i]) => i % nth === 0)
    .flatMap(([t, i]) => {
      const is = front(t),
        share = last === first ? 0 : (is - first) / (last - first),
        now = value => (Array.isArray(value) ? hundredths(lerp(value[0], value[1], share)) : value);
      return along.map((place, k) => {
        const beside = strayed(place, sways, i + k * 3, GOLDEN[0]),
          up = over === undefined ? now(height) : ['ground', now(over)],
          on = hundredths(is + ahead);
        return [
          ...[hundredths(t + (k % inTurn) * apart), 'burst', kind, goes === 'x' ? [on, up, beside] : [beside, up, on]],
          ...[count, size, speed].filter(value => value !== undefined).map(now),
        ];
      });
    });
}
