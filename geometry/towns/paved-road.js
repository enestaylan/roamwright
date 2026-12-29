/**
 * Paved stone highways: flagstone courses with raised kerbs following a terrain spline, far-distance
 * continuous paving strips, roadside milestones, monumental spanning arches, and roadside cedar avenues
 * (near/far tree geometry, layout and trunk radius). Pure geometry and layout builders; worker-safe.
 *
 * ```js
 * const line = roadLine(groundAt, [[0, 0], [60, 10], [120, 0]]);
 * buildRoadPaving(into, mulberry32(3), line, 6);
 * ```
 *
 * @level part
 * @need an old paved highway with kerbs, milestones and cedars along it
 * @module
 */

import * as THREE from 'three';
import { dim } from '../../math/numbers/color.js';
import { spacedCurve } from '../../math/plane/curve.js';
import { TAU, clamp, lerp } from '../../math/numbers/scalar.js';
import { GB } from '../builder/builder.js';
import { C as defaultColor, TRS as defaultTransform, stick } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

/**
 * Default paving, kerb, milestone, monumental arch and far-strip parameters for paved roads.
 * Lengths are in metres; colours are sRGB hex.
 */
export const PAVED_ROAD = Object.freeze({
  /** Length of one paving flag along the road in metres. */
  flag: 2.6,
  /** Width of each raised roadside kerb in metres. */
  kerb: 0.45,
  /** Default lateral distance in metres from outer kerb edge to an avenue tree row. */
  treeOff: 4.2,
  /** Spacing in metres between roadside milestones. */
  mile: 208,
  /** Distance in metres short of the road's end where a spanning arch stands. */
  archBack: 16,
  /** Ashlar spandrel courses in a spanning arch. */
  courses: 7,
  /** Height in metres that flag tops and the far paving strip sit over the terrain. */
  pavingTop: 0.05,
  /** Mean brightness multiplier for the middle wheel-rutted flag course. */
  middleTone: 0.9,
  /** Mean brightness multiplier for the side flag courses. */
  sideTone: 0.99,
  /** Mean brightness multiplier for the raised kerb stones. */
  kerbTone: 1.05,
  /** Base worn limestone colour in sRGB hex. */
  limestone: 0xc8bea4,
  /** Base masonry colour for a spanning road arch in sRGB hex. */
  archTone: 0xc9bd9f,
  /** Sample spacing in metres along the road spline. */
  spacing: 1.3,
  /** Cross-section positions across the far paving strip as shares of half-width kerb to kerb. */
  across: Object.freeze([-1, -0.5, -0.18, 0, 0.18, 0.5, 1]),
  /** Brightness tone multiplier at each cross-section station of the far strip. */
  toneAcross: Object.freeze([1.05, 0.99, 0.99, 0.9, 0.99, 0.99, 1.05]),
  /** Width of each arch pier in metres. */
  archPier: 3.4,
  /** Impost springing height of a spanning arch in metres. */
  archSpring: 6.2,
  /** Number of wedge voussoirs across a spanning arch ring (odd so the middle is the keystone). */
  archVoussoirs: 15,
});

/**
 * Default proportions and LOD handover parameters for roadside avenue cedars.
 * Dimensions are in metres; handover duration is in seconds.
 */
export const AVENUE_CEDAR = Object.freeze({
  /** Nominal height of an avenue cedar in metres. */
  height: 17,
  /** Bole range (`foot` in metres below ground, `head` share of tree height, `width` radius multiplier). */
  trunk: Object.freeze({ foot: -0.4, head: 0.62, width: 1.25 }),
  /** Depth in metres each avenue cedar is sunk into the ground at its base. */
  sink: 0.3,
  /** Trees grouped into each near-LOD instanced stretch. */
  stretch: 6,
  /** Hysteresis band in metres preventing near/far flicker when standing at the LOD boundary. */
  hold: 3,
  /** Dissolve handover duration in seconds between near and far avenue tree meshes. */
  handover: 0.8,
  /** Camera jump distance in metres treated as a cut that snaps every tree to its target LOD. */
  cut: 150,
  /** Top radius of the unit bole cylinder before `trunk.width` scaling. */
  boleRadiusTop: 0.3,
  /** Bottom radius of the unit bole cylinder before `trunk.width` scaling. */
  boleRadiusBottom: 0.5,
});

