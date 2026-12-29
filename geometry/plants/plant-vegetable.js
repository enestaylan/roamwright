/**
 * What a kitchen garden grows, plant by plant, and a bed of any kind set out as people plant it. A kind is a row of numbers
 * (`VEGETABLES`). Drawn by `rendering/plants/plant-material.js`. Worker-safe.
 *
 * ```js
 * const cabbage = vegetableGeometry(VEGETABLES.cabbage);
 * const bed = bedGeometry('onion', { detail: 1 });
 * ```
 *
 * @level whole
 * @need a kitchen garden: cabbages, onions, gourds and beans in rows
 * @module
 */
import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { CREEPERS } from './creeper-kinds.js';
import { creeperGeometry } from './plant-creeper.js';
import { createPlantShape, direction, linear } from './plant-parts.js';

const varied = (colour, rng, least = 0.86, most = 1.14) => {
  const v = lerp(least, most, rng());
  return colour.map(c => c * v);
};

/**
 * The kinds, by name; metres and sRGB colours, sizes estimated. `pitch`: how far apart they are set in a bed; `sway`: beside a blade of
 * grass. Beans and vines are `CREEPERS`' own.
 * - `head`: `outer` leaves round a `heart` of that radius, `leaf`: [length, half-width];
 * - `tops`: `count` plants in two short rows, each of `leaves` round leaves `high` metres, over a bulb of radius `bulb`;
 * - `sprawl`: `runners` over the ground, a leaf every `gap` metres on its own stalk, flowers and fruit among them.
 */
export const VEGETABLES = Object.freeze({
  cabbage: Object.freeze({
    form: 'head',
    pitch: 0.52,
    sway: 0.08,
    outer: 10,
    leaf: Object.freeze([0.19, 0.088]),
    heart: 0.078,
    greens: Object.freeze([0x6d8a68, 0x7d9a72, 0x5f7d5c]),
    pale: 0xb2c48a,
  }),
  onion: Object.freeze({
    form: 'tops',
    pitch: 0.5,
    sway: 0.3,
    count: 8,
    leaves: 6,
    high: 0.4,
    bulb: 0.024,
    greens: Object.freeze([0x5f8250, 0x6f915c, 0x527446]),
    skin: 0xb98a52,
    dead: 0xb3a06c,
  }),
  gourd: Object.freeze({
    form: 'sprawl',
    pitch: 0.78,
    sway: 0.2,
    runners: 4,
    long: 0.62,
    gap: 0.1,
    leaf: Object.freeze([0.15, 0.092]),
    greens: Object.freeze([0x5a7a34, 0x688a3e, 0x4e6c2e, 0x7a9148]),
    fruit: Object.freeze({ count: 2, size: 0.085, colour: 0xb8913e, stripe: 0x5c7434 }),
    flower: Object.freeze({ count: 3, size: 0.045, colour: 0xe0a02a }),
  }),
});

// A ball of `rows` rings, a head of cabbage's or a gourd's: `hueAt(k)` colours each of its `round` gores.
function ball(shape, middle, wide, high, { rows, round, hueAt, part, tint = 0.2, light = [0.35, 0.9], rng = () => 0.5 }) {
  const crown = shape.vertex([middle[0], middle[1] + high, middle[2]], [0, 1, 0], hueAt(0), { tint, part, light: light[1] });
  let last = null;
  for (let j = 1; j <= rows; j++) {
    const down = (j / rows) * Math.PI * 0.72,
      ring = Array.from({ length: round }, (_, i) => {
        const a = (i / round) * TAU,
          r = wide * Math.sin(down) * lerp(0.94, 1.06, rng());
        return shape.vertex(
          [middle[0] + Math.sin(a) * r, middle[1] + Math.cos(down) * high, middle[2] + Math.cos(a) * r],
          unit([Math.sin(a) * Math.sin(down), Math.cos(down) + 0.25, Math.cos(a) * Math.sin(down)]),
          hueAt(i),
          { tint, part, light: lerp(light[1], light[0], j / rows) },
        );
      });
    for (let i = 0; i < round; i++) {
      const next = (i + 1) % round;
      if (!last) shape.triangle(crown, ring[i], ring[next]);
      else {
        shape.triangle(last[i], ring[i], ring[next]);
        shape.triangle(last[i], ring[next], last[next]);
      }
    }
    last = ring;
  }
}

