/**
 * What covers a whole wall: ivy or creeper as patches a stride broad, which lie over one another as slates do, thick in its middle, thin at its rim, and of
 * bare stems where it has died back. A thick patch hides its wall behind a dark inside; over that hang sprays of leaves, and close by single leaves
 * and young shoots. A kind is a row of numbers (`geometry/plants/wall-cover-kinds.js`). Which patch stands where on the walls of a house, clear of its
 * windows, is said by `coverFronts` (`geometry/premises/covered-fronts.js`). Drawn by `rendering/plants/plant-material.js`. Worker-safe.
 *
 * ```js
 * const patch = wallCoverGeometry(WALL_COVERS.ivyThick); // on the plane z = 0, seen from +z, about the origin
 * ```
 *
 * @level whole
 * @need a wall wholly under ivy or Virginia creeper, up to its eaves
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { laySpray, leavesOut } from './leaf-spray.js';
import { DARK_MASS_PART, createPlantShape, linear, varied } from './plant-parts.js';

const DETAIL = Object.freeze([
    // `sprays` of its own share, so much `broad`er; `rows` of its dark inside
    Object.freeze({ sprays: 1, broad: 1, loose: 1, stems: 1, rows: 4 }),
    Object.freeze({ sprays: 0.5, broad: 1.35, loose: 0, stems: 0.5, rows: 2 }),
    Object.freeze({ sprays: 0.2, broad: 2.1, loose: 0, stems: 0, rows: 1 }),
  ]),
  SWAY = 0.05, // beside a blade of grass: it is held by the wall
  HANG = 0.42, // how far the face of a leaf looks up
  RIM = 0.62; // of its half side, how far out its sprays' middles lie

/**
 * One patch, its middle at the origin, on the plane z = 0 and facing +z.
 * @param {object} spec - One of `WALL_COVERS`, or a world's own.
 * @param {object} [options]
 * @param {number} [options.detail=0] - 0 close by, 2 far off.
 * @param {number} [options.seed=5] - The same seed grows the same patch.
 * @returns {import('three').BufferGeometry | null} In the layout of `geometry/plants/plant-parts.js`; null where nothing of it is to be seen so far off.
 */