const BOLE = new THREE.CylinderGeometry(AVENUE_CEDAR.boleRadiusTop, AVENUE_CEDAR.boleRadiusBottom, 1, 7, 1, true).translate(0, 0.5, 0);
const SPRAY = new THREE.IcosahedronGeometry(0.5, 1);
const FAR_SPRAY = new THREE.IcosahedronGeometry(0.5, 0);

/**
 * Build an arc-length parameterised road polyline over a terrain height sampler.
 *
 * @param {(x: number, z: number) => number} ground - Terrain height sampler `(x, z) => y` in metres.
 * @param {number[][]} pts - Control points `[[x, z], ...]` in metres.
 * @param {number} [spacing=1.3] - Spline subdivision step in metres.
 * @returns {{ length: number, P: (s: number) => { x: number, z: number, y: number, dx: number, dz: number, yaw: number } }}
 */
export function roadLine(ground, pts, spacing = PAVED_ROAD.spacing) {
  const line = spacedCurve(pts, spacing);
  const n = line.length;
  const step = Math.hypot(line[1][0] - line[0][0], line[1][1] - line[0][1]);
  return {
    length: (n - 1) * step,
    P(s) {
      const at = Math.min(n - 1.001, Math.max(0, s / step));
      const i = Math.floor(at);
      const t = at - i;
      const x = line[i][0] + (line[i + 1][0] - line[i][0]) * t;
      const z = line[i][1] + (line[i + 1][1] - line[i][1]) * t;
      const dx = (line[i + 1][0] - line[i][0]) / step;
      const dz = (line[i + 1][1] - line[i][1]) / step;
      return { x, z, y: ground(x, z), dx, dz, yaw: Math.atan2(dx, dz) };
    },
  };
}

/**
 * How far along a road line the place on it lies that is nearest to another, to the nearest `step`.
 *
 * @param {{ length: number, P: (s: number) => { x: number, z: number } }} line - As {@link roadLine} makes it.
 * @param {{ x: number, z: number }} place - The place beside it, in metres.
 * @param {number} [step=2] - How finely it is searched, in metres.
 * @returns {number} Metres from the line's beginning.
 */
export function nearestAlongRoad(line, place, step = 2) {
  let best = Infinity,
    found = 0;
  for (let s = 0; s <= line.length; s += step) {
    const { x, z } = line.P(s),
      off = Math.hypot(x - place.x, z - place.z);
    if (off < best) {
      best = off;
      found = s;
    }
  }
  return found;
}

// One flag or kerb block laid along `line` from `s0` to `s1`, following the road's longitudinal grade.
function laidBlock(builder, line, s0, s1, off, w, h, over, col) {
  const a = line.P(s0);
  const b = line.P(s1);
  const m = line.P((s0 + s1) / 2);
  const len = s1 - s0;
  builder.box(m.x + m.dz * off, (a.y + b.y) / 2 + over - h, m.z - m.dx * off, w, h, len - 0.035, col, m.yaw, -Math.atan2(b.y - a.y, len));
}

/**
 * Append three courses of worn stone flagstones (a wheel-rutted middle course flanked by offset side
 * courses) and raised kerbs along a road line into a geometry builder.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'box'>} builder - Destination geometry builder.
 * @param {() => number} random - Repeatable random stream in `[0, 1)`.
 * @param {ReturnType<typeof roadLine>} line - Sampled road line.
 * @param {number} width - Travelled width between kerbs in metres.
 * @param {object} [options]
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Partial<typeof PAVED_ROAD>} [options.shape] - Overrides to {@link PAVED_ROAD}.
 */