const GROW = {
  head(shape, spec, detail, rng) {
    const greens = spec.greens.map(linear),
      pale = linear(spec.pale),
      rows = detail ? [6] : [spec.outer, 6],
      broad = detail === 2 ? 1.35 : 1;
    shape.tube([0, -0.05, 0], [0, 0.08, 0], 0.015, 0.012, { colour: pale, light: 0.2 });
    rows.forEach((count, row) => {
      for (let k = 0; k < (detail === 2 ? 5 : count); k++) {
        const a = (k / (detail === 2 ? 5 : count)) * TAU + row * 0.5 + rng() * 0.35,
          size = lerp(0.8, 1.12, rng()) * (row ? 0.82 : 1),
          colour = varied(row ? greens[1] : greens[k % greens.length], rng);
        shape.leaf({
          at: [Math.sin(a) * 0.02, 0.03 + row * 0.02, Math.cos(a) * 0.02],
          way: direction(a, row ? 0.72 : lerp(1.0, 1.35, rng())),
          length: spec.leaf[0] * size,
          width: spec.leaf[1] * size * broad,
          lengths: detail ? 1 : 3,
          droop: row ? -0.1 : 0.28,
          fold: row ? 0.55 : 0.28,
          widest: 0.6,
          colour,
          tipColour: colour.map((v, i) => lerp(v, pale[i], 0.3)),
          tint: 0.15,
          light: row ? 0.72 : lerp(0.35, 0.62, rng()),
        });
      }
    });
    ball(shape, [0, 0.085, 0], spec.heart, spec.heart * 0.86, {
      rows: detail ? 2 : 3,
      round: [8, 6, 5][detail],
      hueAt: k => pale.map((v, i) => lerp(greens[1][i], v, k % 2 ? 0.75 : 0.45)),
      part: shape.newPart(),
      light: [0.35, 0.92],
      rng,
    });
  },
  tops(shape, spec, detail, rng) {
    const greens = spec.greens.map(linear),
      skin = linear(spec.skin),
      dead = linear(spec.dead),
      count = Math.round(spec.count * [1, 1, 0.6][detail]),
      kept = [1, 0.7, 0.55][detail];
    for (let k = 0; k < count; k++) {
      const x = ((k >> 1) / (count / 2) - 0.4) * spec.pitch + (rng() - 0.5) * 0.04,
        z = (k % 2 ? 0.25 : -0.25) * spec.pitch + (rng() - 0.5) * 0.04,
        part = shape.newPart(),
        high = spec.high * lerp(0.7, 1.1, rng());
      if (!detail)
        ball(shape, [x, spec.bulb * 0.3, z], spec.bulb, spec.bulb * 1.1, {
          rows: 2,
          round: 6,
          hueAt: () => skin,
          part,
          tint: 0,
          light: [0.25, 0.5],
        });
      for (let j = 0; j < Math.max(2, Math.round(spec.leaves * kept)); j++) {
        const a = j * 2.6 + k,
          bent = rng() < 0.3,
          tall = high * lerp(0.65, 1, rng()),
          out = tall * lerp(0.12, 0.4, rng()),
          at = (t, y) => [x + Math.sin(a) * out * t, y, z + Math.cos(a) * out * t];
        shape.stalk(
          bent
            ? [at(0, 0), at(0.6, tall * 0.62), at(1.6, tall * 0.42)]
            : detail
              ? [at(0, 0), at(1, tall)]
              : [at(0, 0), at(0.35, tall * 0.55), at(1, tall)],
          (bent || !detail ? [0.0038, 0.0046, 0] : [0.005, 0]).map(v => v * [1, 1.3, 2][detail]),
          {
            colours: (bent || !detail ? [0, 0.1, bent ? 0.8 : 0.3] : [0, 0.3]).map(t => greens[j % 3].map((v, i) => lerp(v, dead[i], t))),
            tint: 0.2,
            part,
            light: [0.2, 0.92],
          },
        );
      }
    }
  },
  sprawl(shape, spec, detail, rng) {
    const greens = spec.greens.map(linear),
      stem = linear(spec.greens[3]),
      gap = spec.gap * [1, 1.6, 3.2][detail],
      broad = [1, 1.25, 1.75][detail];
    for (let k = 0; k < spec.runners; k++) {
      let a = (k / spec.runners) * TAU + rng(),
        at = [0, 0.02, 0];
      const run = [[0, -0.04, 0]],
        part = shape.newPart();
      for (let d = 0, side = 1; d < spec.long; d += gap) {
        a += (rng() - 0.5) * 0.9;
        side = -side;
        at = [at[0] + Math.sin(a) * gap, 0.02 + 0.015 * rng(), at[2] + Math.cos(a) * gap];
        run.push(at);
        const lift = lerp(0.08, 0.24, rng()),
          b = a + side * lerp(0.5, 1.4, rng()),
          top = [at[0] + Math.sin(b) * 0.05, at[1] + lift, at[2] + Math.cos(b) * 0.05],
          size = lerp(0.65, 1.1, rng()) * lerp(1.05, 0.7, d / spec.long) * broad;
        if (detail < 2) shape.stalk([at, top], [0.0032, 0.0024], { colour: stem, tint: 0.2, part, light: [0.2, 0.6] });
        const colour = varied(greens[(rng() * greens.length) | 0], rng),
          look = {
            at: top,
            way: unit([Math.sin(b), lerp(-0.45, 0.05, rng()), Math.cos(b)]),
            length: spec.leaf[0] * size,
            width: spec.leaf[1] * size,
            colour,
            tipColour: colour.map(v => v * 1.1),
            tint: 0.2,
            light: lerp(0.5, 0.95, lift / 0.24),
          };
        if (detail < 2) shape.lobedLeaf({ ...look, notch: 0.12, fold: 0.18 });
        else shape.leaf(look);
      }
      if (detail < 2)
        shape.stalk(
          run,
          run.map((_, i) => 0.004 * lerp(1, 0.4, i / run.length)),
          { colour: stem, tint: 0.2, part, light: 0.25 },
        );
    }
    const skin = linear(spec.fruit.colour),
      stripe = linear(spec.fruit.stripe);
    for (let k = 0; k < spec.fruit.count; k++) {
      const a = k * 2.8 + rng(),
        size = spec.fruit.size * lerp(0.6, 1.1, rng()),
        r = lerp(0.14, 0.32, rng());
      ball(shape, [Math.sin(a) * r, size * 0.6, Math.cos(a) * r], size, size * 0.8, {
        rows: detail === 2 ? 2 : 3,
        round: detail ? 6 : 10,
        hueAt: i => (i % 2 ? skin : stripe),
        part: shape.newPart(),
        tint: 0,
      });
    }
    if (detail === 2) return;
    for (let k = 0; k < spec.flower.count; k++) {
      const a = k * 2.2 + rng() * 2,
        r = lerp(0.15, 0.45, rng());
      shape.floret({
        at: [Math.sin(a) * r, lerp(0.1, 0.2, rng()), Math.cos(a) * r],
        up: unit([Math.sin(a) * 0.4, 1, Math.cos(a) * 0.4]),
        petals: 5,
        length: spec.flower.size,
        width: spec.flower.size * 0.4,
        cup: 0.8,
        colour: linear(spec.flower.colour),
        turn: rng(),
      });
    }
  },
};

