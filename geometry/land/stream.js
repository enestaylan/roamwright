/**
 * Build river ribbons from a centreline, a water level and a sampled bed.
 *
 * @level place
 * @need a river along a line
 * @module
 */

import * as THREE from 'three';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { poolReach } from './fall-pool.js';

/**
 * Figures of the water's geometry. `DEEP` is the depth, metres, the shader takes for water that knows no bed, and `FAR` how far from a
 * spring's eye water is that has none. `DEFAULT_SPRING` is the look of a spring, and `DEFAULT_STREAM_MURK` how many times sooner a
 * stream hides its bed than open water does.
 */
const DEEP = 8, // the depth the shader takes for water that knows no bed
  FAR = 99, // how far from a spring's eye water is that has none
  DEFAULT_STREAM_MURK = 4, // default multiplier by which a stream hides its bed sooner than open water
  ACROSS = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1], // where a cross-section's vertices lie, as shares of its half width
  DEFAULT_SPRING = Object.freeze({ grows: 3, rill: 0.2, pool: 0.1, eye: 0.43, size: 0.31, tip: 0.35, fade: 0.2 }); // lengths in stream widths, widths as shares of the half width
// The share of its half width a ribbon has `run` metres from its spring.
function headShare(run, width, grows, spring) {
  const rill = lerp(spring.rill, 1, sstep(0, grows, run)),
    pool = spring.pool * Math.exp(-(((run - springEye(width, spring)) / (spring.size * width)) ** 2));
  return (rill + pool) * Math.sqrt(clamp(run / (spring.tip * width), 0, 1));
}
/** How a ribbon meets the falls along it, in its own widths. */
const AT_FALLS = Object.freeze({
  /** Its widths are counted as no more metres than this at the lip. */
  lip: 12,
  /** It gives way at the lip, from the first of these widths above it to the second (past it where negative), never over the air, */
  gives: [0.45, -0.08],
  /** its edges as many of these widths sooner than its middle, */
  edges: 0.6,
  /** gathering to this share of its width on the way there, over so many widths: no bank holds it in at a brow, */
  gathers: 0.72,
  gathersOver: 1.5,
  /** and is back so far past the foot, from there. */
  back: [-0.04, 0.22],
  /** The river quickens toward the lip over so long, to so steep a run at the least (0 to 1). */
  quickens: 3,
  quickest: 0.75,
  /** The foam of its pool thins out over so long, and no less than so many metres. */
  settles: 1.7,
  least: 6,
  /** and lies this much wider in the pool, over so long. */
  pool: 0.55,
  poolLong: 1.6,
});
// What the falls make of a ribbon at `run` metres: how much of it is there, in its middle and at its edges, how steep it runs at the
// least, how far it lies from the foot of a fall (0 there, 1 where its foam has all but gone; -1 where none is above it), how much
// wider it lies, by how many metres its banks may lie further out, and how far it is held to its own width.
function besideFalls(falls, run, width, out) {
  out.there = out.edge = 1;
  out.quick = 0;
  out.calmed = -1;
  out.wider = 1;
  out.further = 0;
  out.held = 0;
  for (const { from, to, top, foot } of falls) {
    const near = Math.min(width, AT_FALLS.lip) / Math.hypot(1, (top - foot) / Math.max(1, to - from)), // down a cliff a metre of level way is many of water
      gone = sstep(from - AT_FALLS.gives[0] * near, from - AT_FALLS.gives[1] * near, run),
      back = sstep(to + AT_FALLS.back[0] * width, to + AT_FALLS.back[1] * width, run),
      past = (run - to) / width;
    out.there = Math.min(out.there, Math.max(1 - gone, back));
    out.edge = Math.min(
      out.edge,
      Math.max(1 - sstep(from - (AT_FALLS.gives[0] + 2 * AT_FALLS.edges) * width, from - AT_FALLS.edges * near, run), back),
    );
    if (run <= to) {
      const gathered = sstep(from - AT_FALLS.gathersOver * width, from - 0.3 * width, run);
      out.wider = Math.min(out.wider, lerp(1, AT_FALLS.gathers, gathered));
      out.held = Math.max(out.held, gathered);
      out.quick = Math.max(out.quick, AT_FALLS.quickest * sstep(from - AT_FALLS.quickens * width, from, run));
    }
    if (run > to) out.further = poolReach(run - to, width);
    if (past > -1) {
      out.calmed = Math.max(0, run - to) / Math.max(AT_FALLS.least, AT_FALLS.settles * width);
      out.wider = Math.max(out.wider, 1 + AT_FALLS.pool * Math.exp(-(((past - 0.6) / AT_FALLS.poolLong) ** 2)));
    }
  }
  return out;
}
// Where a ribbon's cross-sections lie, as places along its points (2.5 is half way between the third and the fourth): at each, and
// close enough at the lip and the foot of a fall for the water to give way there and not all along a stretch of its line.
function crossSections(points, falls, width) {
  const sections = [],
    close = Math.min(width, AT_FALLS.lip) / 6;
  let run = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const long = Math.hypot(points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]),
      near = falls.filter(({ from, to }) => [from, to].some(at => run < at + width && run + long > at - width)),
      steep = near.reduce((most, { from, to, top, foot }) => Math.max(most, (top - foot) / Math.max(1, to - from)), 0),
      parts = near.length ? clamp(Math.ceil((long * Math.hypot(1, steep)) / close), 1, 40) : 1;
    for (let k = 0; k < parts; k++) sections.push(i + k / parts);
    run += long;
  }
  sections.push(points.length - 1);
  return sections;
}
// How sharply a river turns at a point of its line, in turns of a radian to a metre: positive where its outer bank is the one on
// the side `lateralOffset` counts up to.
function turnAt(points, i) {
  const a = points[Math.max(0, i - 1)],
    b = points[i],
    c = points[Math.min(points.length - 1, i + 1)],
    ux = b[0] - a[0],
    uz = b[1] - a[1],
    vx = c[0] - b[0],
    vz = c[1] - b[1],
    long = Math.hypot(ux, uz) * Math.hypot(vx, vz);
  return long ? (2 * (uz * vx - ux * vz)) / long / (Math.hypot(ux, uz) + Math.hypot(vx, vz)) : 0;
}
// How much whiter water runs along the outside of a bend, for each radian it turns in its own width.
const BEND_WHITE = 0.9;
// Past the first ground that stands out of the water there is none, whatever lies beyond (the land may fall away again behind
// a bank): walks the cross-section that starts at vertex `first` from its middle to each side, and takes the water away after
// the first bank. Past the river's own width (`own`, metres to a side) `dryBetween` looks between the vertices too, which lie
// further apart in a pool's wide ribbon than its bank is broad.
const MIDDLE = ACROSS.indexOf(0),
  DRY = -1,
  BANK_STEP = 1.5; // metres
