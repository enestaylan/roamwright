/**
 * The small things that stand before the houses of a lived-in street: plants in pots and old oil tins, bowls put out for the cats, demijohns of water, tied bags, a board
 * with the day's dishes, a rack of cards, a container on wheels, a scooter, cones, a stool with a glass of tea. Kinds of `buildFitting`, each by a few numbers. Worker-safe.
 *
 * ```js
 * buildFitting(faces, { kind: 'pots', x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.2, count: 5, tins: 0.6 });
 * buildFitting(faces, { kind: 'pots', x: 3, y: 0, z: 0, ax: 1, az: 0, pick: 0.8, count: 1, high: 0.5, leaves: 0.9 }); // a small tree by a door
 * buildFitting(faces, { kind: 'container', x: 6, y: 0, z: 0, ax: 1, az: 0, pick: 0.4, colour: 0x2f6a4a });
 * ```
 *
 * @level part
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { loftFaces } from '../builder/city-loft.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { SCOOTERS, layScooter } from './scooter.js';

const linear = list => list.map(colour => C(colour)),
  CLAY = C(0xa8623f),
  EARTH = C(0x2e231a),
  LEAF = linear([0x4d6a34, 0x5f7a3a, 0x3d5a34, 0x748348]),
  BLOOM = linear([0xb3232a, 0xd8567a, 0xe9e4dc, 0xd98a2c]),
  TIN = linear([0xc2a23a, 0x3a6a44, 0xa8322a, 0x4a6f94, 0xb9bdbb]),
  SACK = linear([0x16181a, 0x24324a, 0x1c1e20, 0x3f5a44]),
  CARDS = linear([0xc94f3a, 0x3a7a9a, 0xd8b04a, 0x4a8a5a, 0xe3ddcf, 0x7a4a7a]),
  PAINTS = [0x9db8ae, 0xe5e1d6, 0xb3261e, 0x25282c, 0x31507a, 0xc9b56a],
  IRON = C(0x2b2f31),
  WATER = [0.34, 0.52, 0.62];

/** The colours of its smaller parts. */
const STUFF = {
  bowl: C(0xb9bdbe),
  food: C(0x7a4a28),
  water: C(0x55686c),
  cap: C(0x2f6fae),
  frame: C(0x7a4f30),
  slate: C(0x1d2422),
  chalk: C(0xd9d6cc),
  inside: C(0x121416),
  wheel: C(0x17181a),
  cone: C(0xc9471c),
  band: C(0xe9e8e2),
  saucer: C(0xe3e1da),
  tea: C(0x8a3414),
};

function chanceOf(pick) {
  const hash = createHash(Math.floor(pick * 9973));
  return (a, b = 0, c = 0) => hash(a, b, c);
}

// A bush of leaves: blades that start low and lean outwards, two crossed at every place so that none is seen on its edge.
function bush(faces, [u, v, out], { reach, high, chance, blades = 11 }) {
  for (let i = 0; i < blades; i++) {
    const turn = i * 2.39996 + chance(i, 21),
      lean = reach * (0.35 + 0.65 * chance(i, 22)),
      top = high * (0.55 + 0.45 * chance(i, 23)),
      [cos, sin] = [Math.cos(turn), Math.sin(turn)],
      half = 0.028 + 0.03 * chance(i, 24),
      at = (share, side) => [
        u + cos * lean * share - sin * half * side,
        v + top * Math.sin(share * 1.75),
        out + sin * lean * share + cos * half * side,
      ];
    faces.use(SURFACE.cloth, LEAF[Math.floor(chance(i, 25) * LEAF.length)], 0.25);
    for (const [from, to, wide, next] of [
      [0.05, 0.6, 0.3, 1],
      [0.6, 1.05, 1, 0.1],
    ]) {
      // prettier-ignore
      const corners = [at(from, -wide), at(from, wide), at(to, -next), at(to, next)];
      faces.face(corners);
      faces.face([corners[1], corners[0], corners[3], corners[2]]);
    }
  }
}

/**
 * Plants in pots along a wall, some in tins that oil came in.
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame set. @param {object} row
 * @param {number} row.pick 0 to 1. @param {number} [row.count=3] @param {number} [row.tins=0.4] The share that stand in tins. @param {number} [row.high=0.26] A pot's height, metres.
 * @param {number} [row.leaves=0.34] How high its plant grows over it. @param {number} [row.blooms=0.5] The share that flower.
 */
