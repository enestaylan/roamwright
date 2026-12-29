/**
 * People who queue along a line: some talk to the next, some look at their phones; between ropes evenly apart, and before a kiosk nobody has put ropes before loose, some two by two, with an end that
 * frays out. Places for who draws people; the head is served first. Worker-safe.
 *
 * ```js
 * import { waitingLine } from 'roamwright/geometry/people/waiting-line.js';
 *
 * const roped = waitingLine([[0, 0], [0, 12], [2, 12], [2, 0]]), // once round before a ticket booth
 *   kiosk = waitingLine([[20, 0], [20, 3], [24, 7]], { count: 9, pairs: 0.4, wander: 0.5, thins: 0.6 }),
 *   desk = waitingLine([[30, 0], [30, 9]], { count: 5, apart: 1.5, talking: 0, phoning: 0.8, wander: 0.1 }); // each at a distance, at a bank
 * ```
 *
 * @level part
 * @need people who queue
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { placesAlong } from '../../math/plane/along-line.js';

const BESIDE = 0.55, // metres from one to who has come with them
  TURNED = 0.95; // radians by which two who talk have turned to each other

/**
 * Places of those who wait.
 *
 * @param {number[][]} line Where they stand, `[x, z]` metres; the first is served first, and all look that way.
 * @param {object} [o]
 * @param {number} [o.apart=0.72] Metres from one to the next, on the whole.
 * @param {number} [o.talking=0.35] How many have turned to a neighbour, 0 to 1. @param {number} [o.phoning=0.4] How many of the others look at a phone.
 * @param {number} [o.count] How many at the most; as many as the line has room for if not given.
 * @param {number} [o.wander=0.3] How far off the line they stand, metres from side to side.
 * @param {number} [o.pairs=0] The share who have somebody with them, who stands beside them and talks.
 * @param {number} [o.thins=0] How much further apart the last stand than the first, of `apart`: a queue without ropes frays out at its end.
 * @param {number} [o.seed=41] Who does what.
 * @returns {{ x: number, z: number, yaw: number, role: string, home?: number }[]} The first first. Of a queue that thins the last are only there when the day is full (`home`).
 */
export function waitingLine(
  line,
  { apart = 0.72, talking = 0.35, phoning = 0.4, count, wander = 0.3, pairs = 0, thins = 0, seed = 41 } = {},
) {
  const hash = createHash(seed);
  const long = line.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - line[i][0], z - line[i][1]), 0),
    most = count ?? long / apart,
    places = placesAlong(line, i => apart * (0.8 + 0.5 * hash(i, 21)) * (1 + (thins * i) / most), 0.4).slice(0, count);
  return places.flatMap(({ x, z, yaw }, own) => {
    const home = thins ? { home: 1 - (0.75 * own) / places.length } : {},
      [offX, offZ] = [(hash(own, 25) - 0.5) * wander, (hash(own, 27) - 0.5) * wander];
    if (own && hash(own, 33) < pairs) {
      // two who came together, half turned to each other
      const away = hash(own, 35) < 0.5 ? BESIDE : -BESIDE;
      return [0, 1].map(k => {
        const aside = k ? away : 0;
        return {
          ...{ x: x + offX + Math.cos(yaw) * aside, z: z + offZ - Math.sin(yaw) * aside },
          ...{ yaw: yaw + (k === (away > 0 ? 1 : 0) ? -TURNED : TURNED), role: 'talk', ...home },
        };
      });
    }
    const talks = hash(own, 23) < talking,
      side = hash(own, 29);
    return {
      ...{ x: x + offX, z: z + offZ, ...home },
      yaw: yaw + (talks ? (side < 0.5 ? 1.2 : -1.2) : (side - 0.5) * 0.5),
      role: talks ? 'talk' : hash(own, 31) < phoning ? 'phone' : 'wait',
    };
  });
}
