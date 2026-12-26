/**
 * A chamber in living rock: four walls with the ways out of them, a floor worn by feet and a roof that hangs, each as rough as rock breaks. Several
 * that share a side make a hold under the ground, and `hewnPassage` (room-hewn.js) runs from one's way out to the next one's. Worker-safe.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { rockChamber } from 'roamwright/geometry/land/rock-chamber.js';
 *
 * const rock = new GeometryBuilder();
 * // a hall 20 m long with an arched way to the east, and the water-worn cave it opens on
 * const { solids } = rockChamber(rock, {
 *   ...{ x0: -20, x1: 0, z0: -4, z1: 4, floor: 3, high: 5 },
 *   ways: [{ side: 'east', from: -2, to: 2, high: 3 }],
 * });
 * rockChamber(rock, {
 *   ...{ x0: 0, x1: 40, z0: -20, z1: 20, floor: 3, high: 14, damp: { to: 6, color: 0x2a3026 } },
 *   ways: [{ side: 'west', from: -2, to: 2, high: 3 }],
 * });
 * ```
 *
 * @level part
 * @need a room or a cavern in living rock, with ways out of it, and what of it stops a visitor
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { sampleRockSheet } from '../shapes/creased-sheet.js';
import { defaultValueNoise } from '../builder/defaults.js';
import { C } from '../builder/primitives.js';
import { CAVERN_ROCK_PALETTE, buildRockRoof, buildRockWall } from './cavern-rock.js';

const UNEVEN = 0.05, // metres its stone rises and falls
  UNDER = 0.35, // metres a wall goes on over the roof's own height, so that no light comes in between them
  TRIM = 0.8, // metres round a way out over which the wall is dressed to its edge
  HALF_WALL = 0.3; // metres: half as thick as what is told to stop a visitor

// The four sides: where each stands, the way it faces, and whether it runs along x.
const SIDES = Object.freeze({
  north: { at: 'z0', normal: [0, 1], alongX: true },
  south: { at: 'z1', normal: [0, -1], alongX: true },
  west: { at: 'x0', normal: [1, 0], alongX: false },
  east: { at: 'x1', normal: [-1, 0], alongX: false },
});

/**
 * A way out of a chamber.
 *
 * @typedef {object} RockWay
 * @property {'north' | 'south' | 'west' | 'east'} side Which wall it goes through: north is -z, east +x.
 * @property {number} from Metres along x or z at which it begins, and `to`, where it ends.
 * @property {number} to
 * @property {number} high Metres over the floor.
 * @property {number} [sill=0] Metres over the floor at which it begins, where one looks or climbs through it on to a ledge.
 * @property {number} [arch=0.7] The share of its height at which its sides turn into its arch, as a `hewnPassage`'s do; 1, a square head.
 */

/**
 * Builds a chamber.
 *
 * @param {object} into The builder of the rock.
 * @param {object} chamber
 * @param {number} chamber.x0 Where it lies, metres; `x1`, `z0` and `z1` likewise.
 * @param {number} chamber.x1
 * @param {number} chamber.z0
 * @param {number} chamber.z1
 * @param {number} chamber.floor The height of its floor.
 * @param {number} chamber.high Metres from there to its roof.
 * @param {RockWay[]} [chamber.ways] The ways out of it; two in one wall do not overlap.
 * @param {number} [chamber.sag=0.5] Metres its roof hangs lower at most; null, it is open to what is over it, as a shaft is.
 * @param {number} [chamber.foot] The height its walls go down to, under water for one; its floor's if not said.
 * @param {boolean} [chamber.paved=true] Whether it has a floor of its own; without one there is water in it, or another floor.
 * @param {number} [chamber.under=0] Metres that floor goes on under its walls, whose foot runs in and out: for a chamber with light behind its rock, or none
 *   beside it that shares a side.
 * @param {number} [chamber.skin=0] Metres outside its walls and its roof at which a second, plain skin of rock keeps the sun out, open where its ways are;
 *   0, none. A chamber with daylight behind it needs one farther out than the sun's shadow is biased (a few tenths of a metre), or its floor is lit in
 *   a bright line along its walls.
 * @param {readonly number[]} [chamber.rock] The rock's colours, sRGB: two, four or eight.
 * @param {number} [chamber.ground] The colour of the floor, trodden smooth; the first of the rock's if not said.
 * @param {{ to: number, color: number }} [chamber.damp] The colour of what is wet or slimed at the foot of its walls, and up to what height.
 * @param {number} [chamber.cell=1.1] Metres between the points of its walls, half as many again of its roof: more in a cavern whose rock is seen
 *   from afar.
 * @returns {{ solids: { x: number, z: number, hx: number, hz: number }[] }} What stops a visitor: its walls, not its ways.
 */
