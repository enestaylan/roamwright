/**
 * What lies about on a quay where boats are worked: stacks of crates, some with fish on ice, heaps of net with their floats, coils of rope, drums and the rings boats are made fast to. Kinds of `buildFitting`
 * (`crates`, `nets`, `coil`, `drums`, `ring`), each by a few numbers. Worker-safe.
 *
 * ```js
 * buildFitting(faces, { kind: 'crates', x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.2, across: 3, high: 4 });
 * buildFitting(faces, { kind: 'crates', x: 3, y: 0, z: 0, ax: 1, az: 0, pick: 0.6, across: 4, high: 1, fish: true, ice: true }); // for sale
 * buildFitting(faces, { kind: 'nets', x: 6, y: 0, z: 0, ax: 1, az: 0, pick: 0.4, long: 3.2, high: 0.8 });
 * buildFitting(faces, { kind: 'ring', x: 9, y: 0, z: 0, ax: 1, az: 0, pick: 0.4, radius: 0.15, tied: 0.7 }); // with an end of rope through it
 * ```
 *
 * @level part
 * @module
 */

import { createHash } from '../../math/numbers/random.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const PLASTIC = [0x2c5f9a, 0xc9c9c0, 0xb5402c, 0x2f7a55].map(colour => C(colour)),
  PLANK = C(0xa5835a),
  ICE = C(0xdfe8ea),
  FISH = [0x8fa0a8, 0x5f7480, 0xb9b3a8, 0xa8695c].map(colour => C(colour)),
  NET = [0x2f5a50, 0x6a3a2a, 0x3a4a6a, 0x26302c].map(colour => C(colour)),
  FLOAT = [0xd8a02c, 0xc9502a, 0xe4e2d8].map(colour => C(colour)),
  ROPE = C(0x9a8a68),
  SLOT = C(0x15181a),
  BUNG = C(0x33363a),
  RUST = C(0x5b3b28),
  BARREL = [0x2a5a80, 0x7a2f26, 0x4a4f50].map(colour => C(colour)),
  CRATE = [0.56, 0.38, 0.19]; // metres: long, deep, high

// Numbers from 0 to 1 that belong to this one thing.
function chanceOf(pick) {
  const hash = createHash(Math.floor(pick * 9973));
  return (a, b = 0, c = 0) => hash(a, b, c);
}

/**
 * Crates side by side, one on another.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame set. @param {object} row
 * @param {number} row.pick 0 to 1, what decides their colours and how they stand. @param {number} [row.across=2] How many stand in a row.
 * @param {number} [row.high=3] How many the highest stack has. @param {boolean} [row.fish=false] Whether the uppermost hold fish, @param {boolean} [row.ice=false] and on ice.
 * @param {boolean} [row.wood=false] Of planks, not of plastic.
 */