export function buildRoadPaving(builder, random, line, width, options = {}) {
  const color = options.color ?? defaultColor;
  const cfg = options.shape ? { ...PAVED_ROAD, ...options.shape } : PAVED_ROAD;
  const stone = () => color(cfg.limestone, 0.05, random);
  const side = (width - 3.9) / 2;
  for (let along = 0; along < line.length - cfg.flag; along += cfg.flag) {
    laidBlock(builder, line, along, along + cfg.flag, 0, 3.86, 0.3, cfg.pavingTop, dim(stone(), cfg.middleTone - 0.06 + random() * 0.12));
    for (const sign of [-1, 1]) {
      const s0 = Math.max(0, along - cfg.flag / 2);
      laidBlock(
        builder,
        line,
        s0,
        along + cfg.flag / 2,
        sign * (1.95 + side / 2),
        side - 0.04,
        0.3,
        0.06,
        dim(stone(), cfg.sideTone - 0.07 + random() * 0.14),
      );
      laidBlock(
        builder,
        line,
        along,
        along + cfg.flag,
        sign * (width / 2 + cfg.kerb / 2),
        cfg.kerb,
        0.5,
        0.26,
        dim(stone(), cfg.kerbTone - 0.05 + random() * 0.1),
      );
    }
  }
}

/**
 * Build the distant continuous paving strip flush with flag tops, tinted across its width with each
 * course's mean tone so the road stays crisp from afar without depth fighting.
 *
 * @param {ReturnType<typeof roadLine>} line - Sampled road line.
 * @param {number} width - Travelled width between kerbs in metres.
 * @param {object} [options]
 * @param {typeof GB} [options.Builder] - Geometry builder class.
 * @param {(hex: number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Partial<typeof PAVED_ROAD>} [options.shape] - Overrides to {@link PAVED_ROAD}.
 * @returns {import('../builder/builder.js').GB} Populated geometry builder for the far strip.
 */
export function buildFarRoadPaving(line, width, options = {}) {
  const Builder = options.Builder ?? GB;
  const color = options.color ?? defaultColor;
  const cfg = options.shape ? { ...PAVED_ROAD, ...options.shape } : PAVED_ROAD;
  const builder = new Builder();
  const stone = color(cfg.limestone);
  const half = width / 2 + cfg.kerb;
  const columnCount = cfg.across.length;
  const first = builder.count / 3;
  const corners = [];
  let rows = 0;
  for (let s = 0; s < line.length + cfg.flag / 2; s += cfg.flag, rows++) {
    const p = line.P(Math.min(s, line.length));
    for (let j = 0; j < columnCount; j++) {
      const off = cfg.across[j] * half;
      const k = cfg.toneAcross[j];
      builder.raw(p.x + p.dz * off, p.y + cfg.pavingTop, p.z - p.dx * off, 0, 1, 0, stone[0] * k, stone[1] * k, stone[2] * k);
    }
  }
  for (let i = 0; i < rows - 1; i++)
    for (let j = 0; j < columnCount - 1; j++) {
      const v = i * columnCount + j;
      corners.push(v, v + columnCount, v + 1, v + columnCount, v + columnCount + 1, v + 1);
    }
  builder.triangles(first, corners);
  return builder;
}

/**
 * Append capped stone milestones at regular intervals along the side of a paved road.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'box'>} builder - Destination geometry builder.
 * @param {() => number} random - Repeatable random stream in `[0, 1)`.
 * @param {ReturnType<typeof roadLine>} line - Sampled road line.
 * @param {number} width - Travelled width between kerbs in metres.
 * @param {object} [options]
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Partial<typeof PAVED_ROAD>} [options.shape] - Overrides to {@link PAVED_ROAD}.
 */
