/**
 * A drinking fountain in the streets of a town of today that is older than the town about it: a front of dressed stone with a niche under an arch, a tablet of gilt writing
 * over it, spouts, a trough, pilasters at its ends, a cornice and a flat eave. The sister of `wallFountain` (which is built with the house kit), made of a town's own faces,
 * so that it is wet, dirty and lit as the houses about it are. Every part is told by numbers and can be left out. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces();
 * buildFountain(faces, { x: 0, z: 0, yaw: 0 }); // of carved marble, with writing and an eave
 * buildFountain(faces, { x: 8, z: 0, yaw: 0 }, FOUNTAINS.plain); // a small one of the street's own stone
 * buildFountain(faces, { x: 18, z: 0, yaw: 0 }, { ...FOUNTAINS.trough, spouts: 3 }); // long and low, for beasts
 * ```
 *
 * @level whole
 * @need an old street fountain of carved stone in a town of today, against a wall or by itself
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { dim } from '../../math/numbers/color.js';
import { layRound } from '../builder/city-round.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const PIECES = 14, // of its arch
  RING = { wide: 0.16, out: 0.06 }, // metres: the band round the arch
  SUNK = 0.8; // metres it goes on into the ground

/**
 * How it is made; metres.
 * @typedef {object} FountainForm
 * @property {number} [wide=4.6] @property {number} [high=4.3] To its cornice. @property {number} [deep=0.7]
 * @property {[string, number, number]} [stuff] What it is made of: a name of `SURFACE`, its sRGB colour, how worn it is, 0 to 1.
 * @property {{ wide: number, spring: number, pointed: number, deep: number } | null} [niche] Its arch: how wide, how high it springs, 0 for a round one and up to 1 for a steep point, how far it goes in.
 * @property {number} [pilasters=0.42] How broad those at its ends are; 0 for none.
 * @property {{ wide: number, high: number, lines: number, ground: number, gilt: number } | null} [tablet] The slab for words over the arch: how many lines, and the colours of both.
 * @property {number} [roses=2] Carved roses beside the arch on each side. @property {number} [eave=0.75] How far its flat eave stands out; 0 for a cornice alone.
 * @property {number} [spouts=1] @property {{ wide: number, high: number, deep: number } | null} [trough]
 * @property {{ boards: number, lead: number, spout: number }} [colours] Those of its eave's boards, of the lead over them and of its spouts, sRGB.
 * @property {number} [step=0.16] The step it stands on; 0 for none. @property {number | null} [water=null] The colour of the water in the trough; `null` for a dry one.
 */

const USUAL = {
  ...{
    wide: 4.6,
    high: 4.3,
    deep: 0.7,
    stuff: ['granite', 0xcfc8b8, 0.55],
    pilasters: 0.42,
    roses: 2,
    eave: 0.75,
    spouts: 1,
    step: 0.16,
    water: null,
  },
  niche: { wide: 1.9, spring: 1.75, pointed: 0.55, deep: 0.4 },
  tablet: { wide: 2, high: 0.62, lines: 2, ground: 0x2c4a3c, gilt: 0xc9a24a },
  trough: { wide: 2, high: 0.62, deep: 0.75 },
  colours: { boards: 0x6d5a44, lead: 0x747a7c, spout: 0x8a6a34 },
};

/** Three to begin from: a carved one, a plain one, a long trough for beasts. @type {Readonly<Record<string, FountainForm>>} */
export const FOUNTAINS = Object.freeze({
  carved: {},
  plain: {
    ...{ wide: 2.1, high: 2.5, deep: 0.55, stuff: ['stone', 0xa89c86, 0.7], pilasters: 0, tablet: null, roses: 0, eave: 0, step: 0 },
    niche: { wide: 1.15, spring: 1.15, pointed: 0, deep: 0.25 },
    trough: { wide: 1.2, high: 0.45, deep: 0.5 },
  },
  trough: {
    ...{
      wide: 6.4,
      high: 1.7,
      deep: 0.5,
      stuff: ['stone', 0x9c927f, 0.75],
      pilasters: 0,
      tablet: null,
      roses: 0,
      eave: 0,
      spouts: 4,
      step: 0,
      niche: null,
    },
    ...{ trough: { wide: 5.8, high: 0.6, deep: 0.9 }, water: 0x26332f },
  },
});

