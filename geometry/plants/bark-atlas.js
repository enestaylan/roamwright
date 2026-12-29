/**
 * The barks of the plant kit's trees (geometry/plants/tree-wood.js): for each kind a square of bark that repeats every way, two bytes a
 * texel, its relief and its tone, drawn in code. Worker-safe: plain arithmetic, no DOM or WebGL.
 *
 * ```js
 * const species = { ...OAK, wood: { ...OAK.wood, bark: BARKS.papery } }; // an oak in a birch's bark
 * ```
 *
 * @level matter
 * @need the bark of an oak, a birch, a pine or a palm on a trunk of my own
 * @module
 */

import { clamp, lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { createHash } from '../../math/numbers/random.js';

/**
 * The barks a tree may wear, by layer of the atlas: `furrowed` (oaks: long ridges that part and join, deep furrows between),
 * `scaled` (spruces: small round flakes), `ridged` (pines and cedars: broad upright plates broken across), `palm` (the cut bases
 * of old fronds in crossing spirals), `fibrous` (redwoods and cypresses: long soft strips), `papery` (birches: smooth, crossed by
 * fine dark lenticels and black clefts), `charred` (burnt wood, checked into shining squares) and `bare` (wood long dead, its
 * bark gone: silver, split along the grain).
 */
export const BARKS = Object.freeze({ furrowed: 0, scaled: 1, ridged: 2, palm: 3, fibrous: 4, papery: 5, charred: 6, bare: 7 });
/** How many metres of a stout bole one square of bark covers, both ways. */
export const BARK_METRES = 0.55;
/** The byte that stands for the tree's own colour in a bark's tone. */
export const BARK_TONE = 160;

const hash = createHash(40961);

// Layered value noise that repeats over the square, its lattices drawn once: `period` cells across the square and `rows` up
// it (fewer: drawn out along the stem), each layer twice as fine as the last and half as strong. A function of (u, v), 0 to 1.
function latticeNoise(period, octaves, seed, rows = period) {
  const layers = Array.from({ length: octaves }, (_, k) => {
    const cells = period << k,
      up = rows << k,
      lattice = new Float32Array(cells * up);
    for (let j = 0; j < up; j++) for (let i = 0; i < cells; i++) lattice[j * cells + i] = hash(i, j, seed + k * 13);
    return { cells, up, lattice, weight: 0.5 ** (k + 1) / (1 - 0.5 ** octaves) };
  });
  return (u, v) => {
    let sum = 0;
    const uu = u - Math.floor(u),
      vv = v - Math.floor(v);
    for (const { cells, up, lattice, weight } of layers) {
      const x = uu * cells,
        y = vv * up,
        i = Math.min(cells - 1, Math.floor(x)),
        j = Math.min(up - 1, Math.floor(y)),
        i1 = i + 1 === cells ? 0 : i + 1,
        j1 = j + 1 === up ? 0 : j + 1,
        fx = x - i,
        fy = y - j,
        sx = fx * fx * (3 - 2 * fx),
        sy = fy * fy * (3 - 2 * fy),
        low = lerp(lattice[j * cells + i], lattice[j * cells + i1], sx),
        high = lerp(lattice[j1 * cells + i], lattice[j1 * cells + i1], sx);
      sum += lerp(low, high, sy) * weight;
    }
    return sum;
  };
}

// The cells of a jittered grid `across` by `up` to the square: a function of (u, v) that writes how far the place lies from its
// cell's edge (in cells' widths, the same across and along, however long the cells), the cell's own random share, and how far up
// its own slope the place stands (-1 to 1: each cell leans a way of its own, so one edge of a flake stands proud), and how level that
// edge lies (0 upright, 1 level).
function cells(across, up, seed, jitter = 0.8) {
  const SITE = 5,
    sites = new Float32Array(across * up * SITE);
  for (let j = 0; j < up; j++)
    for (let i = 0; i < across; i++) {
      const at = (j * across + i) * SITE,
        lean = hash(i, j, seed + 3) * TAU;
      sites[at] = 0.5 + (hash(i, j, seed) - 0.5) * jitter;
      sites[at + 1] = 0.5 + (hash(i, j, seed + 1) - 0.5) * jitter;
      sites[at + 2] = hash(i, j, seed + 2);
      sites[at + 3] = Math.cos(lean);
      sites[at + 4] = Math.sin(lean);
    }
  const tall = across / up; // a cell's height beside its width
  return (u, v, out) => {
    const gx = u * across,
      gy = v * up,
      ix = Math.floor(gx),
      iy = Math.floor(gy);
    let first = 99,
      second = 99,
      ax = 0,
      ay = 0,
      bx = 0,
      by = 0,
      own = 0;
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++) {
        const i = (((ix + a) % across) + across) % across,
          j = (((iy + b) % up) + up) % up,
          at = (j * across + i) * SITE,
          dx = ix + a + sites[at] - gx,
          dy = iy + b + sites[at + 1] - gy,
          squared = dx * dx + dy * dy;
        if (squared < first) {
          second = first;
          bx = ax;
          by = ay;
          first = squared;
          ax = dx;
          ay = dy;
          own = at;
        } else if (squared < second) {
          second = squared;
          bx = dx;
          by = dy;
        }
      }
    // the edge is where both sites are equally near in the grid's own measure; its distance is taken in the bark's
    const nx = bx - ax,
      ny = by - ay;
    out[0] = (second - first) / 2 / Math.max(1e-6, Math.hypot(nx, ny / tall));
    out[3] = Math.abs(ny / tall) / Math.max(1e-6, Math.hypot(nx, ny / tall));
    out[1] = sites[own + 2];
    out[2] = clamp(-(ax * sites[own + 3] + ay * sites[own + 4]) * 1.6, -1, 1);
    return out;
  };
}