export function wallCoverGeometry(spec, { detail = 0, seed = 5 } = {}) {
  const shape = createPlantShape({ sway: SWAY }),
    kept = DETAIL[detail],
    rng = mulberry32(seed),
    half = spec.side / 2,
    [near, far] = spec.out,
    greens = spec.greens.map(linear),
    young = spec.young.map(linear),
    wood = spec.wood.map(linear),
    one = list => list[(rng() * list.length) | 0],
    // round about its middle, thinner outward: a place on the wall and how far out it is there, 0 to 1
    place = reach => {
      const turn = rng() * TAU,
        off = Math.sqrt(rng());
      return [Math.cos(turn) * off * half * reach, Math.sin(turn) * off * half * reach, off];
    },
    bulge = off => lerp(1, 0.35, off * off);
  if (!spec.inside && !Math.round(spec.sprays * kept.sprays) && !Math.round(spec.stems * kept.stems)) return null;
  if (spec.inside) inside();
  stems();
  sprays();
  if (kept.loose) {
    leaves();
    shoots();
  }
  return shape.geometry(half);

  // The dark behind its leaves, higher in the middle, its rim on the wall and ragged.
  function inside() {
    const ring = 5 + kept.rows * 2,
      rows = Math.max(1, kept.rows - 1),
      colour = greens[1].map(v => v * 0.75),
      leafLong = spec.leaf[0] * kept.broad,
      heart = [0, 0, spec.inside * 1.3],
      points = Array.from({ length: rows }, (_, j) =>
        Array.from({ length: ring }, (__, k) => {
          const share = (j + 1) / rows,
            turn = ((k + (j % 2) * 0.5 + (rng() - 0.5) * 0.5) / ring) * TAU,
            off = half * share * lerp(0.5, 0.86, rng()); // well within its sprays, whose leaves are its outline
          return [Math.cos(turn) * off, Math.sin(turn) * off, j === rows - 1 ? 0.012 : spec.inside * lerp(0.7, 1.4, rng())];
        }),
      ),
      put = p =>
        shape.vertex(p, unit([p[0] * 0.3, 0.3, 1]), colour, {
          ...{ tint: 1, part: DARK_MASS_PART, off: [p[0] / leafLong + 200, p[1] / leafLong] },
          light: clamp(0.12 + (p[2] / spec.inside) * 0.14 + (detail === 2 ? 0.2 : 0), 0.05, 0.6),
        }),
      made = points.map(row => row.map(put)),
      middle = put(heart);
    for (let k = 0; k < ring; k++) {
      const next = (k + 1) % ring;
      shape.triangle(middle, made[0][k], made[0][next]);
      for (let j = 1; j < rows; j++) {
        shape.triangle(made[j - 1][k], made[j][k], made[j][next]);
        shape.triangle(made[j - 1][k], made[j][next], made[j - 1][next]);
      }
    }
  }

  // Up the wall from its foot to its top, wandering, and forking.
  function stems() {
    for (let i = 0, n = Math.round(spec.stems * kept.stems); i < n; i++) {
      let x = ((i + rng()) / n - 0.5) * 1.6 * half;
      const part = shape.newPart(),
        long = lerp(0.8, 1.15, rng()),
        thick = spec.girth * lerp(0.35, 1.25, rng() ** 1.6),
        points = Array.from({ length: 7 }, (_, k) => {
          const y = ((k / 6) * 2 - 1) * half * long;
          x += (rng() - 0.5) * 0.12;
          return [x, y, 0.012 + thick * 0.6];
        }),
        colour = one(wood).map(v => v * lerp(0.75, 1.15, rng())),
        look = { colour, tint: 0, part };
      shape.stalk(points, points.map((_, k) => thick * lerp(1, 0.7, k / 6)), { ...look, light: [0.45, 0.6] }); // prettier-ignore
      if (detail) continue;
      for (let k = 1; k < 6; k += 2) {
        const side = rng() < 0.5 ? -1 : 1,
          [fx, fy] = points[k],
          reach = lerp(0.18, 0.5, rng());
        shape.stalk(
          [points[k], [fx + side * reach * 0.6, fy + reach * 0.45, 0.014], [fx + side * reach * 0.75, fy + reach * 1.1, 0.012]],
          [thick * 0.5, thick * 0.35, thick * 0.15],
          { ...look, light: [0.45, 0.6] },
        );
      }
    }
  }

  function sprays() {
    for (let i = 0, n = Math.round(spec.sprays * kept.sprays); i < n; i++) {
      const [x, y, off] = place(RIM * lerp(1, 1.25, rng())),
        deep = rng(),
        // it looks out of the wall and up to the light, each otherwise
        face = unit([(rng() - 0.5) * 0.9, HANG + (rng() - 0.5) * 0.5, 1]),
        turn = rng() * TAU,
        aside = unit([Math.cos(turn), Math.sin(turn), -(face[0] * Math.cos(turn) + face[1] * Math.sin(turn)) / face[2]]),
        leafLong = spec.leaf[0] * kept.broad,
        radius = leavesOut(lerp(...spec.size, rng()) * kept.broad ** 0.7, leafLong),
        colour = varied(deep > 0.8 ? one(young).map((v, k) => lerp(v, greens[0][k], 0.5)) : one(greens), rng);
      laySpray(shape, {
        ...{ at: [x, y, Math.max(lerp(near, far * bulge(off), deep), radius * leafLong * 0.28)], across: aside, over: cross(face, aside) },
        ...{ radius, leafLong, number: (i % 97) + 1, outward: [face[0] * 0.5, 0.35, 1], colour },
        light: clamp(0.2 + 0.55 * deep + 0.12 * (y / half), 0.08, 0.92),
      });
    }
  }

  // Leaves by themselves, tip down as they hang, over the sprays.
  function leaves() {
    for (let i = 0; i < spec.loose; i++) {
      const [x, y, off] = place(1.12),
        deep = rng(),
        size = lerp(0.55, 1.15, rng()),
        isYoung = rng() < 0.12,
        colour = varied(isYoung ? one(young) : one(greens), rng, 0.8, 1.25);
      shape.lobedLeaf({
        at: [x, y, lerp(near, far * bulge(off), deep) + 0.03],
        way: unit([(rng() - 0.5) * 1.5, -1, 0.3 + 0.4 * rng()]),
        up: unit([(rng() - 0.5) * 0.7, HANG, 1]),
        ...{ length: spec.leaf[0] * size, width: spec.leaf[1] * size, notch: spec.notch, fold: 0.12 },
        ...{ colour, tipColour: colour.map(v => v * 1.12), tint: 1, light: clamp(0.3 + 0.6 * deep, 0.1, 0.95) },
      });
    }
  }

  // The year's long ones, which stand off it and nod, their leaves by turns.
  function shoots() {
    for (let i = 0; i < spec.shoots; i++) {
      const [x, y] = place(0.95),
        long = lerp(0.2, 0.5, rng()),
        lean = (rng() - 0.5) * 1.2,
        at = t => [x + lean * long * t, y + long * (0.7 * t - 0.75 * t * t), near + far * 0.6 + long * 0.5 * t * (1.4 - t)],
        part = shape.newPart(),
        colour = one(young);
      shape.stalk([at(0), at(0.5), at(1)], [0.003, 0.0025, 0.001], { colour: young[0], tint: 0.5, part, light: [0.5, 0.9] });
      for (let k = 1; k <= 6; k++) {
        const t = k / 6,
          size = lerp(0.85, 0.35, t),
          own = varied(colour, rng);
        shape.lobedLeaf({
          ...{ at: at(t), way: unit([k % 2 ? 1 : -1, -0.5, 0.6]), up: unit([0, 0.6, 1]), part },
          ...{
            length: spec.leaf[0] * size,
            width: spec.leaf[1] * size,
            notch: spec.notch,
            fold: 0.1,
            colour: own,
            tint: 1,
            light: lerp(0.7, 0.95, t),
          },
        });
      }
    }
  }
}