export function pots(faces, { pick, count = 3, tins = 0.4, high = 0.26, leaves = 0.34, blooms = 0.5 }) {
  const chance = chanceOf(pick);
  let u = -count * high * 0.55;
  for (let i = 0; i < count; i++) {
    const tall = high * (0.75 + 0.5 * chance(i, 1)),
      wide = tall * (0.42 + 0.12 * chance(i, 2)),
      out = (chance(i, 3) - 0.5) * 0.14;
    u += wide;
    if (chance(i, 4) < tins) {
      faces.use(SURFACE.paint, TIN[Math.floor(chance(i, 5) * TIN.length)], 0.8);
      faces.slab([u - wide * 0.8, u + wide * 0.8], [0, tall], [out - wide * 0.8, out + wide * 0.8], SIDE.all - SIDE.top - SIDE.bottom);
      faces.use(SURFACE.soil, EARTH, 0.5);
      faces.slab([u - wide * 0.8, u + wide * 0.8], [tall * 0.9, tall * 0.92], [out - wide * 0.8, out + wide * 0.8], SIDE.top);
    } else {
      faces.use(SURFACE.concrete, CLAY, 0.7);
      faces.turned([u, 0, out], [[wide * 0.66, 0], [wide * 0.92, tall * 0.8], [wide * 1.05, tall * 0.8], [wide * 1.05, tall], [wide * 0.92, tall], [wide * 0.9, tall * 0.9]], { sides: 12 }); // prettier-ignore
      faces.use(SURFACE.soil, EARTH, 0.5);
      faces.drum([u, tall * 0.88, out], 0.01, [wide * 0.9, wide * 0.9], 10);
    }
    const grown = leaves * (0.7 + 0.6 * chance(i, 6));
    bush(faces, [u, tall * 0.9, out], { reach: Math.max(wide, grown * 0.55), high: grown, chance: (a, b) => chance(a, b, i + 1) });
    if (chance(i, 7) < blooms) {
      faces.use(SURFACE.cloth, BLOOM[Math.floor(chance(i, 8) * BLOOM.length)], 0);
      for (let k = 0; k < 7; k++) {
        const [turn, far] = [k * 2.4 + chance(i, k, 9), grown * 0.42 * chance(i, k, 10)];
        faces.drum(
          [u + Math.cos(turn) * far, tall * 0.9 + grown * (0.72 + 0.3 * chance(i, k, 11)), out + Math.sin(turn) * far],
          0.022,
          [0.017, 0.026],
          6,
        );
      }
    }
    u += wide + 0.05;
  }
}

/** What is put out for the cats: a bowl of water, a heap of dry food, the bottom of a bottle. @param {import('../builder/city-surface.js').CityFaces} faces @param {{ pick: number }} row */
export function bowls(faces, { pick }) {
  const chance = chanceOf(pick);
  for (let i = 0; i < 2; i++) {
    const [u, out, wide] = [i * 0.3 - 0.15, (chance(i, 1) - 0.5) * 0.16, 0.085 + 0.03 * chance(i, 2)];
    faces.use(i ? SURFACE.paint : SURFACE.steel, i ? CARDS[Math.floor(chance(i, 3) * 5)] : STUFF.bowl, 0.4);
    faces.turned([u, 0, out], [[wide * 0.72, 0], [wide, 0.055], [wide * 0.94, 0.055], [wide * 0.7, 0.012], [0.001, 0.012]], { sides: 14 }); // prettier-ignore
    faces.use(i ? SURFACE.gravel : SURFACE.paint, i ? STUFF.food : STUFF.water, 0);
    faces.drum([u, 0.03, out], i ? 0.02 : 0.001, [wide * 0.86, i ? wide * 0.3 : wide * 0.86], 12);
  }
  faces.use(SURFACE.gravel, STUFF.food, 0);
  for (let k = 0; k < 9; k++) faces.drum([0.15 + (chance(k, 4) - 0.5) * 0.4, 0, (chance(k, 5) - 0.5) * 0.36], 0.008, [0.008, 0.006], 5);
}