/**
 * One plant of a kitchen garden, its root at the origin.
 * @param {object} spec - One of `VEGETABLES`, or a world's own.
 * @param {object} [options]
 * @param {number} [options.detail=0] - 0 close by, 2 far off.
 * @param {number} [options.seed=5] - The same seed grows the same plant.
 * @returns {THREE.BufferGeometry} In the layout of `geometry/plants/plant-parts.js`.
 */
export function vegetableGeometry(spec, { detail = 0, seed = 5 } = {}) {
  const shape = createPlantShape({ sway: spec.sway });
  GROW[spec.form](shape, spec, detail, mulberry32(seed));
  return shape.geometry();
}

/**
 * What is set out in beds, by name: its `pitch` (metres from plant to plant and row to row) and `grow(options)`, one plant. For a patch
 * about the walker, whose cells widen ring by ring, a bed's plants come singly in the first and in squares beyond (`BED_SIDES`).
 */
export const BED_PLANTS = Object.freeze({
  ...Object.fromEntries(
    Object.entries(VEGETABLES).map(([name, spec]) => [
      name,
      Object.freeze({ pitch: spec.pitch, grow: options => vegetableGeometry(spec, options) }),
    ]),
  ),
  bean: Object.freeze({ pitch: 0.55, grow: options => creeperGeometry(CREEPERS.bean, options) }),
  grapevine: Object.freeze({ pitch: 1.15, grow: options => creeperGeometry(CREEPERS.grapevine, options) }),
});
/** How many plants stand along the side of the square that is one bed plant in each ring. */
export const BED_SIDES = Object.freeze([1, 2, 4]);
const VARIANTS = 4, // plants of a kind that differ, in one square
  UNEVEN = 0.16; // of the pitch: how far a plant stands off its place in the row