/**
 * Builds it, its back at the place told and its front forward.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {{ x: number, y?: number, z: number, yaw: number }} at Where it stands: `yaw` 0 looks to +z, a quarter turn to +x.
 * @param {FountainForm} [form] What differs from a carved one ({@link FOUNTAINS}).
 * @returns {{ spouts: number[][], water: number[], solid: { points: number[][], y0: number, y1: number } }} Where water may run from and where it stands, `[x, y, z]`, and what one
 *   cannot walk through, for `addHouses`.
 */
export function buildFountain(faces, { x, y = 0, z, yaw }, form = {}) {
  const { wide, high, deep, stuff, niche, pilasters, tablet, roses, eave, spouts, trough, step, water } = { ...USUAL, ...form },
    colours = { ...USUAL.colours, ...form.colours },
    [surface, colour, wear] = [SURFACE[stuff[0]], C(stuff[1]), stuff[2]],
    [sin, cos] = [Math.sin(yaw), Math.cos(yaw)],
    half = wide / 2,
    stone = (shade = 1) => faces.use(surface, dim(colour, shade), wear);
  if (surface === undefined)
    throw new RangeError(`There is no surface "${stuff[0]}" to build a fountain of. There are ${Object.keys(SURFACE).join(', ')}.`);
  faces.place({ x, y, z, ax: cos, az: -sin, nx: sin, nz: cos });
  stone();
  const arch = niche ? archOf(niche) : null;
  faces.slab([-half, half], [-SUNK, high], [0, deep], arch ? SIDE.all - SIDE.front - SIDE.bottom : SIDE.all - SIDE.bottom);
  if (arch) front(faces, arch, { half, high, deep, inner: deep - niche.deep, stone });
  if (pilasters)
    for (const side of [-1, 1]) {
      const [a, b] = side < 0 ? [-half - 0.04, -half + pilasters] : [half - pilasters, half + 0.04];
      stone(1.04);
      faces.slab([a, b], [0, high], [0, deep + 0.09]);
      for (const [low, tall, out] of [
        [-SUNK, SUNK + 0.34, 0.07],
        [high - 0.42, 0.1, 0.05],
        [high - 0.22, 0.22, 0.08],
      ])
        // prettier-ignore
        faces.slab([a - out, b + out], [low, low + tall], [0, deep + 0.09 + out], SIDE.all - SIDE.back);
    }
  if (roses && arch) {
    const inner = niche.wide / 2 + RING.wide,
      middle = (inner + half - pilasters) / 2,
      size = Math.min(0.24, (half - pilasters - inner) * 0.36);
    for (const side of [-1, 1])
      for (let i = 0; i < roses; i++)
        rose(faces, [side * middle, niche.spring * (0.45 + (i * 0.95) / Math.max(1, roses - 1 || 1)) + 0.2, deep], size, stone);
  }
  if (tablet) write(faces, tablet, { foot: (arch ? arch.top + RING.wide : high * 0.6) + 0.18, deep, seed: x * 7 + z, stone });
  crown(faces, { half: half + (pilasters ? 0.12 : 0), high, deep, eave, stone, colours });
  if (step) {
    stone(0.86);
    faces.slab([-half - 0.35, half + 0.35], [-SUNK, step], [deep - 0.1, deep + (trough?.deep ?? 0.6) + 0.55]);
  }
  const spoutUp = Math.max((trough?.high ?? 0.5) + step + 0.42, 0.9),
    back = arch ? deep - niche.deep : deep,
    places = Array.from({ length: spouts }, (_, i) => ((i + 0.5) / spouts - 0.5) * (trough?.wide ?? wide) * 0.92);
  for (const u of places) spout(faces, [u, spoutUp, back], { stone, colour: colours.spout });
  if (trough) basin(faces, trough, { rear: arch ? deep - 0.08 : deep, foot: step, water, stone });
  const out = deep + (trough?.deep ?? 0);
  return {
    spouts: places.map(u => faces.point(u, spoutUp, back + 0.2)),
    water: faces.point(0, step + (trough?.high ?? 0) - 0.12, deep + (trough?.deep ?? 0) / 2),
    solid: { points: [[-half, 0], [half, 0], [half, out], [-half, out]].map(([u, o]) => faces.point(u, 0, o)).map(([px, , pz]) => [px, pz]), y0: y - SUNK, y1: y + high }, // prettier-ignore
  };
}

