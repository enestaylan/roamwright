/**
 * Low outcrops of bedded rock: beds of uneven height parted by joints into blocks, a soft bed worn back under a hard one, and what
 * broke off them lying on their ledges and about their feet. Pure geometry builders, worker-safe.
 *
 * ```js
 * import { beddedOutcrop } from 'roamwright/geometry/land/bedded-outcrop.js';
 *
 * const near = beddedOutcrop(11),
 *   far = beddedOutcrop(11, true); // the same one, coarser
 * ```
 *
 * @level matter
 * @need a low outcrop of bedded rock
 * @module
 */

import * as THREE from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { GB } from '../builder/builder.js';
import { bodyReach, boxBody, cutBody, faceArea } from '../meshes/convex-cut.js';
import { bodyTriangles } from '../stones/stone-body.js';
import { chipEdges, cutAlong } from '../stones/stone-edges.js';
import { enterStone } from '../stones/stone-family.js';
import { FAMILY_SEED } from '../stones/stones.js';
import { SCREE_STONE_FORMS, wornStone } from './worn-stone.js';

/** Default seeds for the three distinct outcrop outline variations. */
export const OUTCROP_SEEDS = Object.freeze([11, 23, 37]);

/**
 * Default bedding, column density, dip and scree settings for {@link beddedOutcrop}.
 * Heights and offsets are in metres.
 */
export const OUTCROP_SHAPE = Object.freeze({
  /** Fractional height where each rock bed ends, bottom to top. */
  bedTops: Object.freeze([0.2, 0.46, 0.64, 0.86]),
  /** Brightness shade factor for each bed, bottom to top. */
  bedShades: Object.freeze([0.88, 0.98, 0.93, 1]),
  /** Radial setback per successive bed in local metres. */
  setBack: 0.09,
  /** Base depth below ground in local metres. */
  foot: -0.18,
  /** Crest height of the top bed in local metres. */
  high: 0.34,
  /** Bed dip slope along the outcrop's length. */
  dip: 0.16,
  /** Number of fallen scree stones placed around the outcrop foot. */
  scree: 6,
  /** How often a softer bed has worn back under the one over it, which then overhangs it, 0 to 1. */
  undercut: 0.6,
  /** Number of broken stones looked for a place for on the ledges, in the near rock. */
  rubble: 18,
});

const _m4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();

const OUTCROPS_APART = 101; // seeds between the outcrops of a family

// How many blocks a bed is parted into round the rock, the lowest bed first: joints run in from its face, and no two beds share one.
const BLOCKS = Object.freeze([
  [6, 8],
  [5, 7],
  [4, 6],
  [3, 5],
]);
const OUTLINE_CUTS = 9; // how many sides the plan of an outcrop is cut to
const END_FALLEN = 0.6; // how often one end of the upper beds has fallen away
const BED_THICKNESS = Object.freeze([0.4, 1.9]); // how thin and how thick a bed comes out beside what the shape names
const BED_BACK = Object.freeze([0.1, 1.5]); // how far back a bed lies, beside what the shape says
const THIN_BEDS = 0.36; // how often a bed is parted into thinner ones
const CHIPS_LOST = Object.freeze({ near: 5, far: 0 }); // pieces struck from the edges of a block
const CHIP_PALE = 1.14; // where one was struck, beside the bed's own face
const BED_ROOT = 0.45; // how far a bed's blocks reach into the bed under them, a share of its height
const BLOCK_DROP = 0.22; // how much lower than its bed a block's top may lie, a share of the bed's height
const LID_DROP = 0.6; // and the topmost bed's, which the weather has broken down unevenly: from the air it would be one flat lid
const LID_BREAKS = Object.freeze({ count: 4, tilt: [0.5, 2.6], deep: [0.06, 0.42] }); // the breaks across the top of each of its blocks: how steep they lie, and how far they take it down, a share of the bed's height
const BLOCK_BACK = Object.freeze([0.05, 0.2, 0.42]); // how far a block stands back from the bed's face: most, some, and one that has fallen out
const FAR_BREAK = 0.5; // how large a break has to be, 0 to 1, to be cut in the far rock too
const UNDERCUT = Object.freeze({ back: [0.14, 0.28], over: [0.95, 1.03], thick: 0.07, root: 0.1 }); // how far a soft bed is worn back; how far the one over it reaches, beside the one under it; the least height that shows it, in local metres; and how far the one over it reaches down into it, a share of its height
const RUBBLE = Object.freeze({ size: [0.035, 0.12], from: 0.35, sunk: 0.08, level: 0.35, under: 0.05 }); // a ledge's stones: their sizes; how far out they are looked for from; how deep they lie; how level the rock is about them; and how much higher the rock behind is
const LEANS = Object.freeze([-0.12, 0.2]); // how far a block's face leans out, and in, as it rises

