/**
 * Girders that hang over a stage or a hall with the lamps on them: one to each side of any outline, lamps in pairs that look where they are told, black loudspeaker boxes, and the cables it all
 * hangs from. What it lights is the world's; `lamps` tells where each hangs. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { layLampRig } from 'roamwright/geometry/towns/lamp-rig.js';
 *
 * const faces = new CityFaces(),
 *   { lamps } = layLampRig(faces, { corners: [[-5, -6], [-5, 6], [5, 6], [5, -6]], y: 9, looksTo: [0, 1, 0], hangsFrom: ([x, z]) => [x, 16, z], boxes: [0] });
 * console.log(lamps.length, lamps[0].from, lamps[0].way);
 * ```
 *
 * @level part
 * @need a lighting rig over a stage, spotlights on a truss, a grid of lamps and loudspeakers that hangs on cables
 * @module
 */
import { unit } from '../../math/numbers/vectors.js';
import { layRound } from '../builder/city-round.js';
import { SURFACE, wallFrame } from '../builder/city-surface.js';
import { layTube } from '../builder/city-tube.js';
import { C } from '../builder/primitives.js';
import { layTruss } from './lattice-truss.js';

/** What a rig is that does not say: metres, colours sRGB. */
export const LAMP_RIG = Object.freeze({
  every: 2.6, // from one pair of lamps to the next
  apart: 0.4, // between the two of a pair
  drop: 0.9, // how far under the girder's upper chords a lamp hangs
  lamp: Object.freeze([0.12, 0.4]), // its radius and its length
  box: Object.freeze([1.6, 0.84]), // a loudspeaker box, wide and high
  girder: Object.freeze({
    wide: 0.75,
    deep: 0.8,
    bay: 0.95,
    chord: 0.045,
    lace: 0.02,
    steel: Object.freeze({ surface: 'metal', colour: 0x8d9395, wear: 0.4 }),
  }),
  black: 0x1d1f21,
  cable: 0x3a3d40,
  lens: 0xd8cfb8,
});

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {Partial<typeof LAMP_RIG> & { corners: number[][], y: number, looksTo: number[], hangsFrom?: (corner: number[], i: number) => number[], boxes?: number[] }} rig `corners` `[x, z]`, a
 *   girder from each to the next and from the last to the first; `y`, the height of their upper chords; `looksTo` `[x, y, z]`, where the lamps point; `hangsFrom`, where the cable of a corner
 *   is tied, none if not given; `boxes`, the numbers of the girders that carry two loudspeaker boxes.
 * @returns {{ lamps: { from: number[], way: number[] }[] }} The front of each lamp and which way it shines.
 */
export function layLampRig(faces, { corners, y, looksTo, hangsFrom = null, boxes = [], ...options }) {
  const { every, apart, drop, lamp, box, girder, black, cable, lens } = { ...LAMP_RIG, ...options },
    [radius, long] = lamp,
    lamps = [];
  corners.forEach(([ax, az], i) => {
    const [bx, bz] = corners[(i + 1) % corners.length],
      run = Math.hypot(bx - ax, bz - az),
      on = u => [ax + ((bx - ax) * u) / run, az + ((bz - az) * u) / run];
    layTruss(faces, { ...girder, line: [[ax, y, az], [bx, y, bz]] }); // prettier-ignore
    const count = Math.max(1, Math.floor((run - 2) / every));
    for (let k = 0; k < count; k++)
      for (const off of [-apart / 2, apart / 2]) {
        const [x, z] = on(run / 2 + (k - (count - 1) / 2) * every + off),
          from = [x, y - drop, z],
          way = unit(looksTo.map((value, axis) => value - from[axis]));
        faces.use(SURFACE.metal, C(black), 0.4, 7);
        layTube(faces, [[x, y - drop + 0.2, z], from], 0.025, { sides: 4 }); // prettier-ignore
        // a tin with a wider front, its lens a little within
        layRound(faces, from.map((value, axis) => value - way[axis] * long * 0.35), way, [[0, 0], [radius * 0.75, 0], [radius * 0.85, long * 0.55], [radius, long * 0.6], [radius, long], [radius * 0.9, long], [radius * 0.88, long * 0.93]], 9); // prettier-ignore
        faces.use(SURFACE.paint, C(lens), 0.1);
        layRound(faces, from.map((value, axis) => value + way[axis] * long * 0.58), way, [[radius * 0.88, 0], [0, 0.004]], 9); // prettier-ignore
        lamps.push({ from: from.map((value, axis) => value + way[axis] * long * 0.65), way });
      }
    faces.place(wallFrame([0, 0], [1, 0], 0).frame);
    if (boxes.includes(i))
      for (const share of [0.3, 0.7]) {
        const [x, z] = on(run * share);
        faces.use(SURFACE.metal, C(black), 0.4, 7);
        faces.bar([x - box[0] / 2, y - drop - box[1] / 2, z], [x + box[0] / 2, y - drop - box[1] / 2, z], box[1] / 2);
      }
    if (!hangsFrom) return;
    faces.use(SURFACE.metal, C(cable), 0.4, 7);
    layTube(faces, [[ax, y, az], hangsFrom([ax, az], i)], 0.03, { sides: 4 }); // prettier-ignore
  });
  return { lamps };
}