// The points of an arch from its left foot over its head to its right one, `[u, v]`: two arcs that meet in a point, or one.
function archOf({ wide, spring, pointed }) {
  const half = wide / 2,
    reach = half * (1 + pointed), // of each arc; its middle lies so far over to the other side
    over = reach - half,
    end = Math.acos(over / reach),
    right = Array.from({ length: PIECES / 2 + 1 }, (_, i) => {
      const angle = (i / (PIECES / 2)) * end;
      return [reach * Math.cos(angle) - over, spring + reach * Math.sin(angle)];
    }),
    points = [...right.map(([u, v]) => [-u, v]), ...right.toReversed().slice(1)];
  return { points, top: right.at(-1)[1], half };
}

function front(faces, { points, half: open }, { half, high, deep, inner, stone }) {
  stone();
  faces.panel(-half, -SUNK, -open, high, deep);
  faces.panel(open, -SUNK, half, high, deep);
  const outline = [[-open, -SUNK], ...points, [open, -SUNK]]; // prettier-ignore
  points.slice(1).forEach(([u1, v1], i) => {
    const [u0, v0] = points[i];
    // the wall over the arch, and the back of the niche under it
    stone();
    faces.face([[u0, v0, deep], [u1, v1, deep], [u0, high, deep], [u1, high, deep]]); // prettier-ignore
    stone(0.9);
    faces.face([[u0, -SUNK, inner], [u1, -SUNK, inner], [u0, v0, inner], [u1, v1, inner]]); // prettier-ignore
  });
  outline.slice(1).forEach(([u1, v1], i) => {
    const [u0, v0] = outline[i];
    stone(0.82);
    faces.face([[u0, v0, deep], [u0, v0, inner], [u1, v1, deep], [u1, v1, inner]]); // prettier-ignore
  });
  // the band round it, a little proud, with a keystone
  stone(1.06);
  const ring = points.map(([u, v], i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]],
      [du, dv] = [b[0] - a[0], b[1] - a[1]],
      long = Math.hypot(du, dv);
    return [[u, v], [u - (dv / long) * RING.wide, v + (du / long) * RING.wide]]; // prettier-ignore
  });
  const proud = deep + RING.out;
  ring.slice(1).forEach(([lowB, highB], i) => {
    const [lowA, highA] = ring[i];
    faces.face([[...lowA, proud], [...lowB, proud], [...highA, proud], [...highB, proud]]); // prettier-ignore
    faces.face([[...highA, proud], [...highB, proud], [...highA, deep], [...highB, deep]]); // prettier-ignore
    faces.face([[...lowA, deep], [...lowB, deep], [...lowA, proud], [...lowB, proud]]); // prettier-ignore
  });
  // it goes on down to the ground
  for (const side of [-1, 1]) faces.slab([side < 0 ? -open - RING.wide : open, side < 0 ? -open : open + RING.wide], [-SUNK, points[0][1]], [deep, proud], SIDE.noBack - SIDE.bottom); // prettier-ignore
  const top = Math.max(...points.map(([, v]) => v));
  faces.slab([-0.1, 0.1], [top - 0.04, top + RING.wide + 0.07], [deep, proud + 0.05], SIDE.noBack);
}

// A carved rose: a round boss in a ring of petals, on a sunk disc.
function rose(faces, [u, v, out], size, stone) {
  stone(0.9);
  layRound(faces, [u, v, out], [0, 0, 1], [[size, 0], [size, 0.03], [size * 0.86, 0.035], [size * 0.82, 0.012], [1e-3, 0.012]], 20); // prettier-ignore
  stone(1.05);
  for (let i = 0; i < 8; i++) {
    const turn = (i / 8) * 2 * Math.PI;
    layRound(faces, [u + Math.sin(turn) * size * 0.5, v + Math.cos(turn) * size * 0.5, out], [0, 0, 1], [[size * 0.2, 0.01], [size * 0.16, 0.035], [1e-3, 0.045]], 8); // prettier-ignore
  }
  layRound(faces, [u, v, out], [0, 0, 1], [[size * 0.26, 0.01], [size * 0.2, 0.05], [1e-3, 0.065]], 10); // prettier-ignore
}

