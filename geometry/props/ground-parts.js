/**
 * What grows and is thrown up on open ground: tufts of grass with flowers among them, over a mound or on the level, the nest of a colony of
 * ants with its runs, a heap of wet earth, and what has run or been trodden into a floor.
 *
 * ```js
 * import { graveMound } from 'roamwright/geometry/props/grave-parts.js';
 * import { antNest, sward } from 'roamwright/geometry/props/ground-parts.js';
 *
 * const { back } = graveMound(into, { long: 2.2 });
 * sward(into, { at: back.at, fits: back, count: 20, flowers: 0.3 });
 * antNest(into, { wide: 0.7 });
 * ```
 *
 * @level part
 * @need grass and flowers on a mound, a roof or a plot, and the nest of ants; a heap of mud that slumps; a stain of blood, soot or mud on a deck or a floor
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32, pickR } from '../../math/numbers/random.js';
import { TAU, clamp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, underOf, within } from './craft.js';
import { ringed, unround } from './limb.js';
import { writeShared } from './shared-corners.js';

const BLADES = [7, 5, 3], // of a tuft: near, middle, far
  STALK = C(0x5f6a34);

/** Tufts of grass strewn over a piece of ground, or over what its joint `rises` to, some with a flower over them. No joints. */
export const sward = definePart(
  'sward',
  {
    wide: [null, 0.02, 400, 'm'], // as its joint says, or 1.5
    deep: [null, 0.02, 400, 'm'],
    count: [14, 1, 4000],
    high: [0.2, 0.01, 4, 'm'], // the highest of them
    full: [0.7, 0.1, 4], // how broad a tuft is beside its height
    grass: [[0x7a8048, 0x8a8a50, 0x6a7440, 0x949058]], // a colour, or a list of them
    flowers: [0, 0, 1], // the share of them that is in flower
    flower: [[0xc8b84a, 0xd8d0b8, 0x9a4a3a, 0x8a7aa0]],
    petal: [null, 0.002, 1, 'm'], // how long one is, from the flower's heart to its tip; a sixth of the tufts' height, if not said
    mottled: [0.08, 0, 0.5],
    groundAt: [null], // the ground's height by place, `(x, z) => y`, in the frame the whole is built in: `at` counts for it; `true`, as its site knows it. Level if not said
  },
  (into, own) => {
    const { fits, count, high, full, flowers, mottled, detail, seed } = own,
      wide = own.wide ?? fits?.wide ?? 1.5,
      deep = own.deep ?? fits?.deep ?? wide,
      chance = mulberry32(seed),
      [grasses, dyes] = [own.grass, own.flower].map(list => [list].flat()),
      under = underOf(own, into),
      blades = BLADES[detail];
    within(into, 'leaf', own, builder => {
      for (let i = 0; i < count; i++) {
        const a = chance() * TAU,
          out = Math.sqrt(chance()) * 0.48,
          [x, z] = [Math.sin(a) * out * wide, Math.cos(a) * out * deep],
          y = (fits?.rises?.(x, z) ?? 0) + under(x, z),
          tall = high * (0.55 + 0.45 * chance()),
          reach = tall * full * 0.5,
          turn = chance() * TAU,
          corners = [],
          triangles = [];
        for (let k = 0; k < blades; k++) {
          const way = turn + ((k + 0.6 * chance()) / blades) * TAU,
            [sin, cos] = [Math.sin(way), Math.cos(way)],
            broad = tall * 0.04 * (1 + detail * 0.7),
            up = tall * (0.7 + 0.3 * chance()),
            bend = reach * (0.5 + 0.8 * chance()),
            foot = reach * 0.22,
            from = corners.length;
          // a blade: broad at its foot, over at its tip, lit as the ground under it is
          corners.push(
            [x + sin * foot - cos * broad, y - high * 0.12, z + cos * foot + sin * broad, sin * 0.3, 0.9, cos * 0.3, 0.62],
            [x + sin * foot + cos * broad, y - high * 0.12, z + cos * foot - sin * broad, sin * 0.3, 0.9, cos * 0.3, 0.62],
            [x + sin * bend * 0.45 + cos * broad, y + up * 0.62, z + cos * bend * 0.45 - sin * broad, sin * 0.4, 0.85, cos * 0.4, 0.92],
            [x + sin * bend * 0.45 - cos * broad, y + up * 0.62, z + cos * bend * 0.45 + sin * broad, sin * 0.4, 0.85, cos * 0.4, 0.92],
            [x + sin * bend, y + up, z + cos * bend, sin * 0.5, 0.8, cos * 0.5, 1.12],
          );
          for (const [p, q, r] of [[0, 1, 2], [0, 2, 3], [3, 2, 4]]) triangles.push(from + p, from + q, from + r, from + p, from + r, from + q); // prettier-ignore
        }
        writeShared(builder, corners, triangles, C(pickR(chance, grasses), mottled, chance));
        const blooms = chance() < flowers,
          dye = C(pickR(chance, dyes), mottled, chance);
        if (blooms) bloom(builder, [x + reach * 0.3, y, z], tall * 1.15, own.petal ?? high * 0.17, detail, dye);
      }
    });
    return {};
  },
);