export function crates(faces, { pick, across = 2, high = 3, fish = false, ice = false, wood = false }) {
  const chance = chanceOf(pick),
    [long, deep, tall] = CRATE,
    colour = PLASTIC[Math.floor(chance(0, 9) * PLASTIC.length)];
  for (let i = 0; i < across; i++) {
    const count = fish ? high : Math.max(1, high - Math.floor(chance(i, 1) * high * 0.8)),
      middle = (i - (across - 1) / 2) * (long + 0.05);
    for (let k = 0; k < count; k++) {
      const [u, out, foot] = [middle + (chance(i, k, 2) - 0.5) * 0.05, (chance(i, k, 3) - 0.5) * 0.06, k * (tall + 0.01)],
        isTop = k === count - 1;
      faces.use(
        wood ? SURFACE.wood : SURFACE.paint,
        wood ? PLANK : chance(i, k, 4) < 0.8 ? colour : PLASTIC[Math.floor(chance(i, k, 5) * 4)],
        0.55,
      );
      faces.slab(
        [u - long / 2, u + long / 2],
        [foot, foot + tall],
        [out - deep / 2, out + deep / 2],
        isTop ? SIDE.all - SIDE.top - SIDE.bottom : SIDE.all - SIDE.bottom,
      );
      // the slots in its sides
      faces.use(SURFACE.paint, SLOT, 0.8);
      for (const at of [-0.16, 0, 0.16])
        faces.slab(
          [u + at - 0.055, u + at + 0.055],
          [foot + tall * 0.45, foot + tall * 0.68],
          [out + deep / 2, out + deep / 2 + 0.002],
          SIDE.front,
        );
      if (!isTop) continue;
      const level = foot + tall * (fish || ice ? 0.78 : 0.12);
      faces.use(wood ? SURFACE.wood : SURFACE.paint, wood ? PLANK : colour, 0.75);
      within(
        faces,
        [u - long / 2 + 0.02, u + long / 2 - 0.02],
        [level - 0.01, foot + tall],
        [out - deep / 2 + 0.02, out + deep / 2 - 0.02],
      );
      faces.use(ice ? SURFACE.stone : SURFACE.paint, ice ? ICE : wood ? PLANK : colour, ice ? 0 : 0.8);
      faces.slab(
        [u - long / 2 + 0.02, u + long / 2 - 0.02],
        [level - 0.01, level],
        [out - deep / 2 + 0.02, out + deep / 2 - 0.02],
        SIDE.top,
      );
      if (!fish) continue;
      const kind = FISH[Math.floor(chance(i, 7) * FISH.length)],
        size = 0.1 + chance(i, 8) * 0.12,
        rows = Math.max(2, Math.floor((deep - 0.06) / (size * 0.3))),
        fishes = Math.max(2, Math.floor((long - 0.06) / size));
      for (let r = 0; r < rows; r++)
        for (let f = 0; f < fishes; f++) {
          const [fu, fo] = [
            u - long / 2 + 0.05 + (f + 0.45 + 0.2 * (r % 2)) * ((long - 0.1) / fishes),
            out - deep / 2 + 0.04 + (r + 0.5) * ((deep - 0.08) / rows),
          ];
          layFish(faces, [fu, level, fo], size, kind, (chance(r, f, i) - 0.5) * 0.3);
        }
    }
  }
}

// The four sides of a box seen from within, and the rim they end in.
function within(faces, [u0, u1], [v0, v1], [o0, o1]) {
  const round = [[u0, o0], [u1, o0], [u1, o1], [u0, o1]], // prettier-ignore
    wide = [[u0 - 0.02, o0 - 0.02], [u1 + 0.02, o0 - 0.02], [u1 + 0.02, o1 + 0.02], [u0 - 0.02, o1 + 0.02]]; // prettier-ignore
  round.forEach(([u, o], i) => {
    const [[nu, no], [wu, wo], [xu, xo]] = [round[(i + 1) % 4], wide[i], wide[(i + 1) % 4]];
    faces.face([[u, v0, o], [nu, v0, no], [u, v1, o], [nu, v1, no]]); // prettier-ignore
    faces.face([[u, v1, o], [nu, v1, no], [wu, v1, wo], [xu, v1, xo]]); // prettier-ignore
  });
}

// A fish on its side: a body broad before and pointed behind, with its tail.
function layFish(faces, [u, v, out], size, colour, slant) {
  const [half, wide] = [size / 2, size * 0.13],
    at = (along, aside, up) => [u + along, v + up, out + aside + along * slant];
  faces.use(SURFACE.steel, colour, 0.5);
  faces.face([at(-half, 0, 0.004), at(half * 0.2, wide, 0.004), at(-half * 0.3, 0, wide * 0.9), at(half * 0.55, 0, wide * 0.5)]);
  faces.face([at(half * 0.2, -wide, 0.004), at(-half, 0, 0.004), at(half * 0.55, 0, wide * 0.5), at(-half * 0.3, 0, wide * 0.9)]);
  faces.face([
    at(half * 0.55, 0.004, wide * 0.4),
    at(half, wide * 0.9, 0.006),
    at(half * 0.55, -0.004, wide * 0.4),
    at(half, -wide * 0.9, 0.006),
  ]);
}

/**
 * A heap of net with its floats on their line.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame set. @param {object} row
 * @param {number} row.pick 0 to 1. @param {number} [row.long=2.4] Metres. @param {number} [row.deep] Two thirds of that if not given. @param {number} [row.high=0.55]
 */
