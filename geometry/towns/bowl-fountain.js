/**
 * A round fountain in steps: a low ring of polished stone one may sit on, water in it, and out of that a sloping drum with a full bowl on top, which runs over; spouts sit round the
 * drum and a jet stands in the bowl. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { bowlFountain } from 'roamwright/geometry/towns/bowl-fountain.js';
 *
 * const faces = new CityFaces(),
 *   { basins, solids } = bowlFountain(faces, { at: [0, 0, 0], radius: 5 }); // `basins` for `createBasinWater`
 * ```
 *
 * @level place
 * @need a large round fountain before a public building, with a bowl that runs over
 * @module
 */
import { roundOutline } from '../ground/basin.js';
import { SURFACE, wallFrame } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

/** What it is that does not say; metres. */
export const BOWL_FOUNTAIN = Object.freeze({
  at: Object.freeze([0, 0, 0]),
  radius: 7.3,
  /** The ring round the water: `high` and `wide`, and how high the water stands in it. */
  rim: Object.freeze({ high: 0.42, wide: 0.62, colour: 0x5b5d60, cap: 0x8b8c8d }),
  water: 0.2,
  /** The colours of the floor under that water, of the bowl's, and of the spouts. */
  floor: 0x6f8d92,
  bowl: 0x7d9a94,
  metal: 0x25272a,
  /** The drum: its radius at the foot and at the lip as shares of the whole, its height, the lip's breadth. */
  drum: Object.freeze({ foot: 0.64, top: 0.52, high: 1.32, lip: 0.26, colour: 0x6c7075 }),
  spouts: 30,
  jet: Object.freeze({ high: 0.55, thick: 0.07 }),
  sides: 72,
});

const FLOOR = 0.25; // metres of water in the bowl

/**
 * Builds it.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {Partial<typeof BOWL_FOUNTAIN>} [options] Changes to {@link BOWL_FOUNTAIN}; of `rim`, `drum` and `jet` only what is other.
 * @returns {{ basins: { area: null, water: object, jets: object[] }[], solids: { points: number[][], y0: number, y1: number, floor?: boolean }[] }} The sheets of water and the jet, as
 *   `createBasinWater` takes them, and what bars the way.
 */
export function bowlFountain(faces, options = {}) {
  const told = { ...BOWL_FOUNTAIN, ...options },
    rim = { ...BOWL_FOUNTAIN.rim, ...options.rim },
    drum = { ...BOWL_FOUNTAIN.drum, ...options.drum },
    jet = { ...BOWL_FOUNTAIN.jet, ...options.jet },
    [x, y, z] = told.at,
    within = told.radius - rim.wide,
    [foot, top] = [told.radius * drum.foot, told.radius * drum.top],
    more = { sides: told.sides },
    use = (colour, wear) => faces.use(SURFACE.granite, C(colour), wear, 17);
  faces.place(wallFrame([0, 0], [1, 0], 0).frame);
  use(rim.colour, 0.35);
  faces.turned([x, y, z], [[told.radius + 0.02, -0.5], [told.radius + 0.02, rim.high - 0.05]], more); // prettier-ignore
  use(rim.cap, 0.45);
  faces.turned([x, y, z], [[told.radius + 0.02, rim.high - 0.05], [told.radius, rim.high - 0.012], [told.radius - 0.03, rim.high], [within + 0.03, rim.high], [within, rim.high - 0.02], [within, 0]], more); // prettier-ignore
  // the floor of the ring, seen through the water
  faces.use(SURFACE.tile, C(told.floor), 0.4, 12);
  faces.turned([x, y, z], [[within + 0.02, 0.02], [foot - 0.1, 0.02]], more); // prettier-ignore
  use(drum.colour, 0.6);
  const streaks = turn => 0.35 + 0.35 * Math.sin(turn * 61) * Math.sin(turn * 23 + 1);
  faces.turned([x, y, z], [[foot, 0], [top + 0.05, drum.high - 0.12]], { ...more, drip: streaks }); // prettier-ignore
  use(rim.cap, 0.6);
  faces.turned([x, y, z], [[top + 0.05, drum.high - 0.12], [top + 0.09, drum.high - 0.09], [top + 0.07, drum.high - 0.02], [top + 0.02, drum.high], [top - drum.lip, drum.high - 0.015], [top - drum.lip - 0.05, drum.high - FLOOR]], more); // prettier-ignore
  faces.use(SURFACE.tile, C(told.bowl), 0.45, 9);
  faces.turned([x, y, z], [[top - drum.lip, drum.high - FLOOR], [0.01, drum.high - FLOOR]], more); // prettier-ignore
  faces.use(SURFACE.metal, C(told.metal), 0.4, 6);
  for (let i = 0; i < told.spouts; i++) {
    const turn = (i / told.spouts) * Math.PI * 2,
      out = top + 0.05 + (foot - top) * 0.16;
    faces.turned([x + Math.sin(turn) * out, y + drum.high * 0.78, z + Math.cos(turn) * out], [[0.055, 0], [0.075, 0.05], [0.055, 0.1], [0.01, 0.115]], { sides: 7 }); // prettier-ignore
  }
  const pool = (points, level, depth, jets) => ({ area: null, water: { points, y: level, depth, centre: [x, z] }, jets });
  return {
    basins: [
      pool(roundOutline(x, z, within + 0.02), y + told.water, told.water, []),
      pool(roundOutline(x, z, top - drum.lip + 0.02), y + drum.high - 0.012, FLOOR, [{ x, y: y + drum.high, z, ...jet }]),
    ],
    solids: [
      ...ring(x, z, within, told.radius, 24).map(points => ({ points, y0: y - 0.5, y1: y + rim.high, floor: true })),
      { points: disc(x, z, foot), y0: y - 0.5, y1: y + drum.high, floor: true },
      { points: disc(x, z, within), y0: y - 0.5, y1: y + 0.02, floor: true },
    ],
  };
}

// Counter-clockwise from above, as prisms are.
const disc = (x, z, radius) => roundOutline(x, z, radius).reverse();

// A ring as convex pieces, counter-clockwise from above.
function ring(x, z, inner, outer, parts) {
  const at = (i, r) => [x + Math.sin((i / parts) * Math.PI * 2) * r, z + Math.cos((i / parts) * Math.PI * 2) * r];
  return Array.from({ length: parts }, (_, i) => [at(i, outer), at(i + 1, outer), at(i + 1, inner), at(i, inner)]);
}