// A flower: five petals round a heart, a little cupped, on a thin stalk.
function bloom(builder, [x, y, z], tall, size, detail, color) {
  const petals = detail ? 4 : 5,
    corners = [[x, y + tall, z, 0, 1, 0, 0.72]],
    triangles = [],
    thin = size * 0.12;
  // its stalk, seen from either side
  writeShared(
    builder,
    [[x - thin, y - size * 0.6, z], [x + thin, y - size * 0.6, z], [x, y + tall, z]].map((spot, i) => [...spot, 0, 0.9, 0.4, i === 2 ? 1 : 0.7]), // prettier-ignore
    [0, 1, 2, 0, 2, 1],
    STALK,
  );
  for (let k = 0; k < petals * 2; k++) {
    const a = (k / (petals * 2)) * TAU,
      out = size * (k % 2 ? 0.55 : 1);
    corners.push([x + Math.sin(a) * out, y + tall + size * (k % 2 ? 0.1 : 0.3), z + Math.cos(a) * out, Math.sin(a) * 0.3, 0.95, Math.cos(a) * 0.3, k % 2 ? 0.85 : 1.1]); // prettier-ignore
    const [here, next] = [1 + k, 1 + ((k + 1) % (petals * 2))];
    triangles.push(0, here, next, 0, next, here);
  }
  writeShared(builder, corners, triangles, color);
}

/**
 * The nest of a colony of ants: a low heap of the grains they brought up, its mouth in the top, and the runs trodden out from it, dark with what
 * moves along them. Joint: `mouth`.
 */
export const antNest = definePart(
  'antNest',
  {
    wide: [0.6, 0.05, 12, 'm'],
    high: [null, 0.005, 6, 'm'], // a sixth of its breadth, if not said
    runs: [2, 0, 12],
    reach: [0.8, 0.05, 60, 'm'], // how far the longest of them goes
    earth: [0x5a3424],
    ants: [0x3a2a22],
    groundAt: [null], // the ground's height by place, `(x, z) => y`, in the frame the whole is built in: `at` counts for it; `true`, as its site knows it. Level if not said
  },
  (into, own) => {
    const { wide, runs, reach, earth, ants, detail, seed } = own,
      high = own.high ?? wide / 6,
      chance = mulberry32(seed),
      edge = unround(chance, 0.2, 2),
      under = underOf(own, into),
      sides = [16, 10, 7][detail],
      // `[share out, share up]`: from under the ground over the rim of its mouth and down to the dark in it
      rows = [[1.15, -0.5], [1, 0.02], [0.62, 0.62], [0.24, 1], [0.1, 0.72], [0, 0.66]].filter((_, i) => detail < 2 || i !== 2); // prettier-ignore
    within(into, 'clay', own, builder => {
      ringed(
        builder,
        rows.map(([out, up], r) =>
          Array.from({ length: sides }, (_, k) => {
            const a = (k / sides) * TAU,
              far = (wide / 2) * out * edge(a),
              [x, z] = [Math.cos(a) * far, -Math.sin(a) * far];
            return [x, up * high + under(x, z), z, r > rows.length - 3 ? 0.25 : 0.82 + 0.25 * up];
          }),
        ),
        C(earth),
      );
      for (let run = 0; run < runs; run++) {
        const long = reach * (0.5 + 0.5 * chance()),
          steps = clamp(Math.round(long / [0.12, 0.25, 0.5][detail]), 2, 60),
          corners = [],
          triangles = [];
        let way = ((run + chance()) / runs) * TAU,
          [x, z] = [Math.sin(way) * wide * 0.3, Math.cos(way) * wide * 0.3];
        for (let i = 0; i <= steps; i++) {
          const half = 0.022 * (1 - 0.6 * (i / steps)) * (0.7 + 0.6 * chance()),
            side = [Math.cos(way) * half, -Math.sin(way) * half];
          for (const s of [1, -1]) {
            const [px, pz] = [x + side[0] * s, z + side[1] * s];
            corners.push([px, under(px, pz) + 0.006 + (i ? 0 : high * 0.5), pz, 0, 1, 0, 0.85 + 0.3 * chance()]);
          }
          if (i) triangles.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
          way += (chance() - 0.5) * 0.7;
          x += (Math.sin(way) * long) / steps;
          z += (Math.cos(way) * long) / steps;
        }
        writeShared(builder, corners, triangles, C(ants));
      }
    });
    return {
      mouth: { at: (own.at ? own.at.clone() : new Matrix4()).multiply(new Matrix4().makeTranslation(0, high, 0)), wide: wide * 0.2 },
    };
  },
);