export function nets(faces, { pick, long = 2.4, deep = long * 0.62, high = 0.55 }) {
  const chance = chanceOf(pick),
    [rounds, rings] = [22, 7],
    phase = [0, 1, 2, 3].map(k => chance(k, 1) * 6.28),
    // flung down in folds: lobes at its edge, soft ridges over it that thin out to nothing
    at = (a, r, lift = 0) => {
      const angle = ((a % rounds) / rounds) * 2 * Math.PI,
        t = r / rings,
        wobble = 1 + 0.15 * Math.sin(angle * 2 + phase[0]) + 0.1 * Math.sin(angle * 3 + phase[1]) + 0.05 * Math.sin(angle * 7 + phase[3]),
        folds =
          0.74 + 0.16 * Math.sin(angle * 3 + phase[2]) + 0.14 * Math.sin(angle * 6 + t * 5 + phase[1]) + 0.1 * Math.sin(t * 9 + phase[3]);
      return [
        Math.cos(angle) * (long / 2) * t * wobble,
        Math.max(0.012, high * (1 - t ** 1.6) * folds) + lift,
        Math.sin(angle) * (deep / 2) * t * wobble,
      ];
    },
    // the way it looks there, from the places about it
    look = (a, r) => {
      const [p, q, s, t] = [at(a + 1, r), at(a - 1 + rounds, r), at(a, Math.min(rings, r + 0.6)), at(a, Math.max(0.05, r - 0.6))],
        [x, y] = [q.map((n, k) => n - p[k]), s.map((n, k) => n - t[k])];
      return r < 0.5 ? [0, 1, 0] : [y[1] * x[2] - y[2] * x[1], y[2] * x[0] - y[0] * x[2], y[0] * x[1] - y[1] * x[0]];
    },
    colour = NET[Math.floor(chance(3) * NET.length)];
  faces.use(SURFACE.cloth, colour, 0.9);
  for (let a = 0; a < rounds; a++)
    for (let r = 0; r < rings; r++) {
      const places = [[a + 1, r + 1], [a, r + 1], [a + 1, r], [a, r]], // prettier-ignore
        corners = places.map(place => at(...place));
      faces.face(corners, corners.map(([u, v, out]) => [(u + v) * 3, (out + v) * 3]), places.map(place => look(...place))); // prettier-ignore
    }
  // its strands, seen where it lies thin and over its folds
  faces.use(SURFACE.cloth, colour.map(n => Math.min(1, n * 1.9 + 0.03)), 0.6); // prettier-ignore
  for (let a = 0; a < rounds; a++)
    for (let r = 1; r < rings; r++) {
      faces.bar(at(a, r, 0.006), at(a + 1, r + 0.9, 0.006), 0.0045);
      faces.bar(at(a + 1, r, 0.006), at(a, r + 0.9, 0.006), 0.0045);
    }
  // the floats, on a line that winds over it
  faces.use(SURFACE.paint, FLOAT[Math.floor(chance(4) * FLOAT.length)], 0.5);
  for (let i = 0; i < Math.round(long * 7); i++) {
    const [u, v, out] = at((i * 1.7 + chance(i, 5)) % rounds, 0.6 + ((i * 0.83) % (rings - 1)));
    faces.drum([u, v - 0.02, out], 0.045, [0.036, 0.026], { sides: 9 });
  }
}

/**
 * Rope or cable in a coil, or a gardener's hose.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame set. @param {object} row
 * @param {number} row.pick 0 to 1. @param {number} [row.radius=0.34] Metres. @param {number} [row.turns=4] One over another. @param {number} [row.thick=0.036] Metres.
 * @param {number} [row.colour] sRGB; hemp's unless given.
 * @param {number} [row.colour] sRGB, of a hose; rope unless told.
 */
export function coil(faces, { pick, radius = 0.34, turns = 4, thick = 0.036, colour }) {
  const chance = chanceOf(pick);
  if (colour === undefined) faces.use(SURFACE.cloth, colour === undefined ? ROPE : C(colour), 0.7);
  else faces.use(SURFACE.paint, C(colour), 0.4);
  for (let k = 0; k < turns; k++) {
    const [r, u, out] = [radius * (1 - 0.05 * k + 0.06 * (chance(k, 1) - 0.5)), (chance(k, 2) - 0.5) * 0.04, (chance(k, 3) - 0.5) * 0.04],
      sides = 14,
      at = i => [u + Math.cos((i / sides) * 2 * Math.PI) * r, thick * (0.5 + k), out + Math.sin((i / sides) * 2 * Math.PI) * r];
    for (let i = 0; i < sides; i++) faces.bar(at(i), at(i + 1), thick / 2);
  }
  // its end lies beside it
  faces.bar([radius, thick / 2, 0], [radius + 0.3, thick / 2, 0.22], thick / 2);
}