/**
 * A square of a bed in one geometry, its rows along x: `BED_SIDES[detail]` plants a side, each a little out of line, with here and
 * there one that never came up.
 * @param {keyof typeof BED_PLANTS} name - What is planted.
 * @param {object} [options]
 * @param {number} [options.detail=0] - The ring it is for.
 * @param {number} [options.seed=5] - The same seed plants the same square.
 * @returns {THREE.BufferGeometry} In the layout of `geometry/plants/plant-parts.js`.
 */
export function bedGeometry(name, { detail = 0, seed = 5 } = {}) {
  const { pitch, grow } = BED_PLANTS[name],
    side = BED_SIDES[detail];
  if (side === 1) return grow({ detail, seed });
  const rng = mulberry32(seed * 31 + detail),
    grown = Array.from({ length: VARIANTS }, (_, k) => grow({ detail, seed: seed + k * 17 })),
    square = [];
  for (let row = 0; row < side; row++)
    for (let col = 0; col < side; col++) {
      if (square.length && rng() < 0.07) continue;
      const offset = [
        (col - (side - 1) / 2 + (rng() - 0.5) * 2 * UNEVEN) * pitch,
        0,
        (row - (side - 1) / 2 + (rng() - 0.5) * UNEVEN) * pitch,
      ];
      square.push({ from: grown[(rng() * VARIANTS) | 0], offset });
    }
  return joined(square);
}

// Copies of plants in one geometry, each moved by its offset.
function joined(copies) {
  const made = new THREE.BufferGeometry(),
    first = copies[0].from,
    index = [];
  for (const name of ['aGrow', 'aReach']) made.setAttribute(name, first.attributes[name]);
  for (const name of ['position', 'normal', 'color', 'aPlant']) {
    const { itemSize, normalized, array } = first.attributes[name],
      all = new array.constructor(copies.reduce((sum, { from }) => sum + from.attributes[name].array.length, 0));
    let at = 0;
    for (const { from, offset } of copies) {
      const own = from.attributes[name].array;
      all.set(own, at);
      if (name === 'position') for (let i = 0; i < own.length; i++) all[at + i] += offset[i % 3];
      at += own.length;
    }
    made.setAttribute(name, new THREE.BufferAttribute(all, itemSize, normalized));
  }
  let base = 0;
  for (const { from } of copies) {
    for (const i of from.index.array) index.push(i + base);
    base += from.attributes.position.count;
  }
  made.setIndex(index);
  made.computeBoundingSphere();
  made.computeBoundingBox();
  return made;
}