// Where a bed parts along a line from -1 to 1 into `count` blocks: no two of one width.
function partings(random, count) {
  const at = [-1];
  for (let i = 1; i < count; i++) at.push(-1 + (2 * (i + (random() - 0.5) * 0.62)) / count);
  return [...at, 1];
}

/**
 * Build a low outcrop: beds of uneven height, each parted by joints into blocks that stand a little forward or back of one another,
 * the upper ones set back and some of them gone from its ends, chipped at the corners, dust on what lies level, and the stones that
 * fell from it about its foot. Vertex colours sit under white for a tint to each copy. Two more like it are of its family
 * ({@link geometry/stones/stone-family!stoneFamily | stoneFamily}).
 *
 * @param {number} seed - Which outcrop.
 * @param {boolean} [far=false] - The coarser one of the same outline and height, for far off.
 * @param {object} [options]
 * @param {import('three').BufferGeometry[]} [options.screeStones] - Fallen stones, near.
 * @param {import('three').BufferGeometry[]} [options.farScreeStones] - Fallen stones, far.
 * @param {typeof GB} [options.Builder] - Geometry builder constructor (defaults to `GB`).
 * @param {Partial<typeof OUTCROP_SHAPE>} [options.shape] - Overrides to {@link OUTCROP_SHAPE}.
 * @returns {import('three').BufferGeometry}
 */
export function beddedOutcrop(seed, far = false, options = {}) {
  const outcropOf = i => outcropGeometry(seed + i * OUTCROPS_APART, far, options);
  return enterStone(outcropOf(0), 'outcrop', () => [outcropOf(1), outcropOf(2)]);
}

function outcropGeometry(seed, far, options) {
  const { Builder = GB, screeStones, farScreeStones } = options,
    shape = options.shape ? { ...OUTCROP_SHAPE, ...options.shape } : OUTCROP_SHAPE,
    random = mulberry32(seed * FAMILY_SEED + 3),
    builder = new Builder(),
    outline = outcropOutline(random);
  const ledges = shape.rubble && !far ? [] : null; // the faces that lie level, as rings of corners
  for (const bed of unevenBeds(seed, shape)) outcropBed({ builder, seed, bed, far, shape, outline, ledges });
  const stones = far
    ? (farScreeStones ?? SCREE_STONE_FORMS.map((form, i) => wornStone(0, 9 + 4 * i, form)))
    : (screeStones ?? SCREE_STONE_FORMS.map((form, i) => wornStone(1, 9 + 4 * i, form)));
  for (let n = 0; n < shape.scree; n++) {
    const a = (n / shape.scree) * TAU + random() * 0.8,
      out = 1.02 + 0.34 * random() ** 2,
      size = 0.05 + 0.13 * random() ** 2.2,
      [x, z] = outline.edge(a);
    _quat.setFromEuler(_euler.set((random() - 0.5) * 0.7, random() * TAU, (random() - 0.5) * 0.7, 'XYZ'));
    builder.add(
      stones[n % stones.length],
      [0.9, 0.88, 0.85],
      _m4.compose(_pos.set(x * out, size * 0.12, z * out), _quat, _scale.setScalar(size)),
    );
  }
  if (ledges) layRubble({ builder, seed, stones: farScreeStones ?? stones, ledges, outline, count: shape.rubble });
  return builder.build(true);
}