/**
 * Wet earth standing in a heap of lumps, broad at its foot: what a figure of clay runs down to, a spoil heap, the casts of a great worm. A scene that
 * makes it lower and broader has it slump. Joint: `top`.
 */
export const mudPile = definePart(
  'mudPile',
  {
    wide: [1.1, 0.05, 40, 'm'], // at its foot
    high: [1.4, 0.03, 30, 'm'],
    narrow: [0.34, 0, 1], // how wide its head is, a share of its foot
    steep: [0.8, 0.2, 3], // how soon it draws in: under 1 it stands stout to near its top
    lumps: [0.22, 0, 0.6], // how far they stand out, a share of its breadth
    rows: [11, 3, 40],
    earth: [0x4f4a3d],
    light: [0x5f584a], // of what is drier in it
    sunk: [0.05, 0, 2, 'm'],
  },
  (into, own) => {
    const { wide, high, narrow, steep, lumps, rows, sunk, detail } = own,
      chance = mulberry32(own.seed),
      sides = [18, 11, 7][detail],
      many = detail ? Math.max(3, Math.ceil(rows / (1 + detail))) : rows,
      dry = C(own.light),
      wet = C(own.earth),
      drier = Math.max(...dry) / Math.max(...wet),
      rings = Array.from({ length: many + 1 }, (_, r) => {
        const u = r / many,
          out = unround(chance, lumps, 2),
          radius = (wide / 2) * (narrow + (1 - narrow) * (1 - u) ** steep) * (r === many ? 0 : 1 + (chance() - 0.5) * lumps),
          y = r ? u * high + (r < many ? ((chance() - 0.5) * high * 0.5) / many : 0) : -sunk;
        return Array.from({ length: sides }, (_, k) => {
          const angle = (k / sides) * TAU,
            far = radius * out(angle) * (1 + (chance() - 0.5) * lumps * 0.6),
            hollow = 0.72 + 0.35 * Math.min(1, Math.max(0, out(angle) - 0.7) / 0.6);
          return [Math.sin(angle) * far, y, Math.cos(angle) * far, hollow * (chance() < 0.3 ? drier : 1)];
        });
      });
    within(into, 'clay', own, builder => ringed(builder, rings, wet));
    return { top: standAt(own, [0, high, 0], wide * narrow, wide * narrow) };
  },
);

/**
 * What has soaked, burned or been trodden into a floor: ragged, thickest in its middle, its rim going over into the colour of the floor under it. It lies level at
 * its joint. No joints.
 */
export const floorStain = definePart(
  'floorStain',
  {
    wide: [0.8, 0.01, 60, 'm'],
    deep: [null, 0.01, 60, 'm'], // as wide, if not said
    ragged: [0.28, 0, 0.6], // how far its rim runs in and out, a share of its breadth
    up: [0.012, 0, 0.2, 'm'], // over the floor
    color: [0x3e0c0a],
    floor: [0x6a5844], // the colour it goes over into
    stuff: ['wood'],
  },
  (into, own) => {
    const { wide, ragged, up, stuff, detail, seed } = own,
      deep = own.deep ?? wide,
      chance = mulberry32(seed),
      [first, second] = [chance() * TAU, chance() * TAU],
      [stain, floor] = [C(own.color), C(own.floor)],
      sides = detail ? 14 : 24,
      rings = detail ? [0.45, 0.8, 1] : [0.3, 0.55, 0.75, 0.9, 1],
      corners = [[0, up, 0, 0, 1, 0, stain]],
      triangles = [];
    for (const [k, out] of rings.entries())
      for (let i = 0; i < sides; i++) {
        const angle = (i / sides) * TAU,
          reach = (out / 2) * (1 + ragged * out * (0.6 * Math.sin(3 * angle + first) + 0.4 * Math.sin(7 * angle + second))),
          gone = clamp(out ** 2.4 * (0.85 + 0.15 * Math.sin(5 * angle + second)), 0, 1),
          next = 1 + k * sides + ((i + 1) % sides),
          here = 1 + k * sides + i;
        corners.push([Math.sin(angle) * reach * wide, up, Math.cos(angle) * reach * deep, 0, 1, 0, stain.map((v, c) => v + (floor[c] - v) * (k + 1 < rings.length ? gone : 1))]); // prettier-ignore
        if (!k) triangles.push(0, here, next);
        else triangles.push(here - sides, here, next, here - sides, next, next - sides);
      }
    within(into, stuff, own, builder => writeShared(builder, corners, triangles, [1, 1, 1]));
    return {};
  },
);