// Lines of writing nobody can read from the street: strokes of every length, some over and some under the line.
function write(faces, { wide, high, lines, ground, gilt }, { foot, deep, seed, stone }) {
  const chance = createHash(Math.round(Math.abs(seed)) + 17);
  stone(1.05);
  faces.slab([-wide / 2 - 0.09, wide / 2 + 0.09], [foot - 0.09, foot + high + 0.09], [deep, deep + 0.05]);
  faces.use(SURFACE.paint, C(ground), 0.35);
  faces.slab([-wide / 2, wide / 2], [foot, foot + high], [deep, deep + 0.062], SIDE.front);
  faces.use(SURFACE.paint, C(gilt), 0.25);
  const tall = high / lines;
  for (let line = 0; line < lines; line++)
    for (let u = -wide / 2 + 0.07, i = 0; u < wide / 2 - 0.12; i++) {
      const own = n => chance(line, i, n),
        long = 0.05 + 0.13 * own(1),
        up = foot + tall * (line + 0.3 + 0.14 * own(2)),
        out = [deep, deep + 0.074];
      if (own(3) < 0.42) faces.slab([u, u + 0.017], [up - tall * 0.05, up + tall * (0.3 + 0.22 * own(4))], out);
      else faces.slab([u, u + long * 0.85], [up, up + 0.02 + 0.012 * own(5)], out);
      if (own(6) < 0.4) faces.slab([u + 0.02, u + 0.04], [up + tall * 0.33, up + tall * 0.33 + 0.02], out);
      u += own(3) < 0.42 ? 0.045 : long * 0.85;
    }
}

// The cornice in steps, and over it a flat eave of boards under lead.
function crown(faces, { half, high, deep, eave, stone, colours }) {
  stone(1.05);
  for (const [i, out] of [0.05, 0.11, 0.18].entries()) faces.slab([-half - out, half + out], [high + i * 0.08, high + (i + 1) * 0.08], [0, deep + out], SIDE.all - SIDE.back); // prettier-ignore
  const up = high + 0.24;
  if (!eave) return;
  faces.use(SURFACE.wood, C(colours.boards), 0.7);
  faces.slab([-half - eave, half + eave], [up, up + 0.07], [-0.05, deep + eave], SIDE.all);
  faces.use(SURFACE.metal, C(colours.lead), 0.5);
  const [low, top] = [up + 0.07, up + 0.07 + eave * 0.42],
    [u, o] = [half + eave + 0.02, deep + eave + 0.02];
  // it falls to the front and to both sides
  faces.face([[-u, low, o], [u, low, o], [-half * 0.7, top, 0], [half * 0.7, top, 0]]); // prettier-ignore
  faces.face([[-u, low, -0.05], [-u, low, o], [-half * 0.7, top, 0], [-half * 0.7, top, 0]]); // prettier-ignore
  faces.face([[u, low, o], [u, low, -0.05], [half * 0.7, top, 0], [half * 0.7, top, 0]]); // prettier-ignore
}

function spout(faces, [u, v, out], { stone, colour }) {
  stone(1.04);
  layRound(faces, [u, v, out], [0, 0, 1], [[0.15, 0], [0.15, 0.02], [0.1, 0.035], [1e-3, 0.04]], 14); // prettier-ignore
  faces.use(SURFACE.metal, C(colour), 0.45);
  layRound(faces, [u, v, out + 0.03], [0, -0.25, 1], [[0.03, 0], [0.022, 0.03], [0.022, 0.13], [0.03, 0.135], [0.03, 0.15], [1e-3, 0.15]], 10); // prettier-ignore
}

function basin(faces, { wide, high, deep }, { rear, foot, water, stone }) {
  const rim = 0.11,
    [u, near] = [wide / 2, rear + deep];
  stone(0.98);
  for (const across of [[-u, -u + rim], [u - rim, u]]) faces.slab(across, [foot, foot + high], [rear, near], SIDE.all - SIDE.bottom); // prettier-ignore
  faces.slab([-u + rim, u - rim], [foot, foot + high], [near - rim, near], SIDE.front + SIDE.top + SIDE.back);
  // its lip
  faces.slab([-u - 0.04, u + 0.04], [foot + high, foot + high + 0.06], [near - rim, near + 0.04], SIDE.all);
  const full = foot + high - 0.14,
    floor = water === null ? foot + 0.14 : full;
  if (water === null) stone(0.62);
  else faces.use(SURFACE.steel, C(water), 0.1);
  faces.face([[-u + rim, floor, near - rim], [u - rim, floor, near - rim], [-u + rim, floor, rear], [u - rim, floor, rear]]); // prettier-ignore
}