// How high the rock's level faces stand at (x, z), or -Infinity where none is.
function ledgeHeight(ledges, x, z) {
  let height = -Infinity;
  for (const ring of ledges) {
    let turn = 0,
      within = true;
    for (let i = 0; i < ring.length && within; i++) {
      const [ax, , az] = ring[i],
        [bx, , bz] = ring[(i + 1) % ring.length],
        side = (bx - ax) * (z - az) - (bz - az) * (x - ax);
      if (side * turn < 0) within = false;
      else if (side) turn = Math.sign(side);
    }
    if (!within) continue;
    const n = unit(faceArea(ring)),
      [px, py, pz] = ring[0];
    height = Math.max(height, py - (n[0] * (x - px) + n[2] * (z - pz)) / n[1]);
  }
  return height;
}

// What broke from the upper beds lies on the ledges under them, the smaller the more: a stone lies only where the rock is level about
// it and higher behind it. Its numbers are a stream of its own, so the rock is the same with it and without.
function layRubble({ builder, seed, stones, ledges, outline, count }) {
  const random = mulberry32(seed * FAMILY_SEED + 59);
  for (let n = 0; n < count; n++) {
    const a = random() * TAU,
      out = lerp(RUBBLE.from, 0.97, Math.sqrt(random())),
      size = lerp(...RUBBLE.size, random() ** 2.4),
      turn = random() * TAU,
      [x, z] = outline.edge(a).map(p => p * out),
      y = ledgeHeight(ledges, x, z),
      level = [1, -1].every(s => Math.abs(ledgeHeight(ledges, x + (s * size * x) / 2, z + (s * size * z) / 2) - y) < RUBBLE.level * size);
    if (!level || ledgeHeight(ledges, x * 0.72, z * 0.72) < y + RUBBLE.under) continue;
    _quat.setFromEuler(_euler.set(0, turn, 0, 'XYZ'));
    builder.add(
      stones[n % stones.length],
      [0.95, 0.93, 0.9],
      _m4.compose(_pos.set(x, y + size * RUBBLE.sunk, z), _quat, _scale.setScalar(size)),
    );
  }
}

// The beds of one outcrop, bottom to top: no two rocks were laid down alike, so each takes the shape's beds thicker or thinner, some
// parted into thin ones, its foot and its crest where the shape puts them. `level` counts the shape's own beds.
function unevenBeds(seed, { bedTops, foot, high, setBack, undercut }) {
  const random = mulberry32(seed * FAMILY_SEED + 17),
    thick = bedTops.map((top, i) => (top - (i ? bedTops[i - 1] : 0)) * lerp(...BED_THICKNESS, random())),
    whole = bedTops[bedTops.length - 1] / thick.reduce((sum, one) => sum + one, 0),
    beds = [];
  let at = 0,
    under = foot;
  thick.forEach((share, level) => {
    const parts = level && random() < THIN_BEDS ? partings(random, 2 + Math.round(random())) : [-1, 1];
    for (let i = 1; i < parts.length; i++) {
      const low = lerp(foot, high, at + (share * whole * (parts[i - 1] + 1)) / 2),
        top = lerp(foot, high, at + (share * whole * (parts[i] + 1)) / 2);
      beds.push({ index: beds.length, level: level + (parts[i - 1] + 1) / 2, low, top, under });
      under = low;
    }
    at += share * whole;
  });
  for (const bed of beds) {
    bed.random = mulberry32(seed * FAMILY_SEED + 31 * (bed.index + 1));
    bed.inward = 1 - setBack * bed.level * lerp(...BED_BACK, bed.random()); // some beds stand out over the one under them
  }
  const lid = beds[beds.length - 1];
  lid.drop = LID_DROP;
  lid.worn = mulberry32(seed * FAMILY_SEED + 71);
  if (undercut) wearSoftBed(beds, mulberry32(seed * FAMILY_SEED + 53), undercut);
  return beds;
}

