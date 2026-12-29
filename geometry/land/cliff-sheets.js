/**
 * Large-scale bedded cliff faces wrapped as continuous creased rock sheets:
 * 1) `createBeddedButte`: a ridge-line limestone butte with stepped beds, a high fissure shelf,
 *    an arched foot cave, a broken skyline with clefts and top knobs, runnels worn down its face
 *    by old rain, a stepped back slope, a concave talus apron, async `breathe()` chunking, and
 *    flanking outcrop stacks.
 * 2) `createEscarpmentCliff`: a tall stratified escarpment cliff with scree toe, dipping hard/soft
 *    beds, vertical buttresses and gullies, grassy ledges, a tapering upland plateau, an analytical
 *    floor profile for flyers, and a carved switchback cliff stair (`buildSwitchbackStair`).
 * Pure geometry builders; worker-safe.
 *
 * ```js
 * const { vnoise: noise } = createNoise(5);
 * const butte = createBeddedButte({ half: 40, ends: 12, height: 20, noise, hash: createHash(5) });
 * const rock = await butte.build({ x: 0, z: 0 }, groundAt, async () => {}); // the last lets the page draw between two stretches
 * ```
 *
 * @level part
 * @need a great cliff in beds of stone, with ledges to stand on and a stair up it
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { GB } from '../builder/builder.js';
import { defaultRockHash as defaultHash, rockSheet, sampleRockSheet } from '../shapes/creased-sheet.js';
import { defaultValueNoise } from '../builder/defaults.js';
import { C as defaultColor, TRS as defaultTransform, defaultUnitShapes } from '../builder/primitives.js';
import { buildOutcrop } from './rock-sheets.js';
import { jointed } from './strata-rocks.js';

const defaultRock = () => defaultUnitShapes().rock;

/** Default dimensions, bedding profile and limestone tones for {@link createBeddedButte}. */
export const BEDDED_BUTTE_DEFAULTS = Object.freeze({
  half: 105,
  ends: 34,
  height: 44,
  bury: 2,
  crestX: 57,
  backX: 62,
  slope: 36,
  bedTops: Object.freeze([0.2, 0.34, 0.6, 0.8, 1]),
  shelfBed: 2,
  fissure: Object.freeze({ half: 4.4, depth: 13 }),
  cave: Object.freeze({ z: 20, half: 3, height: 4.4, depth: 9 }),
  bedTones: Object.freeze([0xc6baa2, 0xd8cdb6, 0xbdb098, 0xded4bf, 0xcdc1a9]),
  dust: 0xcdbb9d,
  crest: 0.16,
  jags: 0.07,
  cleft: 0.17,
  knobs: 0.08,
  bays: 14,
  streaks: 0.16,
  runnels: 0,
  nests: 0.4,
  faceShade: 0.9,
  keep: Object.freeze([35, 50]),
  endSteps: 3,
  apron: Object.freeze({ up: 0.14, out: 0.42 }),
  stacks: Object.freeze([
    Object.freeze([-8, 22, 7, 0.55, 3]),
    Object.freeze([-20, 34, 5, 0.32, 5]),
    Object.freeze([10, 26, 8, 0.46, 7]),
    Object.freeze([24, 40, 4.5, 0.27, 11]),
  ]),
  faceRows: Object.freeze([
    [0, 0],
    [0.05, 0],
    [0.09, 0],
    [0.12, 0],
    [0.145, 0],
    [0.17, 0],
    [0.2, 0],
    [0.2, 1],
    [0.27, 1],
    [0.34, 1],
    [0.34, 2],
    [0.47, 2],
    [0.6, 2],
    [0.6, 3],
    [0.7, 3],
    [0.8, 3],
    [0.8, 4],
    [0.9, 4],
    [1, 4],
  ]),
  topRows: 7,
  backRows: 8,
  rowsPerBand: 9,
  cellsPerBand: 30,
});

