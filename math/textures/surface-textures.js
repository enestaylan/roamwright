/**
 * Tiles for the surfaces a world is built of, worked out in code: masonry, plaster, roof tiles, rock, planks, foliage, ground, roads,
 * brick and ice.
 *
 * ```js
 * const { ashlar, roofTiles } = createSurfaceTextures({ noise: createNoise(7), hash2: createHash(7) });
 * const pixels = fillPixels({ size: 64, make: ashlar });
 * ```
 *
 * @level matter
 * @need masonry, roof tiles, planks, brick and earth to cover walls and ground, made in code
 * @module
 */

import { cellEdge } from './cell-edge.js';
import { mulberry32 } from '../numbers/random.js';
import { clamp, sstep } from '../numbers/scalar.js';

const CRUMB_SHEET = 512; // texels a side of the ground's relief
const CRUMB_SPREAD = 0.21; // how far its texels stand from their mean of a half (one standard deviation)
const texelOf = (share, side) => Math.min(side - 1, Math.floor(share * side));

// The small relief of open ground, 0 to 1 a texel, its edges meeting: crumbs of soil of every size heaped over one another, the
// larger the rarer, and dead stalks and roots lying across them every way. Value noise in its place reads as woven cloth under a
// low sun, since its bumps all lie on one square lattice.
function crumbs(seed = 907) {
  const random = mulberry32(seed),
    side = CRUMB_SHEET,
    height = new Float32Array(side * side),
    wrap = i => ((i % side) + side) % side;
  const CRUMBS = 15000,
    STALKS = 1500;
  for (let i = 0; i < CRUMBS; i++) {
    const cx = random() * side,
      cy = random() * side,
      size = 1.5 + 8.5 * random() ** 4, // its half-width in texels
      long = 0.7 + random() * 0.6,
      turn = random() * Math.PI,
      c = Math.cos(turn),
      s = Math.sin(turn),
      sits = random() * 0.35, // how far it stands out of the soil
      reach = Math.ceil(size * 1.4);
    for (let y = -reach; y <= reach; y++)
      for (let x = -reach; x <= reach; x++) {
        const along = (x * c + y * s) / (size * long),
          across = ((y * c - x * s) * long) / size,
          dome = 1 - along * along - across * across;
        if (dome <= 0) continue;
        const k = wrap(Math.floor(cy) + y) * side + wrap(Math.floor(cx) + x);
        height[k] = Math.max(height[k], sits + Math.sqrt(dome) * (0.3 + size * 0.05));
      }
  }
  for (let i = 0; i < STALKS; i++) {
    let x = random() * side,
      y = random() * side,
      heading = random() * Math.PI * 2;
    const length = 8 + random() * 30,
      bend = (random() - 0.5) * 0.06,
      lies = 0.75 + random() * 0.3;
    for (let k = 0; k < length; k++) {
      const at = wrap(Math.floor(y)) * side + wrap(Math.floor(x));
      height[at] = Math.max(height[at], lies);
      x += Math.cos(heading);
      y += Math.sin(heading);
      heading += bend;
    }
  }
  let sum = 0,
    squares = 0;
  for (let i = 0; i < height.length; i++) {
    sum += height[i];
    squares += height[i] * height[i];
  }
  const mean = sum / height.length,
    deviation = Math.sqrt(squares / height.length - mean * mean);
  for (let i = 0; i < height.length; i++) height[i] = clamp(0.5 + ((height[i] - mean) / deviation) * CRUMB_SPREAD, 0, 1);
  return height;
}

/**
 * Tileable surface textures worked out in code: masonry, plaster, roof tiles, rock, planks, foliage, ground, road, brick and ice.
 * Each maker returns fill(u, v, out): for the place (u, v) of the tile, 0 to 1 each way, it writes the texel's channels into
 * `out` as numbers from 0 to 255. The makers need nothing of the page, so a worker can fill them (fillPixels below).
 * noise: a seeded { tfbm, tnoise } of math/numbers/noise.js; hash2: a seeded hash of math/numbers/random.js. The same seeds give the same
 * textures every time.
 */