// One bed in the middle of the rock is softer and has worn back; the hard one over it still reaches about as far as the one under it.
function wearSoftBed(beds, random, often) {
  const thick = beds.filter(({ index, low, top }) => index && index < beds.length - 1 && top - low > UNDERCUT.thick),
    happens = random() < often,
    soft = thick[Math.floor(random() * thick.length)];
  if (!happens || !soft) return;
  const under = beds[soft.index - 1],
    over = beds[soft.index + 1];
  soft.drop = 0; // whole under the one it carries, or light would come between them
  over.root = UNDERCUT.root;
  soft.inward = Math.min(soft.inward, under.inward) * (1 - lerp(...UNDERCUT.back, random()));
  over.inward = Math.max(over.inward, under.inward * lerp(...UNDERCUT.over, random()));
}

// The outline of an outcrop on the ground: sides cut at uneven distances round an ellipse longer than it is deep.
function outcropOutline(random) {
  const long = 1.2 + 0.25 * random(),
    sides = Array.from({ length: OUTLINE_CUTS }, (_, i) => {
      const a = ((i + 0.7 * random()) / OUTLINE_CUTS) * TAU,
        reach = 0.5 * lerp(0.74, 1.02, random());
      return { x: Math.cos(a), z: Math.sin(a), off: Math.hypot(Math.cos(a) * long, Math.sin(a)) * reach };
    });
  return {
    long,
    sides,
    lean: (random() - 0.5) * 0.12, // how much more or less than the shape's its beds dip, all alike or they would gape
    fallenEnd: random() < END_FALLEN ? Math.round(random()) : -1, // the end the upper beds have lost, first or last
    edge(a) {
      const x = Math.cos(a),
        z = Math.sin(a);
      let r = 1;
      for (const side of sides) {
        const towards = x * side.x + z * side.z;
        if (towards > 0.05) r = Math.min(r, side.off / towards);
      }
      return [x * r, z * r];
    },
  };
}

// Where a bed parts round the rock into `count` blocks, in turns: none of one width with the next.
function jointsRound(random, count) {
  const widths = Array.from({ length: count }, () => 0.45 + random()),
    whole = widths.reduce((sum, one) => sum + one, 0),
    from = random();
  let at = from;
  return widths.map(width => [at, (at += width / whole)]);
}

