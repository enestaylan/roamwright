/**
 * The iron of a large city's streets, and what is done to it: gratings over the shafts of an underground railway, the steel doors of cellars in the pavement, plates laid over a
 * trench in the road, the coloured lines by which it is told what runs below. Kinds of `buildFitting`, beside the lids and gullies of underfoot-things.js; {@link strewIron}
 * spreads them along kerbs and lanes. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildFitting } from 'roamwright/geometry/towns/street-fittings.js';
 * import { strewIron } from 'roamwright/geometry/towns/street-iron.js';
 *
 * const faces = new CityFaces();
 * buildFitting(faces, { kind: 'grating', x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.2, size: [6, 1.5], bays: 4 }); // over a shaft
 * buildFitting(faces, { kind: 'cellarDoors', x: 0, y: 0, z: 4, ax: 1, az: 0, pick: 0.6, ajar: 0.9 }); // one leaf stands open
 * const rows = strewIron({ kerbs: [[[0, 0], [80, 0]]], roads: [{ line: [[0, 8], [80, 8]], width: 12 }], seed: 3 }); // for `placeThings`
 * ```
 *
 * @level part
 * @need a subway grating, cellar doors in a pavement, a steel plate over a trench, a utility's paint marks
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { placesAlong } from '../../math/plane/along-line.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const IRON = C(0x4a4743),
  STEEL = C(0x7d7b77),
  RUST = C(0x5a4334),
  STONE = C(0x85827a),
  DARK = [0.01, 0.01, 0.011],
  TAR = C(0x2a2a2b),
  MARKS = [0xe8742c, 0x2f8fd0, 0xe9c42e, 0xe4e4e0].map(colour => C(colour)); // who has what below: gas, water, power, whoever comes to dig

// A face that lies: from left to right and from the back to the front, metres, at one height.
const lie = (faces, [u0, u1], [o0, o1], up) =>
  faces.face([[u0, up, o1], [u1, up, o1], [u0, up, o0], [u1, up, o0]], [[u0, o1], [u1, o1], [u0, o0], [u1, o0]]); // prettier-ignore

/** What each kind is built by: the faces, their frame set, and the row of what is told of it. */
export const STREET_IRON = Object.freeze({
  /** Bars over a shaft, in `bays` side by side: `size`, its length and depth, metres. */
  grating(faces, { size: [long, deep] = [4.5, 1.4], bays = 3 }) {
    const [u, out] = [long / 2, deep / 2],
      each = long / bays;
    faces.use(SURFACE.concrete, STONE, 0.8);
    lie(faces, [-u - 0.1, u + 0.1], [-out - 0.1, out + 0.1], 0.005);
    faces.use(SURFACE.steel, IRON, 0.7);
    lie(faces, [-u, u], [-out, out], 0.008);
    faces.use(SURFACE.grate, STEEL, 0.6);
    for (let i = 0; i < bays; i++) lie(faces, [-u + i * each + 0.025, -u + (i + 1) * each - 0.025], [-out + 0.03, out - 0.03], 0.011);
  },
  /** Two leaves of chequered steel in a frame, `size` metres; `ajar`, radians that the left one is lifted. */
  cellarDoors(faces, { size: [long, deep] = [1.5, 1.7], ajar = 0, pick }) {
    const [u, out] = [long / 2, deep / 2];
    faces.use(SURFACE.concrete, STONE, 0.7);
    lie(faces, [-u - 0.12, u + 0.12], [-out - 0.12, out + 0.12], 0.005);
    faces.use(SURFACE.steel, IRON, 0.8);
    faces.slab([-u - 0.05, u + 0.05], [0, 0.018], [-out - 0.05, out + 0.05], SIDE.noBack);
    faces.use(SURFACE.chequer, pick < 0.6 ? STEEL : RUST, 0.3 + 0.6 * pick);
    lie(faces, [0.008, u - 0.02], [-out + 0.02, out - 0.02], 0.026);
    if (ajar) {
      // a hole with the first steps down, and the leaf on its hinges over it
      const [across, up] = [Math.cos(ajar) * (u - 0.02), Math.sin(ajar) * (u - 0.02)];
      faces.use(SURFACE.paint, DARK, 0);
      lie(faces, [-u + 0.02, -0.008], [-out + 0.02, out - 0.02], 0.02);
      faces.use(SURFACE.chequer, STEEL, 0.5);
      for (const order of [1, -1]) {
        const [near, far] = order > 0 ? [out - 0.02, -out + 0.02] : [-out + 0.02, out - 0.02];
        faces.face(
          [[-u + 0.02, 0.026, near], [-u + 0.02 + across, 0.026 + up, near], [-u + 0.02, 0.026, far], [-u + 0.02 + across, 0.026 + up, far]], // prettier-ignore
          [[0, near], [u, near], [0, far], [u, far]], // prettier-ignore
        );
      }
    } else lie(faces, [-u + 0.02, -0.008], [-out + 0.02, out - 0.02], 0.026);
    // the rings they are lifted by, and their hinges
    faces.use(SURFACE.steel, STEEL, 0.4);
    faces.slab([0.07, 0.19], [0.026, 0.036], [out - 0.34, out - 0.3], SIDE.noBack);
    for (const at of [-out + 0.3, out - 0.3]) faces.slab([u - 0.03, u + 0.03], [0.02, 0.04], [at - 0.07, at + 0.07], SIDE.noBack);
  },
  /** Sheets of steel over a trench, their edges bedded in tar: `count` side by side, each of `size` metres. */
  roadPlate(faces, { size: [long, deep] = [1.55, 2.9], count = 2, pick }) {
    const whole = count * long;
    faces.use(SURFACE.asphalt, TAR, 0.9);
    for (const [across, along] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]) {
      // prettier-ignore
      const [u, out] = [whole / 2, deep / 2],
        rim = 0.22;
      if (across) faces.face([[across * u + (across < 0 ? -rim : 0), across < 0 ? 0.004 : 0.024, out], [across * u + (across < 0 ? 0 : rim), across < 0 ? 0.024 : 0.004, out], [across * u + (across < 0 ? -rim : 0), across < 0 ? 0.004 : 0.024, -out], [across * u + (across < 0 ? 0 : rim), across < 0 ? 0.024 : 0.004, -out]]); // prettier-ignore
      else faces.face([[-u - rim * 0.6, along < 0 ? 0.024 : 0.004, along * out + (along < 0 ? 0 : rim)], [u + rim * 0.6, along < 0 ? 0.024 : 0.004, along * out + (along < 0 ? 0 : rim)], [-u - rim * 0.6, along < 0 ? 0.004 : 0.024, along * out - (along < 0 ? rim : 0)], [u + rim * 0.6, along < 0 ? 0.004 : 0.024, along * out - (along < 0 ? rim : 0)]]); // prettier-ignore
    }
    for (let i = 0; i < count; i++) {
      const from = -whole / 2 + i * long;
      faces.use(SURFACE.steel, (i + Math.floor(pick * 7)) % 3 ? RUST : IRON, 0.75);
      faces.slab([from + 0.006, from + long - 0.006], [0, 0.026], [-deep / 2, deep / 2], SIDE.noBack);
      faces.use(SURFACE.paint, DARK, 0);
      for (const out of [-deep / 2 + 0.2, deep / 2 - 0.2])
        lie(faces, [from + long / 2 - 0.03, from + long / 2 + 0.03], [out - 0.03, out + 0.03], 0.028); // the holes it is lifted by
    }
  },
  /** What was sprayed on the ground before somebody digs: a dashed line with an arrow, `long` metres, and a cross stroke. */
  sprayed(faces, { long = 3.4, colour, pick }) {
    const random = mulberry32(Math.floor(pick * 9973)),
      stroke = ([u0, o0], [u1, o1], wide = 0.035) => {
        const [du, dout] = [u1 - u0, o1 - o0],
          far = Math.hypot(du, dout) || 1,
          [a, b] = [(-dout / far) * wide, (du / far) * wide];
        faces.face([[u0 + a, 0.0045, o0 + b], [u1 + a, 0.0045, o1 + b], [u0 - a, 0.0045, o0 - b], [u1 - a, 0.0045, o1 - b]]); // prettier-ignore
      };
    faces.use(SURFACE.marking, colour === undefined ? MARKS[Math.floor(pick * 31) % MARKS.length] : C(colour), 0.6, 0);
    let [u, out] = [-long / 2, 0];
    while (u < long / 2 - 0.3) {
      const to = [u + 0.36 + 0.24 * random(), out + 0.1 * (random() - 0.5)];
      stroke([u, out], to);
      [u, out] = [to[0] + 0.24, to[1]];
    }
    stroke([u + 0.1, out], [u - 0.12, out + 0.14]);
    stroke([u + 0.1, out], [u - 0.12, out - 0.14]);
    stroke([-long / 2 + 0.2, -0.16], [-long / 2 + 0.2, 0.16]);
  },
});