export function buildRoadMilestones(builder, random, line, width, options = {}) {
  const color = options.color ?? defaultColor;
  const cfg = options.shape ? { ...PAVED_ROAD, ...options.shape } : PAVED_ROAD;
  const stone = () => color(cfg.limestone, 0.05, random);
  for (let s = cfg.mile / 2; s < line.length - 30; s += cfg.mile) {
    const p = line.P(s);
    const x = p.x + p.dz * (width / 2 + 1.5);
    const z = p.z - p.dx * (width / 2 + 1.5);
    builder.box(x, p.y - 0.4, z, 0.75, 2.1, 0.5, stone(), p.yaw);
    builder.box(x, p.y + 1.7, z, 0.95, 0.22, 0.7, dim(stone(), 1.1), p.yaw);
    builder.box(x, p.y - 0.3, z, 1.3, 0.5, 1, dim(stone(), 0.85), p.yaw);
  }
}

/**
 * Append a monumental masonry arch spanning the head of a paved road: stepped plinths, piers,
 * imposts, coursed ashlar spandrels, wedge voussoirs with a proud keystone, cornice, attic and blank tablets.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'box'>} builder - Destination geometry builder.
 * @param {() => number} random - Repeatable random stream in `[0, 1)`.
 * @param {ReturnType<typeof roadLine>} line - Sampled road line.
 * @param {number} width - Travelled width between kerbs in metres.
 * @param {object} [options]
 * @param {(x: number, z: number, hx: number, hz: number, rot: number) => void} [options.addCollider] - Optional collider callback for the two arch piers.
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Partial<typeof PAVED_ROAD>} [options.shape] - Overrides to {@link PAVED_ROAD}.
 */
export function buildRoadArch(builder, random, line, width, options = {}) {
  const color = options.color ?? defaultColor;
  const addCollider = options.addCollider ?? (() => {});
  const cfg = options.shape ? { ...PAVED_ROAD, ...options.shape } : PAVED_ROAD;
  const place = line.P(line.length - cfg.archBack);
  const stone = () => color(cfg.archTone, 0.05, random);
  const span = width + 1.6;
  const pier = cfg.archPier;
  const spring = cfg.archSpring;
  const radius = span / 2;
  const at = (across, along) => [place.x + place.dz * across + place.dx * along, place.z - place.dx * across + place.dz * along];
  for (const side of [-1, 1]) {
    const [x, z] = at(side * (radius + pier / 2), 0);
    builder.box(x, place.y - 1.5, z, pier + 0.9, 2.3, 4.6, dim(stone(), 0.88), place.yaw);
    builder.box(x, place.y + 0.8, z, pier, spring - 0.8, 3.8, stone(), place.yaw);
    builder.box(x, place.y + spring, z, pier + 0.5, 0.5, 4.3, dim(stone(), 1.08), place.yaw);
    builder.box(x, place.y + spring + 0.5, z, pier, radius + 1.6, 3.8, dim(stone(), 0.97), place.yaw);
    addCollider(x, z, pier / 2, 2, -place.yaw);
    for (let j = 0; j < cfg.courses; j++) {
      const h = (j * (radius + 1.6)) / cfg.courses;
      const inner = Math.sqrt(Math.max(0, (radius + 0.9) ** 2 - h * h));
      const [sx, sz] = at((side * (inner + radius)) / 2, 0);
      builder.box(
        sx,
        place.y + spring + 0.5 + h,
        sz,
        radius - inner + 0.1,
        (radius + 1.6) / cfg.courses + 0.02,
        3.7,
        dim(stone(), 0.93 + 0.03 * (j % 2)),
        place.yaw,
      );
    }
  }
  const n = cfg.archVoussoirs;
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * (i + 0.5)) / n;
    const [x, z] = at(-Math.cos(a) * radius, 0);
    const key = i === (n - 1) / 2;
    const tone = dim(stone(), key ? 1.1 : 0.9 + 0.12 * (i % 2));
    builder.box(
      x,
      place.y + spring + 0.5 + Math.sin(a) * radius,
      z,
      (Math.PI * (radius + 0.55)) / n + 0.03,
      key ? 1.45 : 1.1,
      key ? 4.3 : 3.9,
      tone,
      place.yaw,
      0,
      Math.PI / 2 - a,
    );
  }
  const top = place.y + spring + 0.5 + radius + 1.6;
  const [cx, cz] = at(0, 0);
  builder.box(cx, top, cz, span + 2 * pier + 0.8, 0.45, 4.5, dim(stone(), 1.08), place.yaw);
  builder.box(cx, top + 0.45, cz, span + 2 * pier, 2.4, 3.6, stone(), place.yaw);
  builder.box(cx, top + 2.85, cz, span + 2 * pier + 1, 0.5, 4.6, dim(stone(), 1.1), place.yaw);
  for (const sg of [-1, 1]) {
    const [tx, tz] = at(0, sg * 1.82);
    builder.box(tx, top + 0.85, tz, span * 0.62, 1.6, 0.1, dim(stone(), 0.78), place.yaw);
  }
}