const _cell = [0, 0, 0, 0],
  _fine = [0, 0, 0, 0];

// Each bark's relief (0 to 1) and tone (1 the tree's own colour) at (u, v): written into `out`.
const BARK_MAKERS = {
  furrowed() {
    const swayOf = latticeNoise(3, 3, 21),
      kinkOf = latticeNoise(12, 3, 33),
      grainOf = latticeNoise(48, 3, 5, 12);
    const plates = cells(12, 3, 3),
      small = cells(24, 12, 9);
    return (u, v, out) => {
      const sway = (swayOf(u, v) - 0.5) * 0.16,
        kink = (kinkOf(u, v) - 0.5) * 0.07,
        [gap, own, , level] = plates(u + sway + kink, v + kink * 0.6, _cell),
        [crack, own2] = small(u + sway + kink, v + kink, _fine),
        grain = grainOf(u, v),
        ridge = sstep(0.02, 0.34, gap + level * level * 0.16),
        height = ridge * (0.5 + 0.16 * own + 0.2 * sstep(0.01, 0.12, crack) * (0.4 + 0.6 * own2)) + 0.3 * (grain - 0.42);
      out[0] = height;
      out[1] = lerp(0.44, 1.12, sstep(0.05, 0.7, height)) * lerp(0.88, 1.12, own) * lerp(0.8, 1.18, grain);
    };
  },
  scaled() {
    const warpOf = latticeNoise(9, 4, 13),
      warp2Of = latticeNoise(11, 4, 53),
      grainOf = latticeNoise(34, 4, 6);
    const flakes = cells(11, 9, 41, 0.9),
      under = cells(17, 13, 47, 0.9);
    return (u, v, out) => {
      const warp = (warpOf(u, v) - 0.5) * 0.1,
        warp2 = (warp2Of(u, v) - 0.5) * 0.09,
        [gap, own, lean] = flakes(u + warp, v + warp2, _cell),
        [gap2, own2, lean2] = under(u - warp2, v + warp, _fine),
        grain = grainOf(u, v),
        flake = sstep(0, 0.07, gap) * (0.4 + 0.3 * own + 0.18 * lean),
        height = flake + sstep(0, 0.06, gap2) * (0.1 + 0.1 * own2 + 0.07 * lean2) + 0.3 * (grain - 0.42);
      out[0] = height;
      // where a flake has lately fallen the bark is red-brown and dark: the shader warms what is low
      out[1] = lerp(0.52, 1.12, sstep(0.08, 0.78, height)) * lerp(0.88, 1.14, own2) * lerp(0.8, 1.18, grain);
    };
  },
  ridged() {
    const swayOf = latticeNoise(3, 3, 23),
      roughOf = latticeNoise(14, 4, 27),
      grainOf = latticeNoise(30, 4, 7);
    const plates = cells(7, 2, 71, 0.9),
      breaks = cells(12, 15, 75, 0.9);
    return (u, v, out) => {
      const sway = (swayOf(u, v) - 0.5) * 0.17,
        rough = (roughOf(u, v) - 0.5) * 0.08,
        [gap, own] = plates(u + sway + rough, v + rough, _cell),
        [gap2, own2, lean2] = breaks(u + sway * 0.8 + rough, v + rough * 1.4, _fine),
        grain = grainOf(u, v),
        plate = sstep(0.02, 0.24, gap),
        height = plate * (0.34 + 0.3 * sstep(0, 0.09, gap2) * (0.5 + 0.5 * own2) + 0.13 * lean2) + 0.34 * (grain - 0.42) + 0.06;
      out[0] = height;
      out[1] = lerp(0.4, 1.12, sstep(0.04, 0.66, height)) * lerp(0.86, 1.14, own2) * lerp(0.8, 1.18, grain) * lerp(0.94, 1.06, own);
    };
  },
  palm() {
    const wanderOf = latticeNoise(7, 4, 15),
      slipOf = latticeNoise(5, 3, 55),
      fibreOf = latticeNoise(44, 3, 17, 13),
      matOf = latticeNoise(26, 3, 57);
    const across = 4,
      up = 5; // the cut bases stand in crossing spirals: each row half a step on from the one below
    return (u, v, out) => {
      const wander = (wanderOf(u, v) - 0.5) * 0.07,
        slip = (slipOf(u, v) - 0.5) * 0.06,
        row = Math.floor((v + wander) * up * 2),
        y = (v + wander) * up * 2 - row,
        x0 = (u + slip) * across + (((row % 2) + 2) % 2) * 0.5,
        column = Math.floor(x0),
        x = x0 - column - 0.5,
        own = hash(((column % across) + across) % across, ((row % (up * 2)) + up * 2) % (up * 2), 81),
        half = 0.5 * (1.06 - 0.62 * y), // broad at its foot, drawn in to its cut end
        inside = sstep(0, 0.14, half - Math.abs(x)) * sstep(0.0, 0.1, 1.02 - y),
        fibre = fibreOf(u, v),
        mat = matOf(u + slip, v), // the web of old fibre between the bases
        height = inside * (0.34 + 0.4 * y * (0.6 + 0.6 * own)) + (1 - inside) * 0.22 * mat + 0.24 * (fibre - 0.4);
      out[0] = height;
      out[1] = lerp(0.5, 1.02, sstep(0.05, 0.6, height)) * lerp(0.84, 1.18, own * inside + 0.4 * (1 - inside)) * lerp(0.78, 1.2, fibre);
    };
  },
  fibrous() {
    const swayOf = latticeNoise(2, 3, 25),
      threadOf = latticeNoise(60, 3, 19, 7),
      coarseOf = latticeNoise(16, 3, 29, 3);
    const strips = cells(9, 2, 91);
    return (u, v, out) => {
      const sway = (swayOf(u, v) - 0.5) * 0.2,
        thread = threadOf(u + sway * 0.6, v),
        coarse = coarseOf(u + sway, v),
        [gap, own, , level] = strips(u + sway + (coarse - 0.5) * 0.05, v + sway * 0.5, _cell),
        height = sstep(0, 0.34, gap + level * level * 0.5) * (0.4 + 0.16 * own) + 0.36 * (coarse - 0.3) + 0.3 * (thread - 0.42);
      out[0] = height;
      out[1] = lerp(0.46, 1.12, sstep(0.02, 0.7, height)) * lerp(0.8, 1.2, thread) * lerp(0.92, 1.08, own);
    };
  },
  papery() {
    const wanderOf = latticeNoise(9, 4, 31),
      shiftOf = latticeNoise(12, 3, 61),
      peelOf = latticeNoise(5, 5, 39, 10),
      bandOf = latticeNoise(2, 3, 63, 16);
    return (u, v, out) => {
      const wander = (wanderOf(u, v) - 0.5) * 0.09,
        // lenticels: short dark dashes across the stem, many fine and a few long
        dash = sstep(0.6, 0.95, dashes(u, v + wander * 0.05, 7, 66, 35)),
        long = sstep(0.8, 1, dashes(u, v + wander * 0.07, 3, 23, 37)),
        // black clefts where a branch was or the skin has split
        place = cleft(u + wander, v + (shiftOf(u, v) - 0.5) * 0.06, 103),
        peel = peelOf(u, v),
        band = bandOf(u, v), // the skin comes away in level curls, buff beneath
        mark = Math.max(dash * 0.5, long * 0.7, place);
      out[0] = 0.62 - 0.3 * mark + 0.2 * (peel - 0.5) + 0.12 * (band - 0.5);
      out[1] = lerp(1.04, 0.12, mark) * lerp(0.8, 1.12, peel) * lerp(0.92, 1.06, band);
    };
  },
  charred() {
    const warpOf = latticeNoise(9, 4, 41),
      grainOf = latticeNoise(40, 3, 65, 12),
      ashOf = latticeNoise(9, 5, 43);
    const checks = cells(10, 11, 111, 0.7),
      splits = cells(6, 2, 117);
    return (u, v, out) => {
      const warp = (warpOf(u, v) - 0.5) * 0.075,
        [gap, own, lean] = checks(u + warp, v + warp, _cell),
        [split] = splits(u + warp * 1.6, v, _fine),
        grain = grainOf(u, v),
        ash = ashOf(u, v),
        height = sstep(0, 0.1, gap) * (0.5 + 0.2 * own + 0.14 * lean) * sstep(0.01, 0.1, split) + 0.16 * (grain - 0.4);
      out[0] = height;
      out[1] = lerp(0.4, 1.05, height) * lerp(0.75, 1.25, own) + 1.3 * sstep(0.56, 0.78, ash) * height;
    };
  },
  bare() {
    const swayOf = latticeNoise(2, 3, 45),
      grainOf = latticeNoise(52, 3, 47, 5),
      broadOf = latticeNoise(10, 3, 49, 2);
    const splits = cells(8, 1, 121);
    return (u, v, out) => {
      const sway = (swayOf(u, v) - 0.5) * 0.16,
        [gap, , , level] = splits(u + sway, v, _cell),
        grain = grainOf(u + sway, v),
        broad = broadOf(u + sway, v),
        height = 0.45 + 0.4 * (grain - 0.5) - 0.42 * (1 - sstep(0, 0.05, gap + level * 0.2)) * sstep(0.4, 0.6, broad);
      out[0] = height;
      out[1] = lerp(0.42, 1.06, sstep(0.08, 0.42, height)) * lerp(0.8, 1.14, broad) * lerp(0.86, 1.14, grain);
    };
  },
};
// How much of a short stroke across the stem lies at (u, v): rows of dashes, `up` to the square, `across` places to a row.
function dashes(u, v, across, up, seed) {
  const row = Math.floor(v * up),
    y = v * up - row - 0.5,
    wrapped = ((row % up) + up) % up,
    x0 = u * across + hash(wrapped, 7, seed),
    column = Math.floor(x0),
    own = hash(((column % across) + across) % across, wrapped, seed + 1),
    length = 0.12 + 0.36 * hash(((column % across) + across) % across, wrapped, seed + 2),
    x = Math.abs(x0 - column - 0.5);
  return own * sstep(0.45, 0.08, Math.abs(y)) * sstep(length, length * 0.45, x);
}
// A few black lozenges to the square, each broader than it is tall.
function cleft(u, v, seed) {
  let dark = 0;
  for (let k = 0; k < 3; k++) {
    const near = value => value - Math.round(value),
      x = Math.abs(near(u - hash(k, 1, seed))) / lerp(0.05, 0.1, hash(k, 3, seed)),
      y = Math.abs(near(v - hash(k, 2, seed))) / lerp(0.025, 0.055, hash(k, 4, seed));
    dark = Math.max(dark, sstep(1.05, 0.75, x + y));
  }
  return dark;
}

/**
 * One bark as a square that repeats every way, two bytes a texel: relief, and tone (1 at `BARK_TONE`).
 * @param {number} kind - The bark (`BARKS`).
 * @param {number} [size=512] - Texels to a side, a power of two.
 * @returns {Uint8Array}
 */
export function barkPixels(kind, size = 512) {
  const data = new Uint8Array(size * size * 2),
    bark = Object.values(BARK_MAKERS)[kind](),
    out = [0, 0];
  let at = 0;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      bark((x + 0.5) / size, (y + 0.5) / size, out);
      data[at++] = clamp(Math.round(out[0] * 255), 0, 255);
      data[at++] = clamp(Math.round(out[1] * BARK_TONE), 0, 255);
    }
  return data;
}