/** Demijohns of drinking water that wait to be fetched, full or empty. @param {import('../builder/city-surface.js').CityFaces} faces @param {{ pick: number, count?: number }} row `count` of them, 3 unless told. */
export function demijohns(faces, { pick, count = 3 }) {
  const chance = chanceOf(pick);
  for (let i = 0; i < count; i++) {
    const [u, out] = [(i - (count - 1) / 2) * 0.3, (chance(i, 1) - 0.5) * 0.08];
    faces.use(SURFACE.steel, WATER, 0.5);
    const ribs = [0.07, 0.15, 0.24, 0.31].flatMap(v => [[0.135, v - 0.016], [0.126, v], [0.135, v + 0.016]]); // prettier-ignore
    faces.turned([u, 0, out], [[0.12, 0], [0.135, 0.02], ...ribs, [0.13, 0.36], [0.07, 0.43], [0.028, 0.45], [0.028, 0.48]], { sides: 14 }); // prettier-ignore
    faces.use(SURFACE.paint, STUFF.cap, 0.2);
    faces.drum([u, 0.48, out], 0.02, [0.032, 0.03], 9);
  }
}

/** Tied bags of refuse, put out for the evening's round. @param {import('../builder/city-surface.js').CityFaces} faces @param {{ pick: number, count?: number, size?: number, colours?: number[] }} row `count` of them, 3 unless told; `size` times as large as a kitchen's, each in one of its `colours`, sRGB hex. */
export function bags(faces, { pick, count = 3, size: large = 1, colours }) {
  const chance = chanceOf(pick),
    sacks = colours ? linear(colours) : SACK;
  for (let i = 0; i < count; i++) {
    const size = (0.17 + 0.09 * chance(i, 1)) * large,
      u = ((i - (count - 1) / 2) * 0.36 + (chance(i, 2) - 0.5) * 0.1) * large,
      out = (chance(i, 3) - 0.5) * 0.26 * large,
      lean = (chance(i, 4) - 0.5) * 0.12;
    faces.use(SURFACE.cloth, sacks[Math.floor(chance(i, 5) * sacks.length)], 0.1);
    const ring = (up, wide, k) => ({ at: [u + lean * up, size * up, out], wide: size * wide * (0.94 + 0.12 * chance(i, k, 6)), high: size * wide * (0.94 + 0.12 * chance(i, k, 7)), tilt: Math.PI / 2, square: 0.12 }); // prettier-ignore
    loftFaces(faces, [ring(0.01, 0.6, 0), ring(0.25, 0.98, 1), ring(0.75, 1.02, 2), ring(1.25, 0.72, 3), ring(1.55, 0.26, 4), ring(1.62, 0.12, 5), ring(1.9, 0.3, 6)], { sides: 9 }); // prettier-ignore
  }
}

/** A board that stands on its own two legs, what is cooked today chalked on both sides. @param {import('../builder/city-surface.js').CityFaces} faces @param {{ pick: number }} row */
export function board(faces, { pick }) {
  const chance = chanceOf(pick),
    [half, high, spread] = [0.3, 1.02, 0.24];
  for (const way of [1, -1]) {
    const at = (u, v, lift = 0) => [way * u, v, way * (spread * (1 - v / high) + 0.012 + lift)],
      plate = (u0, u1, v0, v1, lift) => faces.face([at(u0, v0, lift), at(u1, v0, lift), at(u0, v1, lift), at(u1, v1, lift)]);
    faces.use(SURFACE.wood, STUFF.frame, 0.4);
    plate(-half, half, 0, high, 0);
    faces.use(SURFACE.paint, STUFF.slate, 0.6);
    plate(-half + 0.04, half - 0.04, 0.14, high - 0.05, 0.008);
    // a heading, then a line for each dish with its price at the end
    for (let i = 0; i < 8; i++) {
      const v = high - 0.14 - i * 0.088,
        long = i ? 0.16 + 0.14 * chance(i, 1) : 0.3;
      faces.use(SURFACE.paint, i ? STUFF.chalk : BLOOM[3], 0);
      const start = i ? -half + 0.075 : -long / 2;
      // words: strokes of uneven length, as chalk is seen from three steps away
      for (let u = start, k = 0; u < start + long; k++) {
        const word = 0.03 + 0.05 * chance(i, k, 2);
        plate(u, Math.min(u + word, half - 0.08), v, v + (i ? 0.022 : 0.036), 0.012);
        u += word + 0.016;
      }
      if (i) plate(half - 0.115, half - 0.07, v, v + 0.022, 0.012);
    }
  }
  faces.use(SURFACE.wood, STUFF.frame, 0.4);
  faces.slab([-half, half], [high - 0.01, high + 0.02], [-0.02, 0.02], SIDE.all);
}