export function createSurfaceTextures({ noise: { tfbm, tnoise }, hash2 }) {
  // Coursed ashlar: courses of uneven height, blocks of uneven length, thin joints, and each block its own tone.
  function ashlar({ seed = 611, courses = 10 } = {}) {
    const random = mulberry32(seed),
      courseCount = courses,
      rows = [];
    let stacked = 0;
    for (let i = 0; i < courseCount; i++) {
      const height = 0.75 + random() * 0.6;
      rows.push({ y0: stacked, h: height });
      stacked += height;
    }
    for (const row of rows) {
      row.y0 /= stacked;
      row.h /= stacked;
      const n = 3 + ((random() * 3) | 0),
        cuts = [];
      let cutPosition = random();
      for (let k = 0; k < n; k++) {
        cuts.push(cutPosition % 1);
        cutPosition += (0.7 + random() * 0.6) / n;
      }
      row.cuts = cuts.sort((p, q) => p - q);
      row.tone = cuts.map(() => 0.86 + random() * 0.26);
      row.warm = cuts.map(() => random());
    }
    return (u, v, out) => {
      let row = rows[courseCount - 1];
      for (let i = 0; i < courseCount; i++)
        if (v < rows[i].y0 + rows[i].h) {
          row = rows[i];
          break;
        }
      const cuts = row.cuts,
        m = cuts.length;
      let k = m - 1;
      for (let i = 0; i < m; i++)
        if (u < cuts[i]) {
          k = (i + m - 1) % m;
          break;
        }
      const startCut = cuts[k],
        endCut = cuts[(k + 1) % m],
        w = (endCut - startCut + 1) % 1 || 1,
        bu = ((u - startCut + 1) % 1) / w,
        bv = (v - row.y0) / row.h;
      const dj = Math.min(Math.min(bu, 1 - bu) * w, Math.min(bv, 1 - bv) * row.h); // distance to the nearest joint, in tile units
      const joint = sstep(0.0, 0.0055, dj),
        edge = sstep(0.0, 0.028, dj),
        n = tfbm(u, v, 8, 4, 62),
        pit = sstep(0.62, 0.8, tfbm(u, v, 32, 2, 65));
      const brightness = (158 + n * 62) * row.tone[k] * (0.72 + 0.28 * joint) * (0.93 + 0.07 * edge) * (1 - 0.12 * pit),
        warm = row.warm[k];
      out[0] = brightness * (1 + 0.03 * warm);
      out[1] = brightness * 0.985;
      out[2] = brightness * (0.95 - 0.04 * warm);
    };
  }

  // Rubble masonry: rough stones of every size, unsquared and in no courses, bedded in thick mortar. Each stone has its own tone
  // and grain and rounds over to its rim; the mortar lies back between them. Two sizes of stone are mixed: a large stone is
  // split where its own number says. big, small: stones a side of the tile; joint, rim: the mortar's half-width and the
  // rim's, in tile units; mortar: how bright it is, 0 to 255, dark where it is old and wet and pale where lime is in it.
  function rubble({
    big: BIG = 6,
    small: SMALL = 11,
    split: SPLIT = 0.5,
    joint: JOINT = 0.008,
    rim: RIM = 0.016,
    mortar: MORTAR = 84,
  } = {}) {
    const big = [0, 0],
      small = [0, 0];
    return (u, v, out) => {
      const w = (tfbm(u, v, 5, 3, 91) - 0.5) * 0.09 + (tfbm(u, v, 13, 2, 102) - 0.5) * 0.025, // warped twice, so no stone is a polygon
        eb = cellEdge(hash2, u + w, v - w * 0.8, BIG, 92, big),
        split = hash2(big[0], big[1], 93) < SPLIT,
        es = split ? cellEdge(hash2, u - w * 0.8, v + w, SMALL, 94, small) : 1,
        e = Math.min(eb, es),
        id = split ? hash2(small[0], small[1], 95) : hash2(big[0], big[1], 96);
      const joint = JOINT * (0.6 + 1.3 * tfbm(u, v, 9, 2, 97)), // the mortar's width wanders
        inStone = sstep(joint, joint + 0.005, e),
        rim = sstep(joint, joint + RIM, e), // a rough stone rounds over to its rim
        grain = tfbm(u, v, 24, 3, 98),
        pit = sstep(0.66, 0.82, tfbm(u, v, 40, 2, 99));
      const tone = 0.8 + 0.35 * id,
        stone = (150 + 60 * grain) * tone * (0.72 + 0.28 * Math.sqrt(rim)) * (1 - 0.12 * pit),
        mortar = MORTAR + 26 * tfbm(u, v, 14, 3, 100) + 14 * tfbm(u, v, 60, 2, 103), // lying back, flat and sandy
        brightness = mortar + (stone - mortar) * inStone,
        warm = (hash2(big[0] + 7, big[1], 101) - 0.5) * 0.08 * inStone; // ironstone, limestone and grey field stone
      out[0] = clamp(brightness * (1 + warm), 0, 255);
      out[1] = clamp(brightness * 0.985, 0, 255);
      out[2] = clamp(brightness * (0.95 - warm), 0, 255);
    };
  }

  // Rubble in rough courses: stones as they came, only turned to their flattest side, in rows that waver, some rows of small ones, chips of
  // stone and tile pressed into the wide joints. courses: rows to the tile; perCourse: stones in a row, about; joint: the mortar's half-width in
  // tile units; mortar: how bright it is, 0 to 255; waver: how far a row strays from the level, in tile units.
  function coursedRubble({ seed = 733, courses = 9, perCourse = 6, joint: JOINT = 0.006, mortar: MORTAR = 128, waver = 0.03 } = {}) {
    const random = mulberry32(seed),
      heights = Array.from({ length: courses }, () => 0.55 + random() * 0.9),
      whole = heights.reduce((sum, height) => sum + height, 0),
      rows = [];
    let stacked = 0;
    for (const height of heights) {
      const count = Math.max(2, Math.round((perCourse * (0.75 + random() * 0.5) * (whole / courses)) / height)),
        first = random();
      rows.push({ from: stacked / whole, high: height / whole, cuts: Array.from({ length: count }, (_, i) => (first + (i + (random() - 0.5) * 0.55) / count) % 1).sort((a, b) => a - b) }); // prettier-ignore
      stacked += height;
    }
    return (u, v, out) => {
      const wavedV = (v + (tfbm(u, v, 4, 3, 191) - 0.5) * waver * 2 + (tfbm(u, v, 17, 2, 192) - 0.5) * 0.018 + 1) % 1,
        wavedU = (u + (tfbm(u, v, 9, 3, 193) - 0.5) * 0.05 + 1) % 1,
        index = Math.max(
          0,
          rows.findLastIndex(({ from }) => wavedV >= from),
        ),
        { from, high, cuts } = rows[index],
        after = cuts.findIndex(cut => wavedU < cut),
        next = after < 0 ? 0 : after,
        start = cuts[(next + cuts.length - 1) % cuts.length],
        wide = (cuts[next] - start + 1) % 1 || 1,
        across = ((wavedU - start + 1) % 1) / wide,
        up = (wavedV - from) / high,
        own = hash2(index, next, 194),
        // the corners of a stone are knocked off: near two joints at once it ends sooner
        aside = Math.min(across, 1 - across) * wide,
        level = Math.min(up, 1 - up) * high,
        away = Math.min(aside, level, (aside + level) * 0.62),
        joint = JOINT * (0.5 + 1.4 * tfbm(u, v, 11, 2, 195)),
        inStone = sstep(joint, joint + 0.005, away),
        rim = sstep(joint, joint + 0.02, away),
        grain = tfbm(u, v, 24, 3, 196),
        pit = sstep(0.62, 0.8, tfbm(u, v, 38, 2, 197)),
        chip = sstep(0.68, 0.74, tfbm(u, v, 46, 2, 198)) * 34,
        stone = (146 + 64 * grain) * (0.74 + 0.42 * own) * (0.7 + 0.3 * Math.sqrt(rim)) * (1 - 0.16 * pit),
        mortar = MORTAR + 30 * tfbm(u, v, 15, 3, 199) - chip,
        brightness = mortar + (stone - mortar) * inStone,
        warm = (hash2(index + 5, next, 200) - 0.45) * 0.1 * inStone;
      out[0] = clamp(brightness * (1 + warm), 0, 255);
      out[1] = clamp(brightness * 0.985, 0, 255);
      out[2] = clamp(brightness * (0.95 - warm), 0, 255);
    };
  }

  // Lime plaster: broad blotches and faint streaks down the wall.
  const plaster =
    ({ courseDepth = 20, trowelled = false } = {}) =>
    (u, v, o) => {
      // trowelled by hand: the noise's grid lies slantwise on the tile, a different way for the coat and for its grit, so nothing
      // of it runs level or plumb as a weave does (whole-number turns, so the tile still meets itself)
      const n = trowelled ? tfbm(2 * u + v, 2 * v - u, 3, 5, 63) : tfbm(u, v, 5, 5, 63),
        streak = trowelled ? tfbm(3 * u - 2 * v, 2 * u + 3 * v, 7, 3, 64) : tfbm(u * 3, v * 0.4, 4, 3, 64);
      const brightness = clamp(170 + n * 60 + streak * 24 - courseDepth * sstep(0.9, 1.0, (v * 6) % 1), 0, 255);
      o[0] = brightness;
      o[1] = brightness * 0.99;
      o[2] = brightness * 0.97;
    };

  // Roof tiles in rows that break joint: each tile its own shade, its lower lip lit, a gap between neighbours.
  const roofTiles =
    ({ rows = 12, columns: cols = 10 } = {}) =>
    (u, v, out) => {
      const row = Math.floor(v * rows),
        tileU = (u * cols + (row % 2) * 0.5) % 1,
        tv = (v * rows) % 1;
      const shade = 0.72 + 0.28 * hash2(Math.floor(u * cols + (row % 2) * 0.5) % cols, row, 65);
      const lip = 0.66 + 0.34 * sstep(0.0, 0.5, tv),
        gap = 0.75 + 0.25 * sstep(0, 0.12, tileU) * sstep(1, 0.88, tileU);
      const brightness = (150 + tfbm(u, v, 8, 3, 66) * 70) * shade * lip * gap;
      out[0] = brightness;
      out[1] = brightness * 0.98;
      out[2] = brightness * 0.96;
    };

  // Bare rock as it weathers: mottled, grained with darker and paler minerals, cracked in lines that open, thin out and stop, pitted,
  // here and there a pale vein, ochre where iron has run, and rosettes of lichen on what is oldest. Seen both at metres to the tile and at
  // a hand's breadth (a surface's `fine`), so each scale has something of its own.
  const rock = () => {
    // a crack is where a slow noise passes its middle: `width` of it dark, and only where the other noise lets it be
    const crackAt = (field, width, open) => (1 - sstep(0, width * (0.35 + open), Math.abs(field - 0.5) * 2)) * sstep(0.36, 0.62, open);
    return (u, v, out) => {
      const broad = tfbm(u, v, 4, 6, 67),
        middling = tfbm(u, v, 13, 4, 1181),
        open = tfbm(u, v, 5, 2, 1182),
        crystal = tnoise(u * 173, v * 173, 173, 1183),
        speck = tfbm(u, v, 61, 2, 1184),
        crack = crackAt(tfbm(u, v, 6, 4, 68), 0.11, open),
        split = 0.6 * crackAt(tfbm(u, v, 19, 3, 1185), 0.09, tfbm(u, v, 7, 2, 1186)),
        pit = sstep(0.36, 0.2, speck) * sstep(0.4, 0.62, middling),
        vein = crackAt(tfbm(u, v, 3, 5, 1187), 0.035, tfbm(u, v, 4, 2, 1188)) * 0.5,
        iron = sstep(0.56, 0.78, tfbm(u, v, 3, 4, 1189)) * 0.5 + 0.5 * crack * sstep(0.45, 0.65, open),
        lichen = rosettes(u, v);
      const stone =
        (124 + 72 * broad + 42 * middling + 18 * (crystal - 0.5) + 34 * (speck - 0.5) + 46 * vein) *
        (1 - 0.46 * crack - 0.26 * split - 0.24 * pit);
      const brightness = clamp(stone * (1 - 0.1 * iron) + 26 * lichen * (0.6 + 0.8 * crystal), 0, 255);
      out[0] = clamp(brightness * (1 + 0.07 * iron - 0.015 * lichen), 0, 255);
      out[1] = brightness * (1 - 0.01 * iron);
      out[2] = brightness * (0.98 - 0.13 * iron - 0.05 * lichen);
    };
  };
  // Rosettes of lichen, a few to a tile and of many sizes, ragged at the rim and worn out at the middle.
  const LICHEN_CELLS = 15; // squares a side of the tile, each with one rosette or none
  const rosettes = (u, v) => {
    const cellU = Math.floor(u * LICHEN_CELLS),
      cellV = Math.floor(v * LICHEN_CELLS);
    let most = 0;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const cu = (cellU + i + LICHEN_CELLS) % LICHEN_CELLS,
          cv = (cellV + j + LICHEN_CELLS) % LICHEN_CELLS;
        if (hash2(cu, cv, 1190) > 0.24) continue;
        const du = u * LICHEN_CELLS - (cellU + i + 0.2 + 0.6 * hash2(cu, cv, 1191)),
          dv = v * LICHEN_CELLS - (cellV + j + 0.2 + 0.6 * hash2(cu, cv, 1192)),
          radius = 0.08 + 0.34 * hash2(cu, cv, 1193) ** 3,
          d = Math.hypot(du, dv) / (radius * (0.7 + 0.6 * tnoise(u * 60, v * 60, 60, 1194)));
        most = Math.max(most, (1 - sstep(0.75, 1.05, d)) * (0.55 + 0.45 * sstep(0.1, 0.7, d)));
      }
    return most;
  };

  // Columnar basalt rock: R broad stone mottled with fissures and pits, G fine grain and grit relief, B vertical run-off noise.
  const basalt = () => (u, v, o) => {
    const broad = tfbm(u, v, 5, 3, 862);
    const grains = tfbm(u, v, 27, 4, 863);
    const grit = tnoise(u * 117, v * 117, 117, 867);
    const seam = Math.abs(tnoise(u * 9 + 0.9 * broad, v * 9 + 1.3 * grains, 9, 864) - 0.49);
    const split = sstep(0.021, 0.002, seam) * sstep(0.29, 0.58, broad);
    const pit = sstep(0.31, 0.14, grains) * sstep(0.55, 0.76, grit);
    o[0] = 255 * (0.31 + 0.42 * broad + 0.27 * grains) * (1 - 0.67 * split - 0.42 * pit);
    o[1] = 255 * clamp(0.21 + 0.45 * grains + 0.21 * grit - 0.47 * split - 0.28 * pit, 0, 1);
    o[2] = 255 * tfbm(u, v, 11, 4, 869);
  };

  // Planks side by side: grain along each, a dark edge between them, each plank its own tone.
  const planks =
    ({ count = 8 } = {}) =>
    (u, v, o) => {
      const plank = Math.floor(u * count),
        g = tfbm(u * 0.6 + plank * 0.13, v, 4, 5, 69),
        edge = sstep(0, 0.06, (u * count) % 1);
      const brightness = (130 + g * 90) * (0.82 + 0.18 * hash2(plank, 0, 70)) * (0.6 + 0.4 * edge);
      o[0] = brightness * 1.05;
      o[1] = brightness * 0.95;
      o[2] = brightness * 0.8;
    };

  // Leaf clusters, as one grey value: bright clumps, dark gaps.
  // Canopy foliage mask: coarse clumping in R (and B), 3x fine spray detail packed in G so triplanar foliage reads
  // both scales in three texture fetches instead of six.
  const foliage = () => {
    const sample = (u, v) => {
      const coarseNoise = tfbm(u, v, 10, 3, 71),
        mediumNoise = tnoise(u * 34, v * 34, 34, 72),
        fineNoise = tnoise(u * 90, v * 90, 90, 73);
      return clamp(sstep(0.34, 0.62, coarseNoise) * 0.62 + mediumNoise * 0.3 + fineNoise * 0.16, 0, 1) * 255;
    };
    return (u, v, o) => {
      const n = sample(u, v);
      o[0] = n;
      o[1] = sample((u * 3) % 1, (v * 3) % 1);
      o[2] = n;
    };
  };

  // The grain of open ground. alpha(u, v), 0 to 1, when given, is packed into the fourth channel: a shader short of texture
  // units can carry a second field there.
  function groundGrain({ alpha = null } = {}) {
    const relief = crumbs();
    return (u, v, o) => {
      const n = tfbm(u, v, 6, 6, 3),
        g = relief[texelOf(v, CRUMB_SHEET) * CRUMB_SHEET + texelOf(u, CRUMB_SHEET)];
      const brightness = clamp(168 + n * 72 + g * 30, 0, 255);
      o[0] = brightness;
      o[1] = brightness * 0.99;
      o[2] = brightness * 0.96;
      if (alpha) o[3] = 255 * alpha(u, v);
    };
  }

  // One tile of a road's ground detail: R fine soil, G pale pebbles, B the dark lines of dried cracks.
  const roadGrit = () => (u, v, o) => {
    const crack = Math.abs(tfbm(u, v, 3, 3, 71) - 0.5);
    o[0] = 255 * tfbm(u, v, 16, 4, 61);
    o[1] = (255 * Math.max(0, tnoise(u * 48, v * 48, 48, 67) - 0.72)) / 0.28;
    o[2] = 255 * Math.max(0, 1 - crack / 0.03);
  };

  // Sun-dried brick in mud mortar: courses that break joint, each brick its own tone, flecked with straw and worn at its edges.
  function brick({ seed = 733, courses: COURSES = 13, perCourse: BRICKS = 4 } = {}) {
    const random = mulberry32(seed),
      tone = Array.from({ length: COURSES * BRICKS * 2 }, () => 0.84 + random() * 0.3),
      shift = Array.from({ length: COURSES }, () => random() * 0.18);
    return (u, v, out) => {
      const row = Math.min(COURSES - 1, Math.floor(v * COURSES)),
        bv = v * COURSES - row,
        x = u * BRICKS + (row % 2) * 0.5 + shift[row],
        col = Math.floor(x),
        bu = x - col,
        k = row * BRICKS * 2 + (((col % (BRICKS * 2)) + BRICKS * 2) % (BRICKS * 2)),
        worn = tfbm(u, v, 16, 3, 741), // edges eaten back by wind and rain
        edge = Math.min(Math.min(bu, 1 - bu) * 0.36, Math.min(bv, 1 - bv) * 0.12) / 0.12 + (worn - 0.5) * 0.5,
        joint = sstep(0.06, 0.2, edge),
        grain = tfbm(u, v, 24, 4, 742),
        straw = sstep(0.8, 0.86, tfbm(u * 3, v * 0.6, 48, 2, 743));
      const brightness = clamp((128 + grain * 70) * (0.74 + 0.26 * joint) * (joint > 0.5 ? tone[k] : 0.92) * (1 + straw * 0.12), 0, 255);
      out[0] = brightness * 1.02;
      out[1] = brightness * 0.97;
      out[2] = brightness * 0.9;
    };
  }

  // Old ice: R how near the nearest crack is, in a net of straight cracks at two sizes, the finer only in places (255 on a
  // crack, 0 at `reach` of the sheet away); G the milky cloud in it; B the grain of its frost; A a broad field for where
  // cracks show and stains run.
  const crackedIce =
    ({ reach = 0.05 } = {}) =>
    (u, v, o) => {
      const w = tfbm(u, v, 3, 3, 871) - 0.5,
        broad = cellEdge(hash2, u + w * 0.04, v - w * 0.03, 4, 872),
        fine = cellEdge(hash2, u - w * 0.03, v + w * 0.04, 9, 873) + reach * sstep(0.62, 0.48, tfbm(u, v, 3, 2, 874));
      o[0] = 255 * (1 - clamp(Math.min(broad, fine) / reach, 0, 1));
      o[1] = 255 * clamp(tfbm(u, v, 4, 4, 875) * 1.3 - 0.15, 0, 1);
      o[2] = 255 * tfbm(u, v, 24, 3, 876);
      o[3] = 255 * tfbm(u, v, 3, 3, 877);
    };

  // The grain of sawn timber, for a surface that lays it along each plank by itself (rendering/materials/timber-surface.js), so no seam is
  // in it: u across the plank and v along it. R fine streaks, G broad wear, B checks (the splits of dry wood), A an even noise.
  const timberGrain =
    ({ seed = 951 } = {}) =>
    (u, v, out) => {
      const sway = 0.035 * Math.sin(v * 6.2832 + 4 * tfbm(u, v, 2, 2, seed)), // the grain wanders a little as it goes
        across = u + sway,
        streaks = tnoise(across * 22, v * 2, 22, seed + 1, 2) * 0.4 + tnoise(across * 58, v * 4, 58, seed + 2, 4) * 0.36,
        pores = tnoise(across * 124, v * 14, 124, seed + 3, 14) * 0.24,
        split = Math.abs(tnoise(across * 9, v * 2, 9, seed + 4, 2) - 0.5),
        open = sstep(0.62, 0.8, tnoise(u * 7, v * 5, 7, seed + 5, 5));
      out[0] = 255 * clamp(0.5 + (streaks + pores - 0.5) * 1.5, 0, 1);
      out[1] = 255 * clamp(0.5 + (tnoise(u * 4, v * 3, 4, seed + 6, 3) * 0.6 + tfbm(u, v, 8, 3, seed + 7) * 0.4 - 0.5) * 1.5, 0, 1);
      out[2] = 255 * (1 - sstep(0.012, 0.035, split)) * open;
      out[3] = 255 * tfbm(u, v, 5, 4, seed + 8);
    };

  return {
    ashlar,
    rubble,
    coursedRubble,
    plaster,
    roofTiles,
    rock,
    basalt,
    planks,
    foliage,
    groundGrain,
    roadGrit,
    brick,
    crackedIce,
    timberGrain,
  };
}

/**
 * A fill's pixels, four bytes each, row by row from the fill's highest v down to its lowest. size: texels a side; make(): returns the fill(u, v, out, w); depth: for a block, its layers one after another, each
 * filled from its height w in the block. A fill that leaves the fourth channel alone gets 255 there.
 */
export function fillPixels({ size, depth = 1, make }) {
  const fn = make(),
    layer = size * size * 4,
    data = new Uint8ClampedArray(layer * depth),
    out = [0, 0, 0, 255];
  for (let z = 0; z < depth; z++)
    for (let y = 0; y < size; y++) {
      let k = z * layer + (size - 1 - y) * size * 4;
      for (let x = 0; x < size; x++, k += 4) {
        out[3] = 255;
        fn((x + 0.5) / size, (y + 0.5) / size, out, (z + 0.5) / depth);
        data[k] = out[0];
        data[k + 1] = out[1];
        data[k + 2] = out[2];
        data[k + 3] = out[3];
      }
    }
  return data;
}
