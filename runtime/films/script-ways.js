/**
 * The steps of a film for people who are on their way: along marks at one pace, each leg begun as the last one ends; a part of a long road that
 * many share, each at a place in the file; a group that keeps its order; and guards who do not wait like posts. Each gives rows of a scene's script
 * (`scene-script.js`), to be put among the others in the order of their times. Metres and seconds are written to the hundredth.
 *
 * ```js
 * import { fileSteps, walkSteps } from 'roamwright/runtime/films/script-ways.js';
 *
 * walkSteps(2, 'ann', [[0, 0], [4, 0], [4, 6]], { pace: 1.3 });
 * // [[2, 'move', 'ann', 4, 0, 3.08], [5.08, 'move', 'ann', 4, 6, 4.62]]
 * const road = [[0, 0], [0, -40], [30, -70]];
 * [...fileSteps(0, 'ox', road, [6, 60], { pace: 1 }), ...fileSteps(0, 'carter', road, [4, 58], { pace: 1, side: 1.2 })];
 * ```
 *
 * @level matter
 * @need the walk of a film's people along a road, in a file or as a group, without working out each leg's seconds
 * @module
 */
const hundredths = value => Math.round(value * 100) / 100,
  apart = ([x, z], [u, v]) => Math.hypot(u - x, v - z);

/**
 * Someone goes along marks at one pace.
 *
 * @param {number} t When they set off, seconds into the film.
 * @param {string} who Their id.
 * @param {number[][]} marks Where from, and the places gone to in turn: `[x, z]`, or `[x, z, y]` where the height is told too.
 * @param {object} [how]
 * @param {number} [how.pace=1.25] Metres a second.
 * @param {number} [how.least=0.12] The fewest seconds a leg takes, for one so short that a step would be a jerk.
 * @param {number[]} [how.rests=[0]] Seconds of standing still after each leg, by turns.
 * @param {string} [how.verb='move'] The step's verb.
 * @returns {Array[]} The steps.
 */
export function walkSteps(t, who, marks, { pace = 1.25, least = 0.12, rests = [0], verb = 'move' } = {}) {
  let at = t;
  return marks.slice(1).map((to, i) => {
    const [x, z, ...height] = to,
      seconds = hundredths(Math.max(least, apart(marks[i], to) / pace)), // what is written, so that no leg waits for the last
      step = [hundredths(at), verb, who, hundredths(x), hundredths(z), seconds, ...height];
    at += seconds + rests[i % rests.length];
    return step;
  });
}

/**
 * When the last of some steps is over.
 *
 * @param {Array[]} steps Steps of `walkSteps`.
 * @returns {number} Seconds into the film.
 */
export const walkEnds = steps => steps.at(-1)[0] + steps.at(-1)[5];

/**
 * A point on a way.
 *
 * @param {number[][]} way `[x, z]` points.
 * @param {number} along Metres from its first point; past its last the way goes straight on.
 * @param {number} [side=0] Metres to its left, as one goes along it with x to the right and z behind.
 * @returns {[number, number]} The point.
 */
export function wayPoint(way, along, side = 0) {
  let left = along;
  for (let i = 1; i < way.length; i++) {
    const [from, to] = [way[i - 1], way[i]],
      long = apart(from, to);
    if (left > long && i < way.length - 1) {
      left -= long;
      continue;
    }
    const [dx, dz] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
    return [hundredths(from[0] + dx * left + dz * side), hundredths(from[1] + dz * left - dx * side)];
  }
  return way[0];
}

/**
 * Someone goes a part of a way that others share: for a file of people and beasts on one road, each at its own place in it.
 *
 * @param {number} t When they set off, seconds into the film.
 * @param {string} who Their id.
 * @param {number[][]} way The whole way, `[x, z]` points.
 * @param {[number, number]} part Metres along it where they begin and where they end.
 * @param {object} [how] What `walkSteps` takes, and:
 * @param {number} [how.side=0] Metres to the way's left they keep.
 * @param {number} [how.cut=0] Metres after a corner at which they turn it; before it, if below 0.
 * @returns {Array[]} The steps.
 */
export function fileSteps(t, who, way, [from, to], { side = 0, cut = 0, ...how } = {}) {
  const marks = [wayPoint(way, from, side)];
  let corner = cut;
  for (let i = 1; i < way.length - 1; i++) {
    corner += apart(way[i - 1], way[i]);
    if (corner > from + 0.5 && corner < to - 0.5) marks.push(wayPoint(way, corner, side));
  }
  return walkSteps(t, who, [...marks, wayPoint(way, to, side)], how);
}

/**
 * Several people walk one line together, each at a fixed place in the group, corners and all. They are set down at its start, so that a leg can
 * open a new shot.
 *
 * @param {number} t Seconds into the film.
 * @param {number[][]} marks The line of the one at its head, `[x, z]` each.
 * @param {number} pace Metres a second.
 * @param {Object<string, [number, number]>} places By id: metres behind the head, and metres to the right of the way they go.
 * @returns {Array[]} The steps.
 */
export function partySteps(t, marks, pace, places) {
  const legs = marks.slice(1).map((to, i) => {
      const long = apart(marks[i], to);
      return [(to[0] - marks[i][0]) / long, (to[1] - marks[i][1]) / long, long];
    }),
    // at a corner they face half way between the two legs
    ways = marks.map((_, i) => {
      const [a, b] = [legs[Math.max(0, i - 1)], legs[Math.min(legs.length - 1, i)]],
        long = Math.hypot(a[0] + b[0], a[1] + b[1]);
      return [(a[0] + b[0]) / long, (a[1] + b[1]) / long];
    });
  return Object.entries(places).flatMap(([who, [back, side]]) => {
    const own = marks.map(([x, z], i) => [x - ways[i][0] * back - ways[i][1] * side, z - ways[i][1] * back + ways[i][0] * side]),
      steps = [[t, 'place', who, ...own[0], null, ...own[1]]];
    let at = t + 0.05;
    legs.forEach(([, , long], i) => {
      steps.push([at, 'move', who, ...own[i + 1], long / pace]);
      at += long / pace;
    });
    return steps;
  });
}

/**
 * People on guard round somebody do not wait like posts: one after another takes a short step aside and comes back.
 *
 * @param {string[]} ids Theirs.
 * @param {number[][]} spots Where each stands, `[x, z]`.
 * @param {number} from When they begin, seconds into the film.
 * @param {number} to When they stop.
 * @param {number} [y=null] The height they stand at; the ground's own, unless told.
 * @returns {Array[]} The steps.
 */
export const guardSteps = (ids, spots, from, to, y = null) =>
  ids.flatMap((id, i) => {
    const [x, z] = spots[i],
      side = i % 2 ? 1 : -1,
      steps = [];
    for (let t = from + ((i * 0.77) % 2.4), n = 0; t + 0.9 < to; t += 2.1 + ((i * 0.53) % 0.9), n++) {
      const off = n % 2 ? 0 : 0.34 * side;
      steps.push([hundredths(t), 'back', id, x + off * 0.6, z + off, 0.8, ...(y === null ? [] : [y])]);
    }
    return steps;
  });