/**
 * Spreads iron over a city's streets: lids and paint along the lanes, plates here and there, gratings and cellar doors along the pavements.
 *
 * @param {object} o
 * @param {number[][][]} [o.kerbs=[]] Lines along the pavements' middle, `[x, z]` metres. @param {{ line: number[][], width: number }[]} [o.roads=[]] The lanes' lines and how broad they are.
 * @param {(x: number, z: number) => boolean} [o.isPavement] Whether a place is a pavement. @param {(x: number, z: number) => boolean} [o.isRoad] Whether it is a road.
 * @param {Partial<Record<'grating' | 'cellarDoors' | 'lid' | 'roadPlate' | 'sprayed' | 'roadLid', number>>} [o.every] Metres from one of each to the next, on the whole; 0 for none.
 * @param {number} [o.seed=0] The same seed gives the same.
 * @returns {object[]} Rows for `placeThings`.
 */
export function strewIron({ kerbs = [], roads = [], isPavement = () => true, isRoad = () => true, every = {}, seed = 0 }) {
  const random = mulberry32(seed + 4441),
    { grating, cellarDoors, lid, roadPlate, sprayed, roadLid } = {
      grating: 38,
      cellarDoors: 46,
      lid: 11,
      roadPlate: 90,
      sprayed: 34,
      roadLid: 15,
      ...every,
    },
    rows = [],
    spread = (line, gap, wide, isOn, row) => {
      if (!gap) return;
      for (const { x, z, yaw } of placesAlong(line, () => gap * (0.5 + random()), gap * random())) {
        const aside = (random() - 0.5) * wide,
          [px, pz] = [x + Math.cos(yaw) * aside, z - Math.sin(yaw) * aside],
          // as the way goes, for what is long lies along it
          turned = yaw - Math.PI / 2,
          [ux, uz] = [Math.sin(yaw) * 1.6, Math.cos(yaw) * 1.6];
        if (isOn(px, pz) && isOn(px + ux, pz + uz) && isOn(px - ux, pz - uz)) rows.push({ x: px, z: pz, yaw: turned, ...row() });
      }
    };
  for (const line of kerbs) {
    spread(line, grating, 0.5, isPavement, () => ({
      kind: 'grating',
      size: [3 + 1.5 * Math.floor(random() * 3), 1.2 + 0.4 * random()],
      bays: 3,
    }));
    spread(line, cellarDoors, 1.6, isPavement, () => ({ kind: 'cellarDoors', ...(random() < 0.12 && { ajar: 1.45 }) }));
    spread(line, lid, 2.4, isPavement, () => ({ kind: 'lid' }));
  }
  for (const { line, width } of roads) {
    spread(line, roadLid, width * 0.8, isRoad, () => ({ kind: 'lid', isRound: true, size: [0.78, 0.78] }));
    spread(line, roadPlate, width * 0.6, isRoad, () => ({ kind: 'roadPlate', count: 1 + Math.floor(random() * 3) }));
    spread(line, sprayed, width * 0.8, isRoad, () => ({ kind: 'sprayed', long: 2 + 4 * random() }));
  }
  return rows;
}