/**
 * Create a bedded ridge-line cliff butte handle whose local origin sits at the foot of the west
 * cliff face (+X into the rock, +Z along the face). Provides analytical face/ledge queries and an
 * async `build(origin, ground, breathe)` method that shapes the rock sheet in frame-friendly bands.
 *
 * @param {Partial<typeof BEDDED_BUTTE_DEFAULTS> & {
 *   noise?: (x: number, z: number, salt: number) => number,
 *   hash?: (x: number, y: number, salt: number) => number,
 *   rock?: import('three').BufferGeometry,
 *   color?: Function,
 *   transform?: Function,
 *   Builder?: typeof GB,
 * }} [options]
 * @returns {{
 *   faceX: (z: number, bed: number) => number,
 *   heightAt: (z: number) => number,
 *   stand: (worldGround: (x: number, z: number) => number, origin: { x: number, z: number }) => { foot: number, top: number, shelf: number, ledge: (z: number, bed: number) => [number, number, number] },
 *   build: (origin: { x: number, z: number }, ground: (x: number, z: number) => number, breathe?: () => Promise<void>) => Promise<GB>,
 * }}
 */
export function createBeddedButte(options = {}) {
  const cfg = { ...BEDDED_BUTTE_DEFAULTS, ...options };
  const vnoise = options.noise ?? defaultValueNoise();
  const hash2 = options.hash ?? defaultHash();
  const rock = options.rock ?? defaultRock();
  const color = options.color ?? defaultColor;
  const transform = options.transform ?? defaultTransform;
  const Builder = options.Builder ?? GB;
  const {
    half: HALF,
    ends: ENDS,
    height: HEIGHT,
    bury: BURY,
    crestX: CREST_X,
    backX: BACK_X,
    slope: SLOPE,
    bedTops: BED_TOPS,
    shelfBed: SHELF_BED,
    fissure: FISSURE,
    cave: CAVE,
    bedTones: BED_TONES,
    dust: DUST,
    crest: CREST,
    jags: JAGS,
    cleft: CLEFT,
    knobs: KNOBS,
    bays: BAYS,
    streaks: STREAKS,
    runnels: RUNNELS,
    nests: NESTS,
    faceShade: FACE_SHADE,
    keep: KEEP,
    endSteps: END_STEPS,
    apron: APRON,
    stacks: STACKS,
    faceRows: FACE_ROWS,
    topRows: TOP_ROWS,
    backRows: BACK_ROWS,
    rowsPerBand: ROWS_A_BAND,
    cellsPerBand: CELLS_A_BAND,
  } = cfg;

  const rise = z => jointed(sstep(HALF, HALF - ENDS, Math.abs(z)), 4);
  const plan = z => {
    const round = Math.max(0, 1 - (z / HALF) ** 2) ** 0.25;
    return lerp(round, jointed(round, END_STEPS), sstep(KEEP[0], KEEP[1], Math.abs(z)));
  };
  const broken = z => sstep(2.5, 6, Math.abs(z));
  const skyline = z => sstep(9, 22, Math.abs(z));
  const heightAt = z =>
    HEIGHT *
    rise(z) *
    (1 + (CREST * (jointed(vnoise(z * 0.035, 7.7, 919), 3) - 0.4) + JAGS * (jointed(vnoise(z * 0.16, 4.4, 923), 2) - 0.5)) * skyline(z));
  const cleftAt = z => HEIGHT * CLEFT * rise(z) * sstep(0.64, 0.76, vnoise(z * 0.08, 2.9, 924)) * skyline(z);
  const caveDepth = (z, y) => {
    const dz = Math.abs(z - CAVE.z);
    const arch = CAVE.height * Math.sqrt(Math.max(0, 1 - (dz / (CAVE.half + 0.9)) ** 2));
    return CAVE.depth * sstep(CAVE.half + 0.9, CAVE.half, dz) * sstep(arch + 0.5, arch - 0.6, y);
  };
  // the runnels old rain has worn down the face: channels a few metres wide at uneven spacing, straight down through every bed,
  // `RUNNELS` metres deep at their middles (none when 0)
  const runnel = z => (RUNNELS ? sstep(0.5, 0.82, vnoise(z * 0.21, 3.7, 929)) : 0);
  const faceX = (z, bed) => {
    const bays = BAYS * (vnoise(z * 0.017, 5.5, 926) - 0.5) * sstep(KEEP[0] - 5, KEEP[1], Math.abs(z));
    const buttress = 5.5 * (jointed(vnoise(z * 0.05, 3.1, 911), 4) - 0.35) * broken(z);
    const chipped =
      (1.6 * (jointed(vnoise(z * 0.17 + bed * 7.1, 1.7, 912), 3) - 0.3) + 1.1 * (jointed(vnoise(z * 0.21, bed * 3.3, 917), 2) - 0.5)) *
      broken(z);
    const cleft = bed >= SHELF_BED ? FISSURE.depth * sstep(FISSURE.half + 1.2, FISSURE.half, Math.abs(z)) : 0;
    return lerp(CREST_X, 0, plan(z)) + bed * 1.1 + bays + buttress + chipped + cleft + RUNNELS * runnel(z);
  };

  async function build(origin, ground, breathe = async () => {}) {
    const builder = new Builder();
    const columns = [];
    for (let z = -HALF; z <= HALF; z += Math.abs(z) < 8 || Math.abs(z - CAVE.z) < 6 ? 0.8 : 1.2) columns.push(z);
    const footY = z => ground(faceX(z, 0), z);
    const topY = z => footY(z) + heightAt(z);
    const knob = (x, z, t) => HEIGHT * KNOBS * rise(z) * jointed(vnoise(x * 0.07, z * 0.15, 925), 3) * Math.sin(Math.PI * t);
    const point = (z, row) => {
      const foot = footY(z);
      const top = topY(z);
      const cut = top - cleftAt(z);
      if (row < FACE_ROWS.length) {
        const [up, bed] = FACE_ROWS[row];
        const y = Math.min(cut, foot - BURY + (top - foot + BURY) * up);
        const inner = row > 0 && row < FACE_ROWS.length - 1 && FACE_ROWS[row - 1][1] === bed && FACE_ROWS[row + 1][1] === bed;
        const bulge = inner ? 1.1 * (jointed(vnoise(z * 0.3, y * 0.3, 914), 3) - 0.5) * broken(z) : 0;
        return [faceX(z, bed) + bulge + caveDepth(z, y - foot), y, z];
      }
      const brow = faceX(z, BED_TOPS.length - 1);
      const back = lerp(CREST_X + 2, BACK_X, plan(z));
      if (row < FACE_ROWS.length + TOP_ROWS) {
        const t = (row - FACE_ROWS.length + 1) / TOP_ROWS;
        const x = lerp(brow, Math.max(back, brow + 1), t);
        const floor = lerp(cut, top, sstep(0.15, 0.6, t));
        return [x, floor + 1.8 * (vnoise(x * 0.06, z * 0.06, 913) - 0.5) * Math.sin(Math.PI * Math.min(1, t * 1.2)) + knob(x, z, t), z];
      }
      const t = (row - FACE_ROWS.length - TOP_ROWS + 1) / BACK_ROWS;
      const reach = Math.max(back, brow + 1) + (SLOPE * plan(z) + 2) * t;
      const end = Math.max(back, brow + 1) + SLOPE * plan(z) + 2;
      const fall = 0.55 * t + 0.45 * jointed(t, 4);
      return [reach + 1.5 * (vnoise(z * 0.11, t * 5, 915) - 0.5), lerp(top, ground(end, z) - BURY, fall), z];
    };
    const dust = color(DUST);
    const tone = (z, r, p) => {
      if (r >= FACE_ROWS.length) return dust.map(v => v * (0.9 + 0.2 * vnoise(p[0] * 0.08, z * 0.08, 916)));
      const streak = 1 - STREAKS * sstep(0.45, 0.8, vnoise(z * 0.55, p[1] * 0.025, 918)) * (0.5 + 0.5 * vnoise(z * 0.06, 1.3, 921));
      const nest = 1 - NESTS * sstep(0.8, 0.86, vnoise(z * 0.42, p[1] * 0.5, 920)) * broken(z);
      const shade = FACE_SHADE * (0.88 + 0.22 * vnoise(z * 0.21, p[1] * 0.21, 916)) * streak * nest * (1 - 0.3 * runnel(z)); // wet stain down a runnel
      const dark = 1 - 0.9 * sstep(0.6, 4, caveDepth(z, p[1] - footY(z)));
      return color(BED_TONES[FACE_ROWS[r][1]]).map(v => v * shade * dark);
    };
    const rows = [];
    const tones = [];
    for (let r = 0; r < FACE_ROWS.length + TOP_ROWS + BACK_ROWS; r++) {
      const line = columns.map(z => point(z, r));
      rows.push(line.map(([x, y, z]) => [origin.x + x, y, origin.z + z]));
      tones.push(line.map((p, i) => tone(columns[i], r, p)));
      if (r % ROWS_A_BAND === ROWS_A_BAND - 1) await breathe();
    }
    const apron = [1, 0.4].map(f =>
      columns.map(z => {
        const k = sstep(KEEP[0], KEEP[1], Math.abs(z)) * rise(z) * (0.6 + 0.8 * vnoise(z * 0.045, 6.1, 927));
        const x = faceX(z, 0) - HEIGHT * APRON.out * k * f - 0.3;
        const lift = HEIGHT * APRON.up * k * (1 - f) ** 1.8;
        return [origin.x + x, ground(x, z) + lift - (f === 1 ? 0.3 : 0.05 + 0.5 * (1 - k)), origin.z + z];
      }),
    );
    const scree = apron.map((row, j) =>
      row.map((p, i) => {
        const stone = color(BED_TONES[i % 2 ? 0 : 2]);
        return stone.map((v, c) => lerp(v * 0.9, dust[c], j ? 0.55 : 0.85) * (0.9 + 0.2 * vnoise(p[0] * 0.1, p[2] * 0.1, 928)));
      }),
    );
    await breathe();
    const sheet = [...apron, ...rows];
    const shades = [...scree, ...tones];
    for (let from = 0; from < columns.length - 1; from += CELLS_A_BAND) {
      rockSheet(builder, sheet, shades, { dust, columns: [from, Math.min(from + CELLS_A_BAND, columns.length - 1)] });
      await breathe();
    }
    const outcropOpts = { noise: vnoise, hash: hash2, rock, color, transform };
    for (const end of [-1, 1])
      for (const [past, inward, half, tall, seed] of STACKS) {
        const z = end * (HALF + past);
        const x = CREST_X - inward;
        buildOutcrop(
          builder,
          (wx, wz) => ground(wx - origin.x, wz - origin.z),
          {
            x: origin.x + x,
            z: origin.z + z,
            rx: half,
            rz: half * 1.3,
            h: HEIGHT * tall,
            beds: 3,
            yaw: seed,
            seed: seed * end,
            taper: 0.15,
            tones: BED_TONES,
            dust: DUST,
            talus: 0.8,
          },
          outcropOpts,
        );
        await breathe();
      }
    return builder;
  }

  function stand(worldGround, O) {
    const ground = (x, z) => worldGround(O.x + x, O.z + z);
    const foot = ground(faceX(0, 0), 0);
    return {
      foot,
      top: foot + HEIGHT,
      shelf: foot - BURY + (HEIGHT + BURY) * BED_TOPS[SHELF_BED - 1],
      ledge(z, bed) {
        const base = ground(faceX(z, 0), z);
        return [faceX(z, bed + 1) - 0.25, base - BURY + (heightAt(z) + BURY) * BED_TOPS[bed], z];
      },
    };
  }

  return { faceX, heightAt, stand, build };
}