export function rockChamber(
  into,
  {
    x0,
    x1,
    z0,
    z1,
    floor,
    high,
    ways = [],
    sag = 0.5,
    foot = floor,
    paved = true,
    under = 0,
    skin = 0,
    rock = CAVERN_ROCK_PALETTE,
    ground = rock[0],
    damp,
    cell = 1.1,
  },
) {
  const bounds = { x0, x1, z0, z1 },
    wet = damp && C(damp.color),
    soaked = y => 0.85 * clamp((damp.to - y) / Math.max(0.1, damp.to - foot), 0, 1) ** 0.6,
    stain = (tone, y) => (wet ? tone.map((part, i) => lerp(part, wet[i], soaked(y))) : tone),
    solids = [];
  for (const [side, { at, normal, alongX }] of Object.entries(SIDES)) {
    const [from, to] = alongX ? [x0, x1] : [z0, z1],
      here = ways.filter(way => way.side === side).sort((a, b) => a.from - b.from),
      share = along => clamp((along - from) / (to - from), 0, 1),
      place = along => (alongX ? [along, bounds[at]] : [bounds[at], along]);
    // the ways of one wall may have arches of different kinds: each stretch of the wall that holds one is built with its own
    const ends = [from, ...here.slice(1).map((way, i) => (here[i].to + way.from) / 2), to];
    for (let i = 0; i + 1 < ends.length; i++) {
      const way = here[i],
        part = along => clamp((along - ends[i]) / (ends[i + 1] - ends[i]), 0, 1);
      buildRockWall(into, {
        ...{
          from: place(ends[i]),
          to: place(ends[i + 1]),
          y0: foot,
          y1: floor + high + (sag === null ? 0 : UNDER),
          normal,
          stain,
          cell,
          trim: TRIM,
          palette: rock,
        },
        ...(way && {
          doors: [[part(way.from), part(way.to), way.high + floor - foot, way.sill ? way.sill + floor - foot : 0]],
          arch: way.arch ?? 0.7,
        }),
      });
    }
    let begun = 0;
    for (const { from: opens, to: closes } of [...here, { from: to, to }]) {
      const [a, b] = [lerp(from, to, begun), lerp(from, to, share(opens))];
      begun = share(closes);
      if (b - a < 0.01) continue;
      const [x, z] = place((a + b) / 2),
        half = (b - a) / 2;
      solids.push(alongX ? { x, z, hx: half, hz: HALF_WALL } : { x, z, hx: HALF_WALL, hz: half });
    }
  }
  if (sag !== null) buildRockRoof(into, { ...bounds, y: floor + high, sag, cell: cell * 1.5, palette: rock });
  if (paved) trodden(into, { x0: x0 - under, x1: x1 + under, z0: z0 - under, z1: z1 + under, floor, cell, tone: C(ground) });
  if (skin > 0)
    sunproof(into, {
      ...bounds,
      y0: foot - skin,
      floor,
      y1: floor + high + UNDER + skin,
      ways,
      skin,
      tone: C(rock[0]),
      open: sag === null,
    });
  return { solids };
}

// The second skin: flat sheets that face the chamber, beside and over each way out and whole elsewhere. Nobody sees them; the sun does.
function sunproof(into, { x0, x1, z0, z1, y0, floor, y1, ways, skin, tone, open }) {
  const out = { x0: x0 - skin, x1: x1 + skin, z0: z0 - skin, z1: z1 + skin },
    sheet = (corner, across, up, normal) => {
      const at = (u, v) => corner.map((part, i) => part + across[i] * u + up[i] * v),
        // which way round it is laid, so that it faces along `normal`
        turned = across.map((_, i) => across[(i + 1) % 3] * up[(i + 2) % 3] - across[(i + 2) % 3] * up[(i + 1) % 3]),
        inside = turned.reduce((sum, part, i) => sum + part * normal[i], 0) < 0;
      sampleRockSheet(into, 1, 1, at, () => tone, { inside });
    };
  for (const [side, { at, normal, alongX }] of Object.entries(SIDES)) {
    const [from, to] = alongX ? [out.x0, out.x1] : [out.z0, out.z1],
      piece = (a, b, low, top) => {
        if (b - a < 0.01 || top - low < 0.01) return;
        const corner = alongX ? [a, low, out[at]] : [out[at], low, a];
        sheet(corner, alongX ? [b - a, 0, 0] : [0, 0, b - a], [0, top - low, 0], [normal[0], 0, normal[1]]);
      };
    let begun = from;
    for (const way of ways.filter(({ side: its }) => its === side).sort((a, b) => a.from - b.from)) {
      piece(begun, way.from, y0, y1);
      piece(way.from, way.to, floor + way.high, y1);
      if (way.sill) piece(way.from, way.to, y0, floor + way.sill);
      begun = way.to;
    }
    piece(begun, to, y0, y1);
  }
  if (!open) sheet([out.x0, y1, out.z0], [out.x1 - out.x0, 0, 0], [0, 0, out.z1 - out.z0], [0, -1, 0]);
}

// A floor of the rock itself, a little uneven and paler where it is trodden.
function trodden(into, { x0, x1, z0, z1, floor, cell, tone }) {
  const noise = defaultValueNoise();
  sampleRockSheet(
    into,
    Math.max(2, Math.round((x1 - x0) / cell)),
    Math.max(2, Math.round((z1 - z0) / cell)),
    (u, v) => {
      const [x, z] = [lerp(x0, x1, u), lerp(z0, z1, v)],
        edge = u === 0 || v === 0 || u === 1 || v === 1;
      return [x, floor - (edge ? 0 : UNEVEN * noise(x * 0.7, z * 0.7, 996)), z];
    },
    (u, v) => dim(tone, 0.8 + 0.4 * noise(lerp(x0, x1, u) * 0.4, lerp(z0, z1, v) * 0.4, 997)),
    { inside: true },
  );
}