/** A turning rack of cards before a shop. @param {import('../builder/city-surface.js').CityFaces} faces @param {{ pick: number, high?: number }} row `high` metres, 1.7 unless told. */
export function rack(faces, { pick, high = 1.7 }) {
  const chance = chanceOf(pick);
  faces.use(SURFACE.metal, IRON, 0.4);
  faces.drum([0, 0, 0], 0.03, [0.24, 0.2], 14);
  faces.bar([0, 0, 0], [0, high, 0], 0.018);
  const rows = Math.floor((high - 0.45) / 0.19);
  for (let side = 0; side < 4; side++) {
    const turn = (side / 4) * Math.PI * 2 + pick * 3,
      [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    for (let row = 0; row < rows; row++)
      for (const column of [-0.5, 0.5]) {
        const v = 0.42 + row * 0.19,
          at = (along, up, lean) => [cos * (0.19 + lean) - sin * along, up, sin * (0.19 + lean) + cos * along];
        // the picture on it: two fields under a pale rim
        for (const [inset, up0, up1, colour] of [
          [0, 0, 0.15, 4],
          [0.008, 0.008, 0.075, Math.floor(chance(side * 9 + row, column + 1, 1) * 6)],
          [0.008, 0.075, 0.142, 1],
        ]) {
          // prettier-ignore
          faces.use(SURFACE.paint, CARDS[colour], 0);
          const lift = inset ? 0.003 : 0,
            [a, b] = [column * 0.116 - 0.052 + inset, column * 0.116 + 0.052 - inset];
          faces.face([at(b, v + up0, lift + 0.03), at(a, v + up0, lift + 0.03), at(b, v + up1, lift), at(a, v + up1, lift)]);
        }
      }
  }
}

/**
 * A container on wheels for a street's refuse, its lid shut or thrown back.
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame set. @param {object} row
 * @param {number} row.pick 0 to 1. @param {number} [row.colour=0x5d6468] sRGB. @param {number} [row.wide=1.3] Metres. @param {number} [row.high=1.15]
 */
export function container(faces, { pick, colour = 0x5d6468, wide = 1.3, high = 1.15 }) {
  const [half, deep] = [wide / 2, 0.5],
    foot = 0.16;
  faces.use(SURFACE.metal, C(colour), 0.85);
  // narrower below, ribs down its front
  const at = (u, v, out) => {
    const share = 0.86 + (0.14 * (v - foot)) / (high - foot);
    return [u * half * share, v, out * deep * share];
  };
  const round = [[-1, 1], [1, 1], [1, -1], [-1, -1]]; // prettier-ignore
  round.forEach(([u, out], i) => {
    const [nextU, nextOut] = round[(i + 1) % 4];
    faces.face([at(u, foot, out), at(nextU, foot, nextOut), at(u, high, out), at(nextU, high, nextOut)]);
  });
  for (const u of [-0.55, 0, 0.55]) faces.bar(at(u, foot + 0.05, 1), at(u, high - 0.06, 1), 0.022);
  faces.slab([-half - 0.03, half + 0.03], [high - 0.06, high], [-deep - 0.03, deep + 0.03], SIDE.all - SIDE.bottom);
  // the lid is a half barrel
  const open = pick > 0.72,
    lid = k => {
      const turn = (k / 6) * Math.PI;
      return open
        ? [high + 0.02 + Math.sin(turn) * 0.2 + (1 - k / 6) * 0.75, -deep - 0.06 - 0.14 * Math.sin(turn)]
        : [high + Math.sin(turn) * 0.24, Math.cos(turn) * deep];
    };
  for (let k = 0; k < 6; k++) {
    const [[v0, o0], [v1, o1]] = [lid(k), lid(k + 1)];
    faces.face([[-half, v0, o0], [half, v0, o0], [-half, v1, o1], [half, v1, o1]]); // prettier-ignore
    if (open) faces.face([[half, v0, o0], [-half, v0, o0], [half, v1, o1], [-half, v1, o1]]); // prettier-ignore
    else for (const way of [1, -1]) faces.face(way > 0 ? [[half, high, o0], [half, high, o1], [half, v0, o0], [half, v1, o1]] : [[-half, high, o1], [-half, high, o0], [-half, v1, o1], [-half, v0, o0]]); // prettier-ignore
  }
  if (open) {
    faces.use(SURFACE.paint, STUFF.inside, 0.5);
    faces.slab([-half + 0.05, half - 0.05], [high - 0.02, high + 0.005], [-deep + 0.05, deep - 0.05], SIDE.top);
  }
  faces.use(SURFACE.paint, STUFF.wheel, 0.7);
  for (const u of [-half * 0.74, half * 0.74])
    for (const out of [-0.36, 0.36]) faces.bar([u - 0.03, 0.085, out], [u + 0.03, 0.085, out], 0.08);
}

/** One or more scooters side by side on their stands, noses to the street. @param {import('../builder/city-surface.js').CityFaces} faces @param {{ pick: number, count?: number, forms?: string[] }} row Names of `SCOOTERS`. */
export function scooters(faces, { pick, count = 1, forms = ['scooter', 'courier', 'scooter', 'motorbike'] }) {
  const chance = chanceOf(pick),
    { frame } = faces,
    { x, z, ax, az, nx, nz } = frame;
  for (let i = 0; i < count; i++) {
    const along = (i - (count - 1) / 2) * 0.78,
      turn = Math.PI / 2 - 0.35 + (chance(i, 1) - 0.5) * 0.35, // askew, so that more find room
      [cos, sin] = [Math.cos(turn), Math.sin(turn)],
      way = [ax * cos + nx * sin, az * cos + nz * sin],
      form = SCOOTERS[forms[Math.floor(chance(i, 2) * forms.length)]];
    faces.place({ ...frame, x: x + ax * along, z: z + az * along, ax: way[0], az: way[1], nx: -way[1], nz: way[0] });
    layScooter(faces, { ...form, paint: form.box ? form.paint : PAINTS[Math.floor(chance(i, 3) * PAINTS.length)] });
  }
  faces.place(frame);
}

/** Cones that keep a place free. @param {import('../builder/city-surface.js').CityFaces} faces @param {{ pick: number, count?: number }} row `count` of them, 2 unless told. */
export function cones(faces, { pick, count = 2 }) {
  const chance = chanceOf(pick);
  for (let i = 0; i < count; i++) {
    const at = [(i - (count - 1) / 2) * 1.3, 0, (chance(i, 1) - 0.5) * 0.4];
    faces.use(SURFACE.paint, STUFF.cone, 0.7);
    faces.slab([at[0] - 0.17, at[0] + 0.17], [0, 0.03], [at[2] - 0.17, at[2] + 0.17], SIDE.all - SIDE.bottom);
    faces.turned(at, [[0.125, 0.03], [0.09, 0.2]], { sides: 14 }); // prettier-ignore
    faces.turned(at, [[0.062, 0.33], [0.024, 0.5], [0.001, 0.5]], { sides: 14 }); // prettier-ignore
    faces.use(SURFACE.paint, STUFF.band, 0.5);
    faces.turned(at, [[0.09, 0.2], [0.062, 0.33]], { sides: 14 }); // prettier-ignore
  }
}

/** A low stool with a glass of tea on it, and a second for who drinks it. @param {import('../builder/city-surface.js').CityFaces} faces @param {{ pick: number }} row */
export function stool(faces, { pick }) {
  const chance = chanceOf(pick),
    colour = CARDS[Math.floor(chance(0, 1) * 4)];
  for (const [u, out] of [
    [-0.28, 0],
    [0.3, 0.1],
  ]) {
    // prettier-ignore
    faces.use(SURFACE.wood, colour, 0.6);
    faces.slab([u - 0.16, u + 0.16], [0.38, 0.41], [out - 0.16, out + 0.16], SIDE.all);
    for (const a of [-0.13, 0.13])
      for (const b of [-0.13, 0.13]) faces.bar([u + a * 1.15, 0, out + b * 1.15], [u + a, 0.38, out + b], 0.016);
    for (const side of [-0.13, 0.13]) {
      faces.bar([u - 0.14, 0.17, out + side], [u + 0.14, 0.17, out + side], 0.01);
      faces.bar([u + side, 0.21, out - 0.14], [u + side, 0.21, out + 0.14], 0.01);
    }
  }
  faces.use(SURFACE.paint, STUFF.saucer, 0.1);
  faces.turned([-0.28, 0.41, 0], [[0.03, 0], [0.055, 0.012], [0.05, 0.013], [0.001, 0.006]], { sides: 14 }); // prettier-ignore
  faces.use(SURFACE.paint, STUFF.tea, 0);
  faces.turned([-0.28, 0.418, 0], [[0.02, 0], [0.025, 0.02], [0.019, 0.045], [0.026, 0.078], [0.001, 0.074]], { sides: 12 }); // prettier-ignore
}