/** Default dimensions, bedding profile and grey limestone tones for {@link createEscarpmentCliff}. */
export const ESCARPMENT_CLIFF_DEFAULTS = Object.freeze({
  half: 340,
  toeZ: -184,
  footZ: -236,
  lean: 11,
  top: 150,
  back: 640,
  bedTops: Object.freeze([0.11, 0.2, 0.34, 0.45, 0.58, 0.7, 0.83, 1]),
  bedStep: 0.9,
  soft: 0.7,
  bedTones: Object.freeze([0x6f6b63, 0x7e796f, 0x625f58, 0x8a847a, 0x5c5a54, 0x78736a, 0x67645d, 0x827d73]),
  ledgeTone: 0x4f5442,
  screeTone: 0x6a6660,
  turfTone: 0x434a36,
  keepX: 40,
  keepFlatRange: Object.freeze([48, 75]),
  bedRows: Object.freeze([0, 0.18, 0.45, 0.75, 1]),
  screeRows: Object.freeze([0, 0.25, 0.5, 0.75]),
  topRows: Object.freeze([0.04, 0.12, 0.3, 0.48, 0.62, 0.76, 0.9, 1]),
  columnStep: 1.6,
});

/**
 * Create a tall bedded escarpment cliff handle facing south (+Z) along X with scree toe, dipping
 * hard/soft limestone beds, gullies, buttresses, grassy ledges, a tapering upland plateau, and a
 * carved switchback stair helper.
 *
 * @param {Partial<typeof ESCARPMENT_CLIFF_DEFAULTS> & {
 *   noise?: (x: number, z: number, salt: number) => number,
 *   hash?: (x: number, y: number, salt: number) => number,
 *   color?: Function,
 *   Builder?: typeof GB,
 * }} [options]
 * @returns {{
 *   browY: (x: number) => number,
 *   faceZ: (x: number, up: number, bed: number) => number,
 *   shoulder: (x: number, z: number) => number,
 *   floorHeight: (x: number, z: number, ground: number) => number,
 *   buildSheet: (origin: { x: number, z: number }, ground: (x: number, z: number) => number) => GB,
 *   buildStair: (ground: (x: number, z: number) => number, builder: GB, random: () => number, stair: { x0: number, x1: number, legs: number, steps: number, treadTone?: number, wallTone?: number }) => void,
 * }}
 */