// Furrowed lower bole with root buttresses, sampled smooth for close inspection and coarsely for far LOD.
function cedarBole(builder, far, cfg, color) {
  const greyBrown = color(0x82705e);
  const furrow = (angle, v) => Math.cos(13 * angle + 0.9 * Math.sin(3 * angle + 8 * v) + 0.55 * Math.sin(5 * angle - 12 * v));
  sampleSurface(
    builder,
    far ? 16 : 64,
    far ? 3 : 18,
    (u, v) => {
      const angle = TAU * u;
      const foot = Math.max(0, 1 - 4.5 * v) ** 2;
      const roots = foot * (0.1 + 0.09 * Math.cos(5 * angle + 0.5));
      const radius = cfg.trunk.width * lerp(cfg.boleRadiusBottom, cfg.boleRadiusTop, v) + roots + (far ? 0 : 0.016 * furrow(angle, v));
      return [
        0.1 * v + radius * Math.cos(angle),
        lerp(cfg.trunk.foot, cfg.height * cfg.trunk.head, v),
        0.05 * v + radius * Math.sin(angle),
      ];
    },
    (u, v) => dim(greyBrown, 0.86 + (far ? 0 : 0.2 * furrow(TAU * u, v)) + 0.07 * Math.sin(5 * TAU * u + v * 4)),
    { blend: true },
  );
}

/**
 * Build a tall roadside avenue cedar geometry (near or far LOD from the same RNG stream so every
 * bough aligns during LOD dissolve handover).
 *
 * @param {() => number} random - Repeatable random stream in `[0, 1)`.
 * @param {boolean} [far=false] - When true, emits a coarser bole and one needle spray per bough.
 * @param {object} [options]
 * @param {typeof GB} [options.Builder] - Geometry builder class.
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Matrix4 transform helper (`TRS`).
 * @param {Partial<typeof AVENUE_CEDAR>} [options.shape] - Overrides to {@link AVENUE_CEDAR}.
 * @returns {import('three').BufferGeometry}
 */
