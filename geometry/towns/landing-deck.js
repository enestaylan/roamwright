/**
 * A footbridge ending in a timber landing on piles. Boarded strips, rails and collision footprints use the same openings. Dimensions are in metres along the bridge and to its right.
 *
 * ```js
 * import { landingDeck } from 'roamwright/geometry/towns/landing-deck.js';
 *
 * const { walls, solids } = landingDeck({ approach: 12, openings: [[[14,18],[-1,1]]] });
 * ```
 *
 * @level whole
 * @need a landing on piles reached by a railed footbridge
 * @module
 */
import { C } from '../builder/primitives.js';
import { CityFaces, SIDE, SURFACE } from '../builder/city-surface.js';

const TIMBER = 0x9c6450,
  IRON = 0x5b4a42,
  RAIL = 0x8d5545,
  WALL = 0xe4e1d8,
  CAP = 0xcfcac0,
  DOOR = 0x6b6e70;

// Each opening takes a strip across the landing. Board either end of it, then all the space between strips.
function boards(from, to, half, side, openings) {
  const strips = [
    [
      [0, from],
      [-side, side],
    ],
  ];
  let edge = -half;
  for (const [[start, end], [left, right]] of openings) {
    if (!(from < start && start < end && end < to && edge < left && left < right && right < half))
      throw new RangeError('Deck openings must be inside the landing and separate across it');
    strips.push([
      [from, to],
      [edge, left],
    ]);
    edge = right;
  }
  strips.push([
    [from, to],
    [edge, half],
  ]);
  for (const [[start, end], across] of openings) strips.push([[from, start], across], [[end, to], across]);
  return strips;
}

/**
 * @param {CityFaces} faces Faces in the bridge frame.
 * @param {object} options
 * @param {number} options.along Centre along the bridge axis.
 * @param {number} options.out Centre across it.
 * @param {number} options.ground Height at the foot.
 * @param {number} [options.wall] Wall paint, sRGB.
 * @param {number} [options.cap] Flat roof paint.
 * @param {number} [options.door] Metal door colour.
 * @returns {object} The closed hut's local footprint and height range.
 */
export function deckHut(faces, { along, out, ground, wall = WALL, cap = CAP, door = DOOR }) {
  const span = [along - 1.6, along + 1.6],
    across = [out - 1.4, out + 1.4];
  faces.use(SURFACE.paint, C(wall), 0.45, 9);
  faces.slab(span, [ground - 0.4, ground + 2.5], across, SIDE.all - SIDE.bottom);
  faces.use(SURFACE.paint, C(cap), 0.4, 9);
  faces.slab([along - 1.8, along + 1.8], [ground + 2.5, ground + 2.62], [out - 1.6, out + 1.6], SIDE.all);
  faces.use(SURFACE.metal, C(door), 0.4, 9);
  faces.slab([along - 0.45, along + 0.45], [ground, ground + 2], [out + 1.4, out + 1.44], SIDE.all);
  return { span, across, y0: ground - 1, y1: ground + 2.6 };
}

/**
 * @param {object} [options]
 * @param {number[]} [options.from] Beginning of the bridge in world [x,z].
 * @param {number[]} [options.way] Unit vector along the bridge.
 * @param {number} [options.approach=12] Length to the landing.
 * @param {number} [options.broad=3.4] Bridge width.
 * @param {number} [options.length=10] Length of the landing itself.
 * @param {number} [options.width=12] Overall landing width.
 * @param {number} [options.floor=0.8] Walking surface height.
 * @param {number} [options.bed=-2] Bottom of the piles.
 * @param {number} [options.high=1.05] Handrail height.
 * @param {number[][][]} [options.openings] Water wells as [[start,end],[left,right]], measured from the beginning of the bridge.
 * @param {number[]} [options.piles] Offsets of landing piles across its width.
 * @param {object[]} [options.huts] Options of {@link deckHut}, with ground supplied by heightAt.
 * @param {Function} [options.heightAt] Ground under huts.
 * @param {number} [options.centre] Position along the bridge for distance tests.
 * @param {number} [options.timber] Plank colour, sRGB.
 * @param {number} [options.iron] Pile colour.
 * @param {number} [options.rail] Rail paint.
 * @returns {{walls:object[],solids:object[]}} One batch of faces, walking surfaces and obstructions in world coordinates.
 */