function shutBeyondBanks(bank, first, own, dryBetween) {
  for (const step of [-1, 1]) {
    let dry = false;
    for (let crossIndex = MIDDLE + step; crossIndex >= 0 && crossIndex < ACROSS.length; crossIndex += step) {
      const depth = (first + crossIndex) * 4,
        aside = bank[depth + 3];
      if (!dry && Math.abs(aside) > own) dry = dryBetween(Math.sign(aside) * Math.max(own, Math.abs(bank[depth - step * 4 + 3])), aside);
      if (dry) bank[depth] = Math.min(bank[depth], DRY);
      else dry = bank[depth] < 0;
    }
  }
}
// Whether the ground stands out of water at height `y` anywhere between two distances aside of a river's `middle`.
function standsBetween(ground, middle, [dx, dz], y, from, to) {
  const steps = Math.floor(Math.abs(to - from) / BANK_STEP);
  for (let i = 1; i <= steps; i++) {
    const aside = lerp(from, to, i / (steps + 1));
    if (ground(middle[0] - dz * aside, middle[1] + dx * aside) > y) return true;
  }
  return false;
}
/**
 * Build an indexed ribbon from spring to mouth. The ribbon starts at a point
 * and widens downstream. When terrain is supplied, the water shader clips the
 * ribbon at the first raised bank on each side of a cross-section.
 * @param {[number, number][]} points - At least two downstream-ordered [x, z] points in metres.
 * @param {number} width - Full stream width in metres once the channel has widened.
 * @param {(t: number) => number} surface - Water elevation in metres at `t = i / (pts.length - 1)`.
 *   Samples are spaced by point index. Unevenly spaced points get equal increments in t.
 * @param {ArrayLike<number>} bed - One bed elevation per point. The local drop drives the flow shader.
 * @param {object} [options]
 * @param {{ground: (x: number, z: number) => number, reach: number, grows?: number} | null} [options.banks=null] The land's height
 *   at a place, how much further than half its width the ribbon reaches on each side, and over how many metres downstream it widens
 *   to that, all in metres.
 * @param {((x: number, z: number) => number) | null} [options.fadeAt=null] How much of it is seen at a place, 0 to 1: where it
 *   runs into a lake.
 * @param {number} [options.murk] How soon its depth hides the bed: a factor.
 * @param {Partial<typeof DEFAULT_SPRING>} [options.spring] The shape of its beginning.
 * @param {number} [options.gradeSpan] Metres its slope is read over, for a bed made for one spacing of points; the distance
 *   between the points if left out.
 * @param {import('./waterfall.js').FallReach[]} [options.falls=[]] Where the water falls ({@link geometry/land/waterfall!fallReaches}):
 *   the ribbon gives way there to the falling water, and below each it widens into a pool and runs white until it has settled.
 * @returns An owned BufferGeometry with position, flow, current and bank attributes for the stream material.
 * @example
 * ```js
 * import { streamGeometry } from 'roamwright/geometry/land/stream.js';
 *
 * const channel = [[0, 0], [1, 8], [3, 16]];
 * const water = streamGeometry(channel, 4, t => 3 - t, [2.4, 1.8, 1.2]);
 * // Pass water to a mesh using the stream material, then dispose it on removal.
 * water.dispose();
 * ```
 */