export function createEscarpmentCliff(options = {}) {
  const cfg = { ...ESCARPMENT_CLIFF_DEFAULTS, ...options };
  const vnoise = options.noise ?? defaultValueNoise();
  const hash2 = options.hash ?? defaultHash();
  const color = options.color ?? defaultColor;
  const Builder = options.Builder ?? GB;
  const {
    half: HALF,
    toeZ: TOE_Z,
    footZ: FOOT_Z,
    lean: LEAN,
    top: TOP,
    back: BACK,
    bedTops: BED_TOPS,
    bedStep: BED_STEP,
    soft: SOFT,
    bedTones: BED_TONES,
    ledgeTone: LEDGE,
    screeTone: SCREE,
    turfTone: TURF,
    keepX: KEEP_X,
    keepFlatRange: KEEP_RANGE,
    bedRows: BED_ROWS,
    screeRows: SCREE_ROWS,
    topRows: TOP_ROWS,
    columnStep: COLUMN_STEP,
  } = cfg;

  const ROWS = [
    ...SCREE_ROWS.map(t => ['scree', t, 0, 0]),
    ...BED_TOPS.flatMap((top, b) => BED_ROWS.map((t, k) => ['face', t, b, k])),
    ...TOP_ROWS.map(t => ['top', t, BED_TOPS.length - 1, 0]),
  ];
  const hard = b => hash2(b, 3, 950) > 0.45;
  const nearKeep = x => sstep(KEEP_RANGE[0], KEEP_RANGE[1], Math.abs(x - KEEP_X));
  const browY = x => TOP + 7 * (jointed(vnoise(x * 0.018, 4.1, 951), 3) - 0.45) * nearKeep(x);
  const gully = x => sstep(0.74, 0.86, vnoise(x * 0.026, 6.7, 953));
  const buttress = x =>
    (12 * (jointed(vnoise(x * 0.019, 2.3, 952), 4) - 0.4) - 14 * gully(x)) * lerp(0.2, 1, nearKeep(x)) -
    150 * sstep(190, HALF, Math.abs(x)) ** 2;
  const chipped = (x, b) =>
    2.8 * (jointed(vnoise(x * 0.11 + b * 5.3, 1.9, 954), 2) - 0.5) + 1.2 * (jointed(vnoise(x * 0.37, b * 2.9, 955), 2) - 0.5);
  const boundary = (x, b) =>
    b < 0
      ? 0
      : b >= BED_TOPS.length - 1
        ? 1
        : BED_TOPS[b] + 0.018 * Math.sin(x * 0.0061 + 0.4) + 0.012 * (vnoise(x * 0.02, b * 1.3, 949) - 0.5);
  const faceZ = (x, up, b) => FOOT_Z - LEAN * up - b * BED_STEP + buttress(x) + chipped(x, b) - (hard(b) ? 0 : 1.6);
  const shoulder = (x, z) => sstep(HALF, 225, Math.abs(x)) * sstep(-835 + 45 * Math.sin(x / 97), -490, z);

  function floorHeight(x, z, ground) {
    if (Math.abs(x) >= HALF || z > TOE_Z + 4 || z < -900) return ground;
    const toe = TOE_Z + buttress(x) * 0.5 + 4;
    const foot = faceZ(x, 0, 0) + 4;
    const brow = faceZ(x, 1, BED_TOPS.length - 1) + 7;
    const rise = sstep(toe, foot, z);
    const shelf = lerp(ground, ground + 28, rise);
    const height = lerp(shelf, browY(x) + 4, sstep(foot + 10, brow + 4, z));
    return lerp(ground, height, shoulder(x, z));
  }

  function buildSheet(origin, ground) {
    const builder = new Builder();
    const footY = x => ground(x, FOOT_Z) + 14 + 4 * vnoise(x * 0.03, 8.8, 956) + 9 * gully(x);
    const at = (u, v) => {
      const x = (u - 0.5) * 2 * HALF;
      const [kind, t, band, k] = ROWS[Math.round(v * (ROWS.length - 1))];
      const bottomY = footY(x);
      const topY = browY(x);
      let pz, py;
      if (kind === 'scree') {
        pz = lerp(TOE_Z + 4 * (vnoise(x * 0.05, 1.1, 957) - 0.5) + buttress(x) * 0.5, faceZ(x, 0, 0) - SOFT, t);
        py = lerp(ground(x, TOE_Z) - 1.5, bottomY, t * t);
      } else if (kind === 'face') {
        const up = lerp(boundary(x, band - 1), boundary(x, band), t);
        const y = lerp(bottomY, topY, up);
        const inner = k > 0 && k < BED_ROWS.length - 1;
        const bulge = inner ? 1.4 * (jointed(vnoise(x * 0.23, y * 0.21, 958), 3) - 0.5) : 0;
        const foot = k === 0 ? -SOFT * (hard(band) ? 1 : 2) : 0;
        const brim = k === BED_ROWS.length - 1 && hard(band) ? 0.6 : 0;
        py = y;
        pz = faceZ(x, up, band) + bulge + foot + brim;
      } else {
        const brow = faceZ(x, 1, band);
        pz = brow - BACK * t * t - 1.2 * (t > 0 ? 1 : 0);
        py = topY + 3 * t + 2.2 * (vnoise(x * 0.04, t * 6, 960) - 0.5) * sstep(0, 0.2, t) * nearKeep(x);
      }
      const edge = shoulder(x, pz);
      if (edge < 1) py = lerp(ground(x, pz) - 1.5, py, edge);
      return [origin.x + x, py, origin.z + pz];
    };
    const tone = (u, v) => {
      const x = (u - 0.5) * 2 * HALF;
      const r = Math.min(ROWS.length - 2, Math.floor(v * (ROWS.length - 1)));
      const [kind, , b, k] = ROWS[r];
      const next = ROWS[r + 1];
      const shade = (0.84 + 0.3 * vnoise(x * 0.13, r * 0.7, 961)) * (1 - 0.3 * gully(x));
      let c;
      if (kind === 'scree') c = color(SCREE);
      else if (kind === 'top') c = color(TURF);
      else if (k === BED_ROWS.length - 1 && next[0] !== 'top') c = color(LEDGE);
      else {
        const streak = 1 - 0.24 * sstep(0.5, 0.8, vnoise(x * 0.35, 3.3, 962));
        c = dim(color(BED_TONES[b % BED_TONES.length]), (k === 0 ? 0.72 : 1) * (hard(b) ? 1.06 : 0.9) * streak);
      }
      return [c[0] * shade, c[1] * shade, c[2] * shade];
    };
    sampleRockSheet(builder, Math.round(HALF / COLUMN_STEP), ROWS.length - 1, at, tone);
    return builder;
  }

  function buildStair(ground, stone, rng, { x0, x1, legs, steps, treadTone = 0x5e5b55, wallTone = 0x67645d }) {
    const rise = (browY(KEEP_X) - ground(KEEP_X, FOOT_Z) - 14) / legs;
    for (let leg = 0; leg < legs; leg++)
      for (let k = 0; k < steps; k++) {
        const u = k / (steps - 1);
        const x = leg % 2 ? lerp(x1, x0, u) : lerp(x0, x1, u);
        const up = (leg + u) / legs;
        const y = ground(x, FOOT_Z) + 14 + rise * legs * up;
        const bed = BED_TOPS.findIndex(top => top >= up);
        const z = Math.max(faceZ(x, up, bed), faceZ(x, up, Math.max(0, bed - 1))) + 2.4;
        stone.box(x, y - 2, z, 1.2, 2.3, 3.4, color(treadTone, 0.06, rng));
        stone.box(x, y + 0.3, z + 1.55, 1.2, 0.9, 0.35, color(wallTone, 0.06, rng));
      }
  }

  return { browY, faceZ, shoulder, floorHeight, buildSheet, buildStair };
}