export function landingDeck({
  from: [x0, z0] = [0, 0],
  way: [ux, uz] = [1, 0],
  approach: from = 12,
  broad = 3.4,
  length = 10,
  width = 12,
  floor = 0.8,
  bed = -2,
  high = 1.05,
  openings = [],
  piles,
  huts = [],
  heightAt = () => 0,
  centre = from + length / 2,
  timber = TIMBER,
  iron = IRON,
  rail = RAIL,
} = {}) {
  if (!(from > 0 && length > 0 && width > broad && broad > 0 && floor > bed && high > 0))
    throw new RangeError('The landing must be wider than its bridge and stand above the bed');
  const to = from + length,
    half = width / 2,
    side = broad / 2,
    wells = openings.slice().sort((a, b) => a[1][0] - b[1][0]),
    strips = boards(from, to, half, side, wells),
    at = (along, out) => [x0 + ux * along - uz * out, z0 + uz * along + ux * out],
    corners = ([a, b], [c, d]) => [at(a, c), at(b, c), at(b, d), at(a, d)],
    faces = new CityFaces(),
    handrail = (a, b) => {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
        count = Math.max(1, Math.round(long / 2)),
        point = (share, rise) => [a[0] + (b[0] - a[0]) * share, floor + rise, a[1] + (b[1] - a[1]) * share];
      for (let i = 0; i <= count; i++) faces.bar(point(i / count, 0), point(i / count, high), 0.045);
      for (const rise of [high - 0.5, high]) faces.bar(point(0, rise), point(1, rise), 0.03);
    };
  faces.place({ x: x0, y: 0, z: z0, ax: ux, az: uz, nx: -uz, nz: ux });
  for (const [span, across] of strips) {
    faces.use(SURFACE.wood, C(timber), 0.55, 5);
    faces.slab(span, [floor - 0.22, floor], across, SIDE.all);
  }
  faces.use(SURFACE.metal, C(iron), 0.5, 5);
  const inset = Math.min(0.6, length / 4, half / 2),
    foot = side - Math.min(0.4, side / 2);
  for (let along = 4; along < from; along += 6.5)
    for (const out of [-foot, foot]) faces.bar([along, bed, out], [along, floor - 0.2, out], 0.09);
  const offsets = piles ?? [-half + inset, half - inset];
  for (const along of [from + inset, to - inset]) for (const out of offsets) faces.bar([along, bed, out], [along, floor - 0.2, out], 0.09);
  faces.use(SURFACE.paint, C(rail), 0.5, 5);
  for (const sign of [-1, 1]) {
    handrail([0, side * sign], [from, side * sign]);
    handrail([from, side * sign], [from, half * sign]);
    handrail([from, half * sign], [to, half * sign]);
  }
  handrail([to, -half], [to, half]);
  for (const [[a, b], [c, d]] of wells) {
    handrail([a, c], [b, c]);
    handrail([a, d], [b, d]);
    handrail([a, c], [a, d]);
    handrail([b, c], [b, d]);
  }
  const closed = huts.map(hut => {
    const { span, across, y0, y1 } = deckHut(faces, { ...hut, ground: heightAt(...at(hut.along, hut.out)) });
    return { points: corners(span, across), y0, y1 };
  });
  const parts = faces.parts(),
    [x, z] = at(centre, 0),
    fence = [
      [
        [0, from],
        [-side - 0.1, -side],
      ],
      [
        [0, from],
        [side, side + 0.1],
      ],
      [
        [from, to],
        [-half - 0.1, -half],
      ],
      [
        [from, to],
        [half, half + 0.1],
      ],
      [
        [to, to + 0.1],
        [-half, half],
      ],
      [
        [from - 0.1, from],
        [-half, -side],
      ],
      [
        [from - 0.1, from],
        [side, half],
      ],
      ...wells,
    ];
  return {
    walls: [{ near: parts, far: parts, x, z }],
    solids: [
      ...strips.map(strip => ({ points: corners(...strip), y0: bed, y1: floor })),
      ...fence.map(strip => ({ points: corners(...strip), y0: bed, y1: floor + high })),
      ...closed,
    ],
  };
}