// One bed of an outcrop: its blocks, each a wedge between two joints cut by the outline and a few breaks, then laid with the beds' dip.
// Wedges meet at the middle of the rock, so that no light comes through it, and each stands forward or back by itself. The far rock
// has the same blocks with fewer pieces struck from them.
function outcropBed({ builder, seed, bed, far, shape, outline, ledges }) {
  const { index, level, low, top, under, inward, root: rooted = BED_ROOT, drop = BLOCK_DROP } = bed,
    order = Math.floor(level),
    { random } = bed,
    { bedShades, foot, dip } = shape,
    thin = Math.min(1, (top - low) / 0.12), // a thin bed breaks into many small blocks
    count = Math.round(lerp(...BLOCKS[Math.min(order, BLOCKS.length - 1)], random())) + Math.round(2 * (1 - thin)),
    root = index ? low - rooted * (low - under) : foot, // no light between two beds
    wide = outline.long * 2;
  for (const [from, to] of jointsRound(random, count)) {
    const lots = Array.from({ length: 9 }, random),
      middle = ((from + to) / 2) * TAU,
      // the lowest bed keeps its place: set back, it would leave the rock standing on nothing at its edge
      back = !index || lots[0] < 0.62 ? BLOCK_BACK[0] * lots[1] : lerp(BLOCK_BACK[0], BLOCK_BACK[lots[0] < 0.88 ? 1 : 2], lots[1]),
      lean = lerp(...LEANS, lots[2]),
      end = order > 1 && outline.fallenEnd >= 0 && Math.cos(middle) * (outline.fallenEnd ? 1 : -1) > 0.55;
    // an end that has fallen away took what lay on it
    const reach = inward * (1 - back) * (end ? 0.5 : 1);
    let body = boxBody(wide, root, top - drop * lots[3] ** 2 * (top - low), wide);
    body = cutBody(body, [Math.sin(from * TAU), 0, -Math.cos(from * TAU)], 0);
    body = cutBody(body, [-Math.sin(to * TAU), 0, Math.cos(to * TAU)], 0);
    for (const side of outline.sides) {
      const n = unit([side.x, lean, side.z]),
        off = (side.off * reach + lean * low) / Math.hypot(1, lean);
      if (bodyReach(body, n) > off) body = cutBody(body, n, off);
    }
    if (body.length < 4) continue;
    const across = Math.max(bodyReach(body, [Math.cos(middle), 0, Math.sin(middle)]), 0.05),
      a = middle + (lots[4] - 0.5) * 1.6,
      tilt = lerp(-0.15, 0.9, lots[5]),
      broken = unit([Math.cos(a), tilt, Math.sin(a)]);
    // a break across its face, as a corner or a slab came off it, and one across its top
    if (!far || lots[6] > FAR_BREAK)
      body = cutBody(body, broken, bodyReach(body, broken) - lots[6] ** 2 * Math.min(0.5 * (top - low), 0.3 * across));
    const slant = unit([(lots[7] - 0.5) * 0.35, 1, (lots[8] - 0.5) * 0.35]);
    if (!far) body = cutBody(body, slant, bodyReach(body, slant) - 0.12 * (top - low));
    if (bed.worn) body = wornLid(body, bed.worn, middle, top - low);
    if (body.length < 4) continue;
    const chipped = chipEdges(body, random, { count: far ? CHIPS_LOST.far : CHIPS_LOST.near, size: Math.min(top - low, across) * 1.6 });
    layBlock(builder, chipped, {
      index,
      shade: bedShades[order % bedShades.length] * lerp(0.84, 1.06, lots[1]),
      low,
      top,
      dip: dip + outline.lean,
      ledges,
    });
  }
}

// The top of a block nothing lies on: broken down on every side, or it would be a sawn beam.
function wornLid(block, random, middle, height) {
  let body = block;
  for (let i = 0; i < LID_BREAKS.count; i++) {
    const a = middle + ((i + 0.8 * random()) / LID_BREAKS.count) * TAU,
      n = unit([Math.cos(a), lerp(...LID_BREAKS.tilt, random()), Math.sin(a)]);
    body = cutBody(body, n, bodyReach(body, n) - height * lerp(...LID_BREAKS.deep, random() ** 1.5));
  }
  return body;
}

const LEDGE_LEVEL = 0.86; // the up of a face stones can lie on
// The triangles of one block, tilted with the beds: sides darker toward the bed under them, dust and wear on what lies level.
function layBlock(builder, { body, normals }, { index, shade, low, top, dip, ledges }) {
  const pale = new Set(),
    laid = body
      .filter(ring => index || !ring.every(p => p[1] < low + 1e-6)) // the lowest bed's underside lies in the ground
      .map(ring => {
        const tilted = ring.map(([x, y, z]) => [x, y + dip * x * clamp((y - low) / (top - low) + index, 0, 1), z]);
        const n = unit(faceArea(ring));
        if (cutAlong(n, normals)) pale.add(tilted);
        if (ledges && n[1] > LEDGE_LEVEL) ledges.push(tilted);
        return tilted;
      }),
    { position, normal, color } = bodyTriangles(laid, {
      wear: 0.5,
      shade: (ring, n, p) =>
        n[1] > 0.7 ? 1 : Math.min(1, shade * (pale.has(ring) ? CHIP_PALE : 1) * lerp(0.84, 1, sstep(low, top, p[1]))),
    });
  for (let i = 0; i < position.length; i += 3) {
    const level = sstep(0.55, 0.9, normal[i + 1]);
    builder.raw(
      ...position.subarray(i, i + 3),
      ...normal.subarray(i, i + 3),
      color[i],
      color[i] * lerp(0.99, 0.96, level),
      color[i] * lerp(0.98, 0.89, level),
    );
  }
}