export function buildAvenueCedar(random, far = false, options = {}) {
  const Builder = options.Builder ?? GB;
  const color = options.color ?? defaultColor;
  const transform = options.transform ?? defaultTransform;
  const cfg = options.shape ? { ...AVENUE_CEDAR, ...options.shape } : AVENUE_CEDAR;
  const spray = far ? FAR_SPRAY : SPRAY;
  const builder = new Builder();
  const bark = color(0x54402f, 0.08, random);
  const height = cfg.height;
  cedarBole(builder, far, cfg, color);
  stick(builder, [0.1, height * 0.6, 0.05], [0, height - 0.6, 0], 0.72, dim(bark, 0.92), BOLE);
  for (let tier = 0; tier < 8; tier++) {
    const y = 5.4 + tier * 1.45 + random() * 0.3;
    const reach = (5.6 - tier * 0.52) * (0.9 + random() * 0.2);
    const limbs = tier < 6 ? 5 : 4;
    for (let q = 0; q < limbs; q++) {
      const a = (TAU * q) / limbs + tier * 0.9 + random() * 0.5;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const len = reach * (0.8 + random() * 0.3);
      const droop = 0.3 + random() * 0.5;
      if (!far) stick(builder, [0, y, 0], [cos * len, y + 0.5 - droop, sin * len], 0.22, dim(bark, 0.85), BOLE);
      const sprays = [0, 1, 2].map(k => {
        const t = 0.42 + k * 0.29;
        const w = len * (0.62 - k * 0.12);
        return {
          col: color(k === 2 ? 0x55703f : tier % 2 ? 0x3c5632 : 0x466238, 0.1, random),
          place: [
            cos * len * t,
            y + 0.62 - droop * t + random() * 0.2,
            sin * len * t,
            w * 1.25,
            0.42 + random() * 0.16,
            w,
            -a,
            (random() - 0.5) * 0.14,
          ],
        };
      });
      if (!far) for (const { col, place } of sprays) builder.add(spray, col, transform(...place));
      else {
        const [p0, , p2] = sprays.map(item => item.place);
        builder.add(
          spray,
          sprays[1].col,
          transform((p0[0] + p2[0]) / 2, (p0[1] + p2[1]) / 2, (p0[2] + p2[2]) / 2, len * 0.95, 0.5, len * 0.62, -a, p0[7]),
        );
      }
    }
  }
  builder.add(spray, color(0x4a663a, 0.08, random), transform(0, height - 0.5, 0, 3.2, 1.1, 3));
  return builder.build(true);
}

/**
 * Compute the trunk radius in metres of an avenue cedar at `up` metres above the ground at its base,
 * for staging props or figures flush against its bark.
 *
 * @param {{ tall: number, girth: number }} tree - Tree scale record produced by avenue placement.
 * @param {number} up - Height above ground in metres.
 * @param {Partial<typeof AVENUE_CEDAR>} [shape] - Overrides to {@link AVENUE_CEDAR}.
 * @returns {number} Trunk radius in metres.
 */
export function avenueBoleRadius(tree, up, shape) {
  const cfg = shape ? { ...AVENUE_CEDAR, ...shape } : AVENUE_CEDAR;
  const along = clamp(((up + cfg.sink) / tree.tall - cfg.trunk.foot) / (cfg.height * cfg.trunk.head - cfg.trunk.foot), 0, 1);
  return tree.girth * cfg.trunk.width * lerp(cfg.boleRadiusBottom, cfg.boleRadiusTop, along);
}

/**
 * Plan alternating pairs of avenue tree placements along both sides of a paved road line.
 *
 * @param {ReturnType<typeof roadLine>} line - Sampled road line.
 * @param {(x: number, z: number) => number} ground - Terrain height sampler `(x, z) => y` in metres.
 * @param {number} offset - Lateral distance in metres from road centreline to each tree row.
 * @param {number} spacing - Longitudinal spacing in metres between consecutive trees on the same side.
 * @param {object} [options]
 * @param {number} [options.start=34] - Starting distance along the road in metres.
 * @param {number} [options.endMargin=28] - Margin before the end of the road left clear of trees in metres.
 * @returns {Array<{ x: number, z: number, y: number, side: number, s: number }>}
 */
export function planRoadAvenue(line, ground, offset, spacing, options = {}) {
  const start = options.start ?? 34;
  const endMargin = options.endMargin ?? PAVED_ROAD.archBack + 12;
  const trees = [];
  for (let s = start; s < line.length - endMargin; s += spacing)
    for (const side of [-1, 1]) {
      const p = line.P(s + (side > 0 ? spacing * 0.5 : 0));
      const x = p.x + p.dz * offset * side;
      const z = p.z - p.dx * offset * side;
      trees.push({ x, z, y: ground(x, z), side: -side, s });
    }
  return trees;
}