export function streamGeometry(points, width, surface, bed, options = {}) {
  const { banks = null, fadeAt = null } = options,
    murk = options.murk ?? DEFAULT_STREAM_MURK,
    spring = options.spring ? { ...DEFAULT_SPRING, ...options.spring } : DEFAULT_SPRING,
    last = points.length - 1,
    falls = options.falls ?? [],
    sections = crossSections(points, falls, width),
    across = ACROSS.length,
    positions = new Float32Array(sections.length * across * 3),
    flow = new Float32Array(sections.length * across * 4),
    current = new Float32Array(sections.length * across * 2),
    bank = new Float32Array(sections.length * across * 4),
    indices = [],
    reach = width * 0.5 + (banks ? banks.reach : 0),
    grows = banks?.grows ?? spring.grows * width,
    beside = { there: 1, edge: 1, quick: 0, calmed: -1, wider: 1, further: 0, held: 0 };
  const tangents = points.map((_, i) => {
      const before = points[Math.max(0, i - 1)],
        after = points[Math.min(last, i + 1)],
        long = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1;
      return [(after[0] - before[0]) / long, (after[1] - before[1]) / long];
    }),
    levels = points.map((_, i) => surface(i / last)),
    grades = points.map((_, i) => {
      const above = Math.max(i - 3, 0),
        below = Math.min(i + 3, last),
        span = options.gradeSpan ?? Math.hypot(points[above][0] - points[below][0], points[above][1] - points[below][1]);
      return span > 0 ? sstep(0.015, 0.32, (bed[above] - bed[below]) / span) : 0;
    }),
    bends = points.map((_, i) => turnAt(points, i) * width);
  let run = 0,
    before = points[0];
  for (let sectionIndex = 0; sectionIndex < sections.length; sectionIndex++) {
    const from = Math.floor(sections[sectionIndex]),
      to = Math.min(last, from + 1),
      part = sections[sectionIndex] - from,
      between = list => (part ? lerp(list[from], list[to], part) : list[from]),
      middle = part ? points[from].slice(0, 2).map((value, axis) => lerp(value, points[to][axis], part)) : points[from],
      [dx, dz] = part ? tangents[from].map((value, axis) => lerp(value, tangents[to][axis], part)) : tangents[from];
    run += Math.hypot(middle[0] - before[0], middle[1] - before[1]);
    before = middle;
    const y = between(levels),
      grade = between(grades),
      { there, edge, quick, calmed, wider, further, held } = besideFalls(falls, run, width, beside),
      share = headShare(run, width, grows, spring) * wider,
      bend = between(bends),
      rising = sstep(0, spring.fade * width, run) * (fadeAt ? fadeAt(middle[0], middle[1]) : 1);
    for (let crossIndex = 0; crossIndex < across; crossIndex++) {
      const side = ACROSS[crossIndex],
        // a strip with no banks to shape it wanders a little in width
        wander = banks
          ? 1
          : 0.89 + 0.09 * Math.sin(run * 0.23 + Math.sign(side) * 1.2) + 0.025 * Math.sin(run * 0.87 - Math.sign(side) * 1.4),
        lateralOffset = side * (held ? lerp(reach, width * 0.5, held) : reach + (banks ? further : 0)) * share * wander,
        x = middle[0] - dz * lateralOffset,
        z = middle[1] + dx * lateralOffset,
        vertexIndex = sectionIndex * across + crossIndex;
      positions.set([x, y, z], vertexIndex * 3);
      const outer = clamp(bend * side * BEND_WHITE, 0, 0.5) * Math.sqrt(grade); // the current is thrown against the outer bank
      flow.set(
        [lateralOffset / (width * 0.5), run, clamp(Math.max(grade + outer, quick), 0, 1), calmed < 0 ? 1 : -calmed],
        vertexIndex * 4,
      );
      current.set([dx, dz], vertexIndex * 2);
      bank.set(
        [
          banks ? (y - banks.ground(x, z)) * murk : DEEP,
          rising * lerp(there, Math.min(there, edge), side * side) * sstep(1, 0.75, Math.abs(side)),
          run - springEye(width, spring),
          lateralOffset,
        ],
        vertexIndex * 4,
      );
      if (sectionIndex < sections.length - 1 && crossIndex < across - 1)
        indices.push(vertexIndex, vertexIndex + 1, vertexIndex + across, vertexIndex + 1, vertexIndex + across + 1, vertexIndex + across);
    }
    if (banks)
      shutBeyondBanks(bank, sectionIndex * across, width * 0.5, (inner, outer) =>
        standsBetween(banks.ground, middle, [dx, dz], y, inner, outer),
      );
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aFlow', new THREE.BufferAttribute(flow, 4));
  geometry.setAttribute('aCurrent', new THREE.BufferAttribute(current, 2));
  geometry.setAttribute('aBank', new THREE.BufferAttribute(bank, 4));
  geometry.setIndex(indices);
  return geometry;
}

/**
 * Distance below a stream's spring head to the eye of its pool, in metres.
 *
 * @param {number} width Stream width at the head, in metres.
 * @param {Partial<typeof DEFAULT_SPRING>} [spring=DEFAULT_SPRING] Spring profile proportions; `eye` is the pool-eye offset as a multiple of `width`.
 * @returns {number} Offset downstream from the spring head, in metres.
 */
export const springEye = (width, spring = DEFAULT_SPRING) => (spring.eye ?? DEFAULT_SPRING.eye) * width;

export { DEEP, DEFAULT_SPRING, DEFAULT_STREAM_MURK, FAR };