/**
 * Drums and cans that stand together.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame set. @param {object} row
 * @param {number} row.pick 0 to 1. @param {number} [row.count=3] How many. @param {number} [row.high=0.88] Metres. @param {number} [row.wide=0.29] Half its breadth.
 */
export function drums(faces, { pick, count = 3, high = 0.88, wide = 0.29 }) {
  const chance = chanceOf(pick);
  for (let i = 0; i < count; i++) {
    const foot = [(i - (count - 1) / 2) * wide * 2.2, 0, (chance(i, 1) - 0.5) * 0.4];
    faces.use(SURFACE.metal, BARREL[Math.floor(chance(i, 2) * BARREL.length)], 0.7);
    // rolled hoops in its side, a rim, and the lid a finger under it
    const hoop = v => [[wide, v - 0.022], [wide + 0.014, v - 0.008], [wide + 0.014, v + 0.008], [wide, v + 0.022]], // prettier-ignore
      rim = wide + 0.008;
    faces.turned(foot, [[rim, 0], [rim, 0.02], [wide, 0.03], ...hoop(high * 0.34), ...hoop(high * 0.66), [wide, high - 0.03], [rim, high - 0.018], [rim, high]], { sides: 20 }); // prettier-ignore
    faces.turned(foot, [[rim, high], [wide - 0.012, high]], { sides: 20 }); // prettier-ignore
    faces.turned([foot[0], high - 0.022, foot[2]], [[wide - 0.012, 0.022], [wide - 0.012, 0]], { sides: 20 }); // prettier-ignore
    faces.turned([foot[0], high - 0.022, foot[2]], [[wide - 0.012, 0], [0.001, 0]], { sides: 20 }); // prettier-ignore
    faces.use(SURFACE.metal, BUNG, 0.4);
    faces.drum([foot[0] + wide * 0.6, high - 0.022, foot[2]], 0.02, [0.032, 0.032], { sides: 8 });
  }
}

/**
 * An iron ring let into the paving, lying as it was dropped, on its rusted plate.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame set. @param {object} row
 * @param {number} row.pick 0 to 1. @param {number} [row.radius=0.13] Metres. @param {number} [row.thick=0.026] The iron's thickness. @param {number} [row.tied=0] How long an end of rope hangs
 *   from it, metres.
 */
export function ring(faces, { pick, radius = 0.13, thick = 0.026, tied = 0 }) {
  const turn = pick * Math.PI,
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    at = i => {
      const angle = (i / 16) * 2 * Math.PI,
        [u, out] = [radius * (1 + Math.cos(angle)), radius * Math.sin(angle)];
      return [u * cos - out * sin, thick * 0.6 + 0.012 * (1 - Math.cos(angle)), u * sin + out * cos];
    };
  faces.use(SURFACE.metal, RUST, 0.9);
  faces.slab([-0.11, 0.11], [0, 0.008], [-0.11, 0.11], SIDE.all - SIDE.bottom);
  faces.bar([-0.03 * sin, thick * 1.3, 0.03 * cos], [0.03 * sin, thick * 1.3, -0.03 * cos], thick * 0.62);
  faces.use(SURFACE.metal, BUNG, 0.8);
  for (let i = 0; i < 16; i++) faces.bar(at(i), at(i + 1), thick / 2);
  if (!tied) return;
  faces.use(SURFACE.cloth, ROPE, 0.8);
  const far = at(0),
    end = i => [far[0] + cos * tied * (i / 6), 0.018 + (i ? 0 : 0.03), far[2] + sin * tied * (i / 6) + 0.09 * Math.sin(i * 1.7 + pick * 9)];
  for (let i = 0; i < 6; i++) faces.bar(end(i), end(i + 1), 0.016);
}
